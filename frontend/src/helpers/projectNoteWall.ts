export const NOTE_COLORS = [
	'yellow',
	'orange',
	'pink',
	'purple',
	'blue',
	'green',
] as const

export type NoteColor = typeof NOTE_COLORS[number]

export function isNoteColor(value: string | undefined): value is NoteColor {
	return (NOTE_COLORS as readonly string[]).includes(value ?? '')
}

// The colour picked for the note, else a stable one from its id: notes stored
// before colours could be picked have none.
export function noteColor(note: {id?: number, color?: string}): NoteColor {
	return isNoteColor(note.color)
		? note.color
		: NOTE_COLORS[Math.abs(note.id ?? 0) % NOTE_COLORS.length]
}

export function noteColumnCount(wallWidth: number, minColumnWidth: number, gap: number, maxColumns: number): number {
	const fitting = Math.floor((wallWidth + gap) / (minColumnWidth + gap))
	return Math.min(maxColumns, Math.max(1, fitting))
}

export type NoteWallBlock<T> =
	| {
		type: 'columns',
		key: string,
		columns: T[][],
	}
	| {
		type: 'editor',
		key: string,
		note: T,
	}

// Round-robin, so reading across the columns follows the list order, as a row would.
function distribute<T>(notes: readonly T[], columnCount: number): T[][] {
	const columns: T[][] = Array.from({length: columnCount}, () => [])
	notes.forEach((note, index) => columns[index % columnCount].push(note))
	return columns
}

// A note being edited leaves the columns for a full-width row at its place in the list,
// so the wall is a sequence of column groups with editors between them.
export function buildNoteWall<T extends {id?: number}>(
	notes: readonly T[],
	editingIds: readonly number[],
	columnCount: number,
): NoteWallBlock<T>[] {
	const blocks: NoteWallBlock<T>[] = []
	let run: T[] = []

	const flush = () => {
		if (run.length === 0) return
		blocks.push({
			type: 'columns',
			key: `columns-${blocks.length}`,
			columns: distribute(run, columnCount),
		})
		run = []
	}

	for (const note of notes) {
		if (note.id !== undefined && editingIds.includes(note.id)) {
			flush()
			blocks.push({
				type: 'editor',
				key: `editor-${note.id}`,
				note,
			})
			continue
		}
		run.push(note)
	}
	flush()

	return blocks
}

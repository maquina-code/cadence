import {describe, expect, it} from 'vitest'

import {
	NOTE_COLORS,
	buildNoteWall,
	noteColor,
	noteColumnCount,
} from './projectNoteWall'

const notes = (...ids: number[]) => ids.map(id => ({id}))

describe('noteColor', () => {
	it('uses the colour picked for the note', () => {
		expect(noteColor({id: 1, color: 'green'})).toBe('green')
		expect(noteColor({id: 2, color: 'green'})).toBe('green')
	})

	it('gives a note without a colour the same one every time', () => {
		expect(noteColor({id: 7})).toBe(noteColor({id: 7, color: ''}))
		expect(NOTE_COLORS).toContain(noteColor({id: 7}))
	})

	it('ignores a colour outside the palette', () => {
		expect(noteColor({id: 7, color: 'red'})).toBe(noteColor({id: 7}))
	})

	it('spreads consecutive notes without a colour over the whole palette', () => {
		const colors = new Set(notes(1, 2, 3, 4, 5, 6).map(note => noteColor(note)))

		expect(colors.size).toBe(NOTE_COLORS.length)
	})

	it('still returns a colour without an id', () => {
		expect(NOTE_COLORS).toContain(noteColor({}))
	})
})

describe('noteColumnCount', () => {
	it.each([
		// width, expected columns for 240px notes with a 16px gap, at most 6
		[0, 1],
		[239, 1],
		[240, 1],
		[495, 1],
		[496, 2],
		[1092, 4],
		[5000, 6],
	])('fits a %ipx wall with %i columns', (width, expected) => {
		expect(noteColumnCount(width, 240, 16, 6)).toBe(expected)
	})
})

describe('buildNoteWall', () => {
	it('deals the notes across the columns in reading order', () => {
		const wall = buildNoteWall(notes(1, 2, 3, 4, 5), [], 3)

		expect(wall).toEqual([
			{
				type: 'columns',
				key: 'columns-0',
				columns: [
					notes(1, 4),
					notes(2, 5),
					notes(3),
				],
			},
		])
	})

	it('pulls a note being edited out into a row of its own, at its place in the list', () => {
		const wall = buildNoteWall(notes(1, 2, 3, 4, 5), [3], 2)

		expect(wall.map(block => block.type)).toEqual(['columns', 'editor', 'columns'])
		expect(wall[0]).toMatchObject({
			columns: [
				notes(1),
				notes(2),
			],
		})
		expect(wall[1]).toMatchObject({
			key: 'editor-3',
			note: {id: 3},
		})
		expect(wall[2]).toMatchObject({
			columns: [
				notes(4),
				notes(5),
			],
		})
	})

	it('keeps the notes above an editor where they were', () => {
		const closed = buildNoteWall(notes(1, 2, 3, 4, 5, 6), [], 3)
		const open = buildNoteWall(notes(1, 2, 3, 4, 5, 6), [5], 3)

		const columnOf = (wall: typeof closed, id: number) => wall
			.flatMap(block => block.type === 'columns' ? block.columns : [])
			.findIndex(column => column.some(note => note.id === id))

		for (const id of [1, 2, 3, 4]) {
			expect(columnOf(open, id)).toBe(columnOf(closed, id))
		}
	})

	it('leaves no empty column group around editors at the edges or next to each other', () => {
		const wall = buildNoteWall(notes(1, 2, 3, 4), [1, 2, 4], 2)

		expect(wall.map(block => block.key)).toEqual([
			'editor-1',
			'editor-2',
			'columns-2',
			'editor-4',
		])
	})

	it('keeps an editor key stable while the notes around it change', () => {
		const before = buildNoteWall(notes(1, 2, 3), [3], 2)
		const after = buildNoteWall(notes(9, 1, 2, 3), [3], 2)

		expect(before[before.length - 1].key).toBe('editor-3')
		expect(after[after.length - 1].key).toBe('editor-3')
	})

	it('returns nothing for an empty wall', () => {
		expect(buildNoteWall([], [1], 3)).toEqual([])
	})
})

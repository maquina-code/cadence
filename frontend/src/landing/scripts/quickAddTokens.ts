import {PREFIXES, PrefixMode} from '@/modules/quickAddMagic/prefixes'
import {getItemsFromPrefix, getLabelsFromPrefix, getProjectFromPrefix} from '@/modules/quickAddMagic/prefixParser'
import {getPriority} from '@/modules/quickAddMagic/priorityParser'
import {cleanupItemText, cleanupResult} from '@/modules/quickAddMagic/textCleanup'
import type {ParsedTaskText} from '@/modules/quickAddMagic/types'

// The quick add parser of the app, minus dates and repeats. Those need the signed-in user's settings, which
// would pull the whole app into the page. The steps below are the ones of parseTaskText, with the app's
// own helpers; quickAddTokens.test.ts checks that both give the same result.

export type TokenKind = 'label' | 'project' | 'priority' | 'assignee'

export type QuickAddResult = Pick<ParsedTaskText, 'text' | 'labels' | 'project' | 'priority' | 'assignees'>

export interface Segment {
	text: string
	kind: TokenKind | null
}

export function parseQuickAdd(input: string, mode: PrefixMode = PrefixMode.Default): QuickAddResult {
	const result: ParsedTaskText = {
		text: input,
		date: null,
		labels: [],
		project: null,
		priority: null,
		assignees: [],
		repeats: null,
	}

	// A text wrapped in quotes is taken literally.
	if (input.length >= 2 && ((input.startsWith('"') && input.endsWith('"')) || (input.startsWith('\'') && input.endsWith('\'')))) {
		result.text = input.slice(1, -1)
		return result
	}

	const prefixes = PREFIXES[mode]
	if (prefixes === undefined) {
		return result
	}

	result.labels = getLabelsFromPrefix(input, mode) ?? []
	result.text = cleanupItemText(result.text, result.labels, prefixes.label)

	result.project = getProjectFromPrefix(result.text, mode)
	result.text = result.project !== null ? cleanupItemText(result.text, [result.project], prefixes.project) : result.text

	result.priority = getPriority(result.text, prefixes.priority)
	result.text = result.priority !== null ? cleanupItemText(result.text, [String(result.priority)], prefixes.priority) : result.text

	result.assignees = getItemsFromPrefix(result.text, prefixes.assignee)

	const {text, labels, project, priority, assignees} = cleanupResult(result, prefixes)
	return {text, labels, project, priority, assignees}
}

function escapeRegExp(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&')
}

function unquote(value: string): string {
	const quote = value.charAt(0)
	if ((quote === '"' || quote === '\'') && value.length >= 2 && value.endsWith(quote)) {
		return value.slice(1, -1)
	}
	return value
}

/**
 * Splits the text into plain parts and the prefixes the parser recognised, so the field can highlight
 * them. Only what parseQuickAdd kept is highlighted: the first project, the first valid priority.
 */
export function segmentQuickAdd(input: string, result: QuickAddResult, mode: PrefixMode = PrefixMode.Default): Segment[] {
	const prefixes = PREFIXES[mode]
	if (prefixes === undefined) {
		return [{text: input, kind: null}]
	}

	const kinds = new Map<string, TokenKind>([
		[prefixes.label, 'label'],
		[prefixes.project, 'project'],
		[prefixes.priority, 'priority'],
		[prefixes.assignee, 'assignee'],
	])
	const characters = Array.from(kinds.keys()).map(escapeRegExp).join('')
	const token = new RegExp(`(^|\\s)([${characters}])('[^']*'|"[^"]*"|\\S*)`, 'g')

	const segments: Segment[] = []
	let projectFound = false
	let priorityFound = false
	let position = 0

	for (const match of input.matchAll(token)) {
		const [, space, prefix, rawValue] = match
		const kind = kinds.get(prefix)
		const value = unquote(rawValue)
		let recognised = false
		switch (kind) {
			case 'label':
				recognised = result.labels.includes(value)
				break
			case 'project':
				recognised = !projectFound && value === result.project
				projectFound ||= recognised
				break
			case 'priority':
				recognised = !priorityFound && value === String(result.priority)
				priorityFound ||= recognised
				break
			case 'assignee':
				recognised = result.assignees.includes(value)
				break
		}
		if (!recognised || kind === undefined) {
			continue
		}

		const start = match.index + space.length
		if (start > position) {
			segments.push({text: input.slice(position, start), kind: null})
		}
		const end = start + prefix.length + rawValue.length
		segments.push({text: input.slice(start, end), kind})
		position = end
	}

	if (position < input.length) {
		segments.push({text: input.slice(position), kind: null})
	}
	return segments
}

/** The title the task gets once the people it names are assigned, like the app does after creating it. */
export function taskTitle(result: QuickAddResult, mode: PrefixMode = PrefixMode.Default): string {
	const prefix = PREFIXES[mode]?.assignee
	const text = prefix === undefined ? result.text : cleanupItemText(result.text, result.assignees, prefix)
	return text.replace(/\s{2,}/g, ' ').trim()
}

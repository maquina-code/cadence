import {KNOWN_LABELS, PEOPLE, PRIORITY_NAMES, QUICK_ADD_EXAMPLES} from '../data/demo'
import {BEAT, canAutoplay, sleep, watchPlayback} from './motion'
import {parseQuickAdd, segmentQuickAdd, taskTitle, type QuickAddResult, type TokenKind} from './quickAddTokens'

// The quick add demo: example tasks are typed into the field while it is on screen; the prefixes light up
// as the parser recognises them and the fields they fill pop in below. Clicking the field hands it over to
// the visitor, with the same recognition live.

// The list keeps three rows: each new task pushes the oldest one out, so the card never grows.
const MAX_ROWS = 3
const IDLE_MS = 500

interface Chip {
	key: string
	kind: TokenKind
	value: string
}

const CHIP_NAMES: Record<TokenKind, string> = {
	label: 'Etiqueta',
	project: 'Projeto',
	priority: 'Prioridade',
	assignee: 'Responsável',
}

function capitalise(value: string): string {
	return value.charAt(0).toUpperCase() + value.slice(1)
}

function chipsOf(result: QuickAddResult): Chip[] {
	const chips: Chip[] = result.labels.map(value => ({key: `label:${value}`, kind: 'label', value}))
	if (result.project !== null) {
		chips.push({key: `project:${result.project}`, kind: 'project', value: result.project})
	}
	if (result.priority !== null && result.priority > 0) {
		chips.push({key: `priority:${result.priority}`, kind: 'priority', value: PRIORITY_NAMES[result.priority] ?? String(result.priority)})
	}
	for (const value of result.assignees) {
		chips.push({key: `assignee:${value}`, kind: 'assignee', value: capitalise(value)})
	}
	return chips
}

function avatar(name: string, size = ''): HTMLElement {
	const element = document.createElement('span')
	const colour = PEOPLE[name.toLowerCase()] ?? 'c'
	element.className = `avatar avatar--${colour} ${size}`.trim()
	element.textContent = name.charAt(0).toUpperCase()
	return element
}

function label(value: string): HTMLElement {
	const element = document.createElement('span')
	const known = KNOWN_LABELS.includes(value.toLowerCase())
	element.className = `label label--${known ? value.toLowerCase() : 'other'}`
	element.textContent = value
	return element
}

export function initQuickAddDemo(): void {
	const root = document.querySelector<HTMLElement>('[data-qa]')
	const form = root?.querySelector<HTMLFormElement>('[data-qa-form]')
	const input = root?.querySelector<HTMLInputElement>('[data-qa-input]')
	const mirror = root?.querySelector<HTMLElement>('[data-qa-mirror]')
	const chipsBox = root?.querySelector<HTMLElement>('[data-qa-chips]')
	const list = root?.querySelector<HTMLElement>('[data-qa-list]')
	const icons = root?.querySelector<HTMLTemplateElement>('[data-qa-icons]')
	if (!root || !form || !input || !mirror || !chipsBox || !list || !icons) {
		return
	}

	const emptyNote = chipsBox.querySelector('.qa-chips__empty')
	const shownChips = new Map<string, HTMLElement>()
	let knownTokens = new Set<string>()
	let engaged = false
	let idleTimer = 0

	const icon = (kind: TokenKind): Node | null => {
		const source = icons.content.querySelector(`[data-kind="${kind}"] svg`)
		return source === null ? null : source.cloneNode(true)
	}

	const renderChips = (chips: Chip[]) => {
		const keys = new Set(chips.map(chip => chip.key))
		for (const [key, element] of shownChips) {
			if (!keys.has(key)) {
				element.remove()
				shownChips.delete(key)
			}
		}
		for (const chip of chips) {
			if (shownChips.has(chip.key)) {
				continue
			}
			const element = document.createElement('span')
			element.className = `qa-chip qa-chip--${chip.kind}`
			const mark = chip.kind === 'assignee' ? avatar(chip.value) : icon(chip.kind)
			if (mark !== null) {
				element.append(mark)
			}
			const name = document.createElement('span')
			name.className = 'qa-chip__key'
			name.textContent = `${CHIP_NAMES[chip.kind]}:`
			const value = document.createElement('span')
			value.className = 'qa-chip__value'
			value.textContent = chip.value
			element.append(name, value)
			chipsBox.append(element)
			shownChips.set(chip.key, element)
		}
		if (emptyNote instanceof HTMLElement) {
			emptyNote.hidden = chips.length > 0
		}
	}

	const renderMirror = (value: string, result: QuickAddResult, caret: boolean) => {
		const tokens = new Set<string>()
		const nodes: Node[] = []
		let offset = 0
		for (const segment of segmentQuickAdd(value, result)) {
			if (segment.kind === null) {
				nodes.push(document.createTextNode(segment.text))
			} else {
				const id = `${offset}:${segment.kind}`
				const token = document.createElement('span')
				token.className = `qa-token qa-token--${segment.kind}`
				token.classList.toggle('is-known', knownTokens.has(id))
				token.textContent = segment.text
				nodes.push(token)
				tokens.add(id)
			}
			offset += segment.text.length
		}
		if (caret) {
			const caretElement = document.createElement('span')
			caretElement.className = 'qa-caret'
			nodes.push(caretElement)
		}
		knownTokens = tokens
		mirror.replaceChildren(...nodes)
	}

	const syncScroll = (followEnd: boolean) => {
		if (followEnd) {
			input.scrollLeft = input.scrollWidth
			mirror.scrollLeft = mirror.scrollWidth
		} else {
			mirror.scrollLeft = input.scrollLeft
		}
	}

	// While a word is being typed its chip waits, so chips do not flicker on every letter.
	const render = (value: string, {final = false, caret = false} = {}) => {
		// Writing the same value again could move the visitor's cursor.
		if (input.value !== value) {
			input.value = value
		}
		const result = parseQuickAdd(value)
		renderMirror(value, result, caret)
		const settled = final || /\s$/.test(value) ? value : value.replace(/\S+$/, '')
		renderChips(chipsOf(settled === value ? result : parseQuickAdd(settled)))
		syncScroll(caret)
	}

	const addTask = (value: string) => {
		const result = parseQuickAdd(value)
		const title = taskTitle(result)
		if (title === '') {
			return
		}

		const row = document.createElement('li')
		row.className = 'mock-row is-new'
		const check = document.createElement('span')
		check.className = 'check'
		const name = document.createElement('span')
		name.className = 'mock-row__title'
		name.textContent = title
		const meta = document.createElement('span')
		meta.className = 'mock-row__meta'
		if (result.project !== null) {
			const project = document.createElement('span')
			project.className = 'qa-row-project'
			const dot = document.createElement('span')
			dot.className = 'dot dot--purple'
			project.append(dot, result.project)
			meta.append(project)
		}
		result.labels.forEach(value => meta.append(label(value)))
		if (result.priority !== null && result.priority >= 3) {
			const priority = document.createElement('span')
			priority.className = 'priority'
			priority.textContent = PRIORITY_NAMES[result.priority] ?? ''
			meta.append(priority)
		}
		result.assignees.forEach(person => meta.append(avatar(person, 'avatar--sm')))
		row.append(check, name, meta)

		list.prepend(row)
		while (list.children.length > MAX_ROWS) {
			list.lastElementChild?.remove()
		}
		window.setTimeout(() => row.classList.add('is-settled'), 1200)
	}

	// The visitor takes over: the demo stops and the field becomes theirs.
	const engage = () => {
		if (engaged) {
			return
		}
		engaged = true
		chipsBox.setAttribute('aria-live', 'polite')
		render('')
	}

	input.addEventListener('focus', engage)
	input.addEventListener('input', () => {
		engage()
		render(input.value)
		window.clearTimeout(idleTimer)
		idleTimer = window.setTimeout(() => render(input.value, {final: true}), IDLE_MS)
	})
	input.addEventListener('scroll', () => syncScroll(false))
	input.addEventListener('keyup', () => syncScroll(false))
	input.addEventListener('select', () => syncScroll(false))
	form.addEventListener('submit', event => {
		event.preventDefault()
		engage()
		addTask(input.value)
		render('')
		input.focus()
	})

	// Without motion, the first example is shown already parsed.
	if (!canAutoplay()) {
		render(QUICK_ADD_EXAMPLES[0], {final: true})
		return
	}

	let playing = false
	let wake: (() => void) | null = null
	const whenPlaying = () => playing ? Promise.resolve() : new Promise<void>(resolve => {
		wake = resolve
	})
	watchPlayback(root, isPlaying => {
		playing = isPlaying
		if (playing && wake !== null) {
			wake()
			wake = null
		}
	})

	const typeExamples = async () => {
		for (let round = 0; !engaged; round++) {
			const phrase = QUICK_ADD_EXAMPLES[round % QUICK_ADD_EXAMPLES.length]
			for (let length = 1; length <= phrase.length; length++) {
				await whenPlaying()
				if (engaged) {
					return
				}
				render(phrase.slice(0, length), {caret: true})
				await sleep(45 + Math.random() * 30 + (phrase.charAt(length - 1) === ' ' ? 60 : 0))
			}
			render(phrase, {final: true, caret: true})
			await sleep(BEAT * 1.5)
			await whenPlaying()
			if (engaged) {
				return
			}
			addTask(phrase)
			render('')
			await sleep(BEAT)
		}
	}
	void typeExamples()
}

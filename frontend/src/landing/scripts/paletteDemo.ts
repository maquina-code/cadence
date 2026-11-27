import {PALETTE_QUERY} from '../data/demo'
import {BEAT, canAutoplay, sleep, watchPlayback} from './motion'

// The command palette demo: a search is typed and the results narrow down as the app's palette does.

function fold(text: string): string {
	return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()
}

export function initPaletteDemo(): void {
	const root = document.querySelector<HTMLElement>('[data-palette]')
	const typed = root?.querySelector<HTMLElement>('[data-palette-typed]')
	if (!root || !typed) {
		return
	}

	const items = Array.from(root.querySelectorAll<HTMLElement>('[data-palette-item]'), element => {
		const text = element.querySelector<HTMLElement>('[data-text]')
		return {element, text, label: text?.textContent ?? '', group: element.dataset.paletteItem ?? ''}
	})
	const groups = Array.from(root.querySelectorAll<HTMLElement>('[data-palette-group]'))

	const render = (query: string) => {
		typed.textContent = query
		const folded = fold(query)
		let first = true
		for (const item of items) {
			// With nothing typed the palette offers its commands; a search looks through everything.
			const visible = folded === '' ? item.group === 'commands' : fold(item.label).includes(folded)
			item.element.classList.toggle('is-hidden', !visible)
			item.element.classList.toggle('is-current', visible && first)
			first &&= !visible

			if (item.text === null) {
				continue
			}
			const start = folded === '' ? -1 : fold(item.label).indexOf(folded)
			if (!visible || start < 0) {
				item.text.textContent = item.label
				continue
			}
			const mark = document.createElement('mark')
			mark.textContent = item.label.slice(start, start + query.length)
			item.text.replaceChildren(item.label.slice(0, start), mark, item.label.slice(start + query.length))
		}
		for (const group of groups) {
			const hasItems = items.some(item => item.group === group.dataset.paletteGroup && !item.element.classList.contains('is-hidden'))
			group.classList.toggle('is-hidden', !hasItems)
		}
	}

	if (!canAutoplay()) {
		render(PALETTE_QUERY)
		return
	}
	render('')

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

	const loop = async () => {
		for (;;) {
			await sleep(BEAT)
			for (let length = 1; length <= PALETTE_QUERY.length; length++) {
				await whenPlaying()
				render(PALETTE_QUERY.slice(0, length))
				await sleep(110 + Math.random() * 60)
			}
			await sleep(BEAT * 3)
			for (let length = PALETTE_QUERY.length - 1; length >= 0; length--) {
				await whenPlaying()
				render(PALETTE_QUERY.slice(0, length))
				await sleep(55)
			}
		}
	}
	void loop()
}

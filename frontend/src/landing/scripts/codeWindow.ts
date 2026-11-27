import {canAutoplay} from './motion'
import {initTabs, selectTab} from './tabs'

// The code examples of the integrations section: tabs, a copy button, and lines typed in on first showing.

const MS_PER_CHARACTER = 11
const PAUSE_PER_LINE_MS = 70
const COPIED_MS = 2000

function codeOf(panel: HTMLElement): string {
	return Array.from(panel.querySelectorAll('.code-line'), line => line.textContent ?? '').join('\n')
}

// Each line is revealed one character per step; lines follow one another.
function type(panel: HTMLElement, animate: boolean) {
	if (panel.classList.contains('is-typed')) {
		return
	}
	let delay = 150
	for (const line of panel.querySelectorAll<HTMLElement>('.code-line')) {
		const characters = Math.max(1, (line.textContent ?? '').length)
		const duration = animate ? characters * MS_PER_CHARACTER : 0
		line.style.setProperty('--chars', String(characters))
		line.style.setProperty('--dur', `${duration}ms`)
		line.style.setProperty('--delay', `${animate ? delay : 0}ms`)
		delay += duration + PAUSE_PER_LINE_MS
	}
	panel.classList.add('is-typed')
}

async function copy(text: string): Promise<boolean> {
	try {
		await navigator.clipboard.writeText(text)
		return true
	} catch {
		return false
	}
}

export function initCodeWindow(): void {
	const root = document.querySelector<HTMLElement>('[data-code]')
	if (!root) {
		return
	}

	const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-code-tab]'))
	const panels = Array.from(root.querySelectorAll<HTMLElement>('[data-code-panel]'))
	const button = root.querySelector<HTMLButtonElement>('[data-code-copy]')
	const buttonLabel = button?.querySelector('[data-code-copy-label]')
	let seen = false

	const activePanel = () => panels.find(panel => !panel.hidden) ?? panels[0]

	if (!canAutoplay()) {
		panels.forEach(panel => type(panel, false))
	}

	initTabs(tabs, tab => {
		selectTab(tabs, tab)
		if (seen) {
			type(activePanel(), canAutoplay())
		}
	})

	new IntersectionObserver((entries, observer) => {
		if (entries.some(entry => entry.isIntersecting)) {
			seen = true
			type(activePanel(), canAutoplay())
			observer.disconnect()
		}
	}, {rootMargin: '0px 0px -15% 0px'}).observe(root)

	let resetTimer = 0
	button?.addEventListener('click', async () => {
		const done = await copy(codeOf(activePanel()))
		if (buttonLabel) {
			buttonLabel.textContent = done ? 'Copiado' : 'Não foi possível copiar'
		}
		button.classList.toggle('is-done', done)
		window.clearTimeout(resetTimer)
		resetTimer = window.setTimeout(() => {
			if (buttonLabel) {
				buttonLabel.textContent = 'Copiar'
			}
			button.classList.remove('is-done')
		}, COPIED_MS)
	})
}

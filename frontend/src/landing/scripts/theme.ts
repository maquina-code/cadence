import {canAutoplay} from './motion'

// Light and dark theme. theme-init.js applies the saved choice (or the system's) before the first paint;
// this module switches it, with a circular reveal from the control that was used.

const STORAGE_KEY = 'cadence-lp-theme'
const REVEAL_MS = 500

const root = document.documentElement
const systemDark = window.matchMedia('(prefers-color-scheme: dark)')

function isDark(): boolean {
	return root.classList.contains('dark')
}

function readChoice(): string | null {
	try {
		return localStorage.getItem(STORAGE_KEY)
	} catch {
		return null
	}
}

function render() {
	const dark = isDark()
	// Only icon buttons carry an aria-label; buttons with visible text keep their text as the name.
	for (const button of document.querySelectorAll('[data-theme-toggle][aria-label]')) {
		button.setAttribute('aria-label', dark ? 'Usar o tema claro' : 'Usar o tema escuro')
	}
	for (const label of document.querySelectorAll('[data-theme-label]')) {
		label.textContent = dark ? 'Tema claro' : 'Tema escuro'
	}
	for (const control of document.querySelectorAll('[data-theme-switch]')) {
		control.setAttribute('aria-checked', String(dark))
	}
}

function apply(dark: boolean, remember: boolean) {
	root.classList.toggle('dark', dark)
	root.classList.toggle('light', !dark)
	if (remember) {
		try {
			localStorage.setItem(STORAGE_KEY, dark ? 'dark' : 'light')
		} catch {
			// Without storage the choice lasts until the page is closed.
		}
	}
	render()
}

function toggleFrom(origin: Element) {
	const dark = !isDark()
	if (!('startViewTransition' in document) || !canAutoplay()) {
		apply(dark, true)
		return
	}

	const rect = origin.getBoundingClientRect()
	const x = rect.left + rect.width / 2
	const y = rect.top + rect.height / 2
	const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))

	const transition = document.startViewTransition(() => apply(dark, true))
	transition.ready
		.then(() => {
			root.animate(
				{clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`]},
				{duration: REVEAL_MS, easing: 'cubic-bezier(.2, .7, .2, 1)', pseudoElement: '::view-transition-new(root)'},
			)
		})
		.catch(() => {
			// The transition was skipped; the theme has changed anyway.
		})
}

export function initTheme(): void {
	render()
	for (const control of document.querySelectorAll('[data-theme-toggle], [data-theme-switch]')) {
		control.addEventListener('click', () => toggleFrom(control))
	}
	// Until the visitor picks a theme, the page follows the system.
	systemDark.addEventListener('change', event => {
		if (readChoice() === null) {
			apply(event.matches, false)
		}
	})
}

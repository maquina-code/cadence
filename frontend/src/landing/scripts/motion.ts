// Motion rules shared by every demo: the visitor's "pause animations" choice, the system's reduced motion
// setting, and whether a part of the page is on screen.

const STORAGE_KEY = 'cadence-lp-motion'

/** One beat of the brand, in milliseconds. Every loop on the page lasts whole beats. */
export const BEAT = 1400

const root = document.documentElement
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
const listeners = new Set<() => void>()

export function isMotionPaused(): boolean {
	return root.classList.contains('motion-paused')
}

export function prefersReducedMotion(): boolean {
	return reducedMotion.matches
}

/** Whether demos may move on their own. */
export function canAutoplay(): boolean {
	return !isMotionPaused() && !prefersReducedMotion()
}

export function onMotionChange(listener: () => void): void {
	listeners.add(listener)
}

function notify() {
	listeners.forEach(listener => listener())
}

function renderToggles() {
	const paused = isMotionPaused()
	for (const label of document.querySelectorAll('[data-motion-label]')) {
		label.textContent = paused ? 'Retomar animações' : 'Pausar animações'
	}
}

function setPaused(paused: boolean) {
	root.classList.toggle('motion-paused', paused)
	try {
		localStorage.setItem(STORAGE_KEY, paused ? 'paused' : 'running')
	} catch {
		// Storage can be blocked; the choice then lasts until the page is closed.
	}
	renderToggles()
	notify()
}

/**
 * Calls `listener(true)` when the element is on screen, the tab is visible and motion is allowed, and
 * `listener(false)` as soon as one of those stops being true.
 */
export function watchPlayback(element: Element, listener: (playing: boolean) => void): void {
	let onScreen = false
	let playing = false

	const update = () => {
		const next = onScreen && !document.hidden && canAutoplay()
		if (next !== playing) {
			playing = next
			listener(playing)
		}
	}

	new IntersectionObserver(([entry]) => {
		onScreen = entry.isIntersecting
		update()
	}).observe(element)
	onMotionChange(update)
}

export function sleep(milliseconds: number): Promise<void> {
	return new Promise(resolve => window.setTimeout(resolve, milliseconds))
}

export function initMotion(): void {
	renderToggles()
	for (const button of document.querySelectorAll('[data-motion-toggle]')) {
		button.addEventListener('click', () => setPaused(!isMotionPaused()))
	}
	reducedMotion.addEventListener('change', notify)
	document.addEventListener('visibilitychange', notify)

	// CSS loops run while their section is on screen. The hero is sticky, so it is always "on screen";
	// the header script tells it when the sheet has covered it (data-loop="manual").
	const loops = document.querySelectorAll('[data-loop]:not([data-loop="manual"])')
	const observer = new IntersectionObserver(entries => {
		for (const entry of entries) {
			entry.target.classList.toggle('is-playing', entry.isIntersecting)
		}
	})
	loops.forEach(loop => observer.observe(loop))
}

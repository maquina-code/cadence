import {canAutoplay} from './motion'

// Entrances and scenes.
// - data-reveal: the element rises in when it enters the screen.
// - data-stagger: its children rise in one after another.
// - data-play: a scene that plays once, when it enters the screen (it gets .is-visible).
// - data-replay: pointing at it with a mouse plays its scenes again.

const REPLAY_AFTER_MS = 2500

const shownAt = new WeakMap<Element, number>()

/** Plays a scene again from its first frame. */
export function replay(scene: HTMLElement): void {
	scene.classList.add('is-resetting')
	scene.classList.remove('is-visible')
	// Reading the layout applies the first frame before the scene is shown again.
	void scene.offsetWidth
	scene.classList.remove('is-resetting')
	scene.classList.add('is-visible')
	shownAt.set(scene, performance.now())
}

function initReplay() {
	for (const host of document.querySelectorAll<HTMLElement>('[data-replay]')) {
		host.addEventListener('pointerenter', event => {
			if (event.pointerType !== 'mouse' || !canAutoplay()) {
				return
			}
			const scenes = host.matches('[data-play]')
				? [host]
				: Array.from(host.querySelectorAll<HTMLElement>('[data-play]'))
			const now = performance.now()
			for (const scene of scenes) {
				// Only scenes that already finished their first showing, so a scroll under a still pointer does
				// not restart them.
				const since = shownAt.get(scene)
				if (since !== undefined && now - since > REPLAY_AFTER_MS) {
					replay(scene)
				}
			}
		})
	}
}

export function initReveal(): void {
	for (const group of document.querySelectorAll('[data-stagger]')) {
		Array.from(group.children).forEach((child, index) => {
			if (child instanceof HTMLElement) {
				child.style.setProperty('--i', String(index))
			}
		})
	}

	const observer = new IntersectionObserver(entries => {
		// Elements that arrive together enter one after another.
		let order = 0
		for (const entry of entries) {
			if (!entry.isIntersecting || !(entry.target instanceof HTMLElement)) {
				continue
			}
			const target = entry.target
			if (target.matches('[data-reveal]:not([data-stagger])')) {
				target.style.setProperty('--i', String(order++))
			}
			target.classList.add('is-visible')
			shownAt.set(target, performance.now())
			observer.unobserve(target)
		}
	}, {rootMargin: '0px 0px -12% 0px'})

	document.querySelectorAll('[data-reveal], [data-stagger], [data-play]').forEach(target => observer.observe(target))
	initReplay()
}

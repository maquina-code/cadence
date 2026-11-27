import {canAutoplay} from './motion'

// The small cards around the hero week follow the pointer a little, each at its own depth.

export function initParallax(): void {
	const visual = document.querySelector<HTMLElement>('[data-parallax]')
	const hero = visual?.closest<HTMLElement>('[data-hero]')
	if (!visual || !hero || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
		return
	}

	let frame = 0
	let x = 0
	let y = 0

	const apply = () => {
		frame = 0
		visual.style.setProperty('--px', x.toFixed(3))
		visual.style.setProperty('--py', y.toFixed(3))
	}
	const schedule = () => {
		if (frame === 0) {
			frame = window.requestAnimationFrame(apply)
		}
	}

	hero.addEventListener('pointermove', event => {
		if (!canAutoplay()) {
			return
		}
		const rect = hero.getBoundingClientRect()
		x = ((event.clientX - rect.left) / rect.width - .5) * 2
		y = ((event.clientY - rect.top) / rect.height - .5) * 2
		schedule()
	})
	hero.addEventListener('pointerleave', () => {
		x = 0
		y = 0
		schedule()
	})
}

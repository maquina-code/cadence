import {canAutoplay} from './motion'

// The numbers of the facts strip count up from zero when they come into view. Screen readers get the
// final number from hidden text, so the moving digits are hidden from them.

const DURATION_MS = 900

function countUp(element: HTMLElement) {
	const target = Number(element.dataset.count)
	const start = performance.now()

	const step = (now: number) => {
		const progress = Math.min(1, (now - start) / DURATION_MS)
		const eased = 1 - (1 - progress) ** 3
		element.textContent = String(Math.round(target * eased))
		if (progress < 1) {
			window.requestAnimationFrame(step)
		}
	}
	window.requestAnimationFrame(step)
}

export function initCounters(): void {
	if (!canAutoplay()) {
		return
	}

	const observer = new IntersectionObserver(entries => {
		for (const entry of entries) {
			if (entry.isIntersecting && entry.target instanceof HTMLElement) {
				observer.unobserve(entry.target)
				countUp(entry.target)
			}
		}
	}, {rootMargin: '0px 0px -10% 0px'})

	for (const counter of document.querySelectorAll<HTMLElement>('[data-count]')) {
		counter.textContent = '0'
		observer.observe(counter)
	}
}

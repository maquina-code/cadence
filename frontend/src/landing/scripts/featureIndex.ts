import {canAutoplay} from './motion'
import {replay} from './reveal'

// The full feature list: on phones every category starts closed, so the list does not take ten screens.
// Opening one draws its ticks again.

export function initFeatureIndex(): void {
	const root = document.querySelector<HTMLElement>('[data-feature-index]')
	if (!root) {
		return
	}

	const groups = Array.from(root.querySelectorAll<HTMLDetailsElement>('details'))
	if (window.matchMedia('(max-width: 768px)').matches) {
		groups.forEach(group => {
			group.open = false
		})
	}

	for (const group of groups) {
		group.addEventListener('toggle', () => {
			if (group.open && group.classList.contains('is-visible') && canAutoplay()) {
				replay(group)
			}
		})
	}
}

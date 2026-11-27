import {initTabs, selectTab} from './tabs'

// "Para quem é": three cards side by side, or three tabs on phones. Without the script all three cards
// are simply stacked.

const PHONE = window.matchMedia('(max-width: 768px)')

export function initAudience(): void {
	const root = document.querySelector<HTMLElement>('[data-audience]')
	const tablist = root?.querySelector<HTMLElement>('[data-audience-tabs]')
	if (!root || !tablist) {
		return
	}

	const tabs = Array.from(tablist.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
	const cards = Array.from(root.querySelectorAll<HTMLElement>('[data-audience-card]'))
	let selected: HTMLElement = tabs[0]

	const update = () => {
		const tabbed = PHONE.matches
		root.classList.toggle('is-tabbed', tabbed)
		cards.forEach((card, index) => {
			if (tabbed) {
				card.setAttribute('role', 'tabpanel')
				card.setAttribute('aria-labelledby', tabs[index]?.id ?? '')
			} else {
				card.removeAttribute('role')
				card.removeAttribute('aria-labelledby')
				card.hidden = false
			}
		})
		if (tabbed) {
			selectTab(tabs, selected)
		}
	}

	initTabs(tabs, tab => {
		selected = tab
		selectTab(tabs, tab)
	})
	PHONE.addEventListener('change', update)
	update()
}

// Tabs that follow the ARIA tabs pattern: arrow keys, Home and End move between them and select the
// focused tab. Each tab names its panel with aria-controls.

export function selectTab(tabs: HTMLElement[], selected: HTMLElement): void {
	for (const tab of tabs) {
		const isSelected = tab === selected
		tab.setAttribute('aria-selected', String(isSelected))
		tab.tabIndex = isSelected ? 0 : -1
		const panel = document.getElementById(tab.getAttribute('aria-controls') ?? '')
		if (panel !== null) {
			panel.hidden = !isSelected
		}
	}
}

export function initTabs(tabs: HTMLElement[], onSelect: (tab: HTMLElement) => void): void {
	tabs.forEach((tab, index) => {
		tab.addEventListener('click', () => onSelect(tab))
		tab.addEventListener('keydown', event => {
			let target: number
			switch (event.key) {
				case 'ArrowRight':
					target = (index + 1) % tabs.length
					break
				case 'ArrowLeft':
					target = (index - 1 + tabs.length) % tabs.length
					break
				case 'Home':
					target = 0
					break
				case 'End':
					target = tabs.length - 1
					break
				default:
					return
			}
			event.preventDefault()
			tabs[target].focus()
			onSelect(tabs[target])
		})
	})
}

/* global document, localStorage, window */
// Runs before the first paint, so a visitor who chose the dark theme or paused the animations never sees
// a flash of the other state. Kept as a tiny classic script because module scripts run after the paint.
(() => {
	const root = document.documentElement
	let theme = null
	let motion = null

	try {
		theme = localStorage.getItem('cadence-lp-theme')
		motion = localStorage.getItem('cadence-lp-motion')
	} catch {
		// Storage can be blocked; the system preferences still apply.
	}

	const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
	root.classList.add(theme === 'dark' || (theme === null && prefersDark) ? 'dark' : 'light')

	if (motion === 'paused') {
		root.classList.add('motion-paused')
	}

	// Content that animates in starts hidden only when the page script can reveal it. If that script never
	// arrives, the content is shown anyway.
	root.classList.add('js')
	window.setTimeout(() => {
		if (!root.classList.contains('lp-ready')) {
			root.classList.remove('js')
		}
	}, 4000)
})()

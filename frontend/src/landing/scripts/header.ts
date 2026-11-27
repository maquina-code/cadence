// The top bar: transparent over the hero, the app's translucent bar past it; the reading progress; the
// mobile menu; and the link of the section being read.

const DESKTOP = window.matchMedia('(min-width: 1024px)')

function initMenu(header: HTMLElement, onChange: () => void) {
	const button = header.querySelector<HTMLButtonElement>('[data-menu-toggle]')
	const menu = header.querySelector<HTMLElement>('[data-menu]')
	if (button === null || menu === null) {
		return
	}

	const setOpen = (open: boolean) => {
		button.setAttribute('aria-expanded', String(open))
		button.setAttribute('aria-label', open ? 'Fechar o menu' : 'Abrir o menu')
		menu.hidden = !open
		header.classList.toggle('is-menu-open', open)
		onChange()
	}

	button.addEventListener('click', () => setOpen(menu.hidden !== false))
	menu.addEventListener('click', event => {
		if (event.target instanceof Element && event.target.closest('a') !== null) {
			setOpen(false)
		}
	})
	document.addEventListener('keydown', event => {
		if (event.key === 'Escape' && !menu.hidden) {
			setOpen(false)
			button.focus()
		}
	})
	document.addEventListener('click', event => {
		if (!menu.hidden && event.target instanceof Node && !header.contains(event.target)) {
			setOpen(false)
		}
	})
	DESKTOP.addEventListener('change', event => {
		if (event.matches) {
			setOpen(false)
		}
	})
}

// Marks the link of the section that crosses the middle of the screen.
function initActiveLink(header: HTMLElement) {
	const links = new Map<Element, HTMLAnchorElement>()
	for (const link of header.querySelectorAll<HTMLAnchorElement>('.site-nav a[href^="#"]')) {
		const section = document.getElementById(link.hash.slice(1))
		if (section !== null) {
			links.set(section, link)
		}
	}

	const observer = new IntersectionObserver(entries => {
		for (const entry of entries) {
			const link = links.get(entry.target)
			if (link === undefined) {
				continue
			}
			if (entry.isIntersecting) {
				links.forEach(other => other.removeAttribute('aria-current'))
				link.setAttribute('aria-current', 'true')
			} else if (link.getAttribute('aria-current') === 'true') {
				link.removeAttribute('aria-current')
			}
		}
	}, {rootMargin: '-45% 0px -50% 0px'})
	links.forEach((_link, section) => observer.observe(section))
}

export function initHeader(): void {
	const header = document.querySelector<HTMLElement>('[data-header]')
	const hero = document.querySelector<HTMLElement>('[data-hero]')
	const sheet = document.querySelector<HTMLElement>('[data-sheet]')
	if (header === null || hero === null || sheet === null) {
		return
	}

	const progress = header.querySelector<HTMLElement>('.scroll-progress')
	const progressByScript = !CSS.supports('animation-timeline: scroll()')
	let frame = 0

	const update = () => {
		frame = 0
		const sheetTop = sheet.getBoundingClientRect().top
		const onStage = sheetTop > header.offsetHeight && !header.classList.contains('is-menu-open')
		header.classList.toggle('is-on-stage', onStage)
		header.classList.toggle('is-solid', !onStage)
		// The hero stays put under the sheet; once the sheet covers it, its loops stop.
		hero.classList.toggle('is-playing', sheetTop > 0)

		if (progressByScript && progress !== null) {
			const scrollable = document.documentElement.scrollHeight - window.innerHeight
			progress.style.setProperty('--progress', String(scrollable > 0 ? window.scrollY / scrollable : 0))
		}
	}
	const schedule = () => {
		if (frame === 0) {
			frame = window.requestAnimationFrame(update)
		}
	}

	window.addEventListener('scroll', schedule, {passive: true})
	window.addEventListener('resize', schedule)
	update()

	initMenu(header, schedule)
	initActiveLink(header)
}

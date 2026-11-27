import {VIEWS_DEPENDENCIES, VIEWS_TASKS} from '../data/demo'
import {BEAT, canAutoplay, watchPlayback} from './motion'
import {initTabs, selectTab} from './tabs'
import {arrowBetween, layoutStage, VIEW_NAMES, type StageLayout, type ViewName} from './viewsLayout'

// "Same tasks, four views": the six tasks move between the layouts of viewsLayout.ts. The demo moves on by
// itself every four beats while it is on screen, until the visitor picks a view.

const ADVANCE_MS = BEAT * 4
const STAGGER_MS = 40

function isViewName(value: string | undefined): value is ViewName {
	return VIEW_NAMES.includes(value as ViewName)
}

export function initViewsDemo(): void {
	const root = document.querySelector<HTMLElement>('[data-views]')
	const stage = root?.querySelector<HTMLElement>('[data-views-stage]')
	if (root === null || root === undefined || stage === null || stage === undefined) {
		return
	}

	const tabs = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-view-tab]'))
	const elements = VIEWS_TASKS.map(task => stage.querySelector<HTMLElement>(`[data-task="${task.id}"]`))
	const arrows = VIEWS_DEPENDENCIES.map(({from, to}) => ({
		from: VIEWS_TASKS.findIndex(task => task.id === from),
		to: VIEWS_TASKS.findIndex(task => task.id === to),
		line: stage.querySelector(`[data-arrow="${from}:${to}"]`),
		head: stage.querySelector(`[data-arrow-head="${from}:${to}"]`),
	}))

	let view: ViewName = 'list'
	let layout: StageLayout | null = null
	let measuredWidth = 0
	let playing = false
	let chosen = false
	let timer = 0

	const apply = (animate: boolean) => {
		if (layout === null) {
			return
		}
		stage.classList.toggle('is-animated', animate)
		const boxes = layout.views[view].boxes
		elements.forEach((element, index) => {
			const box = boxes[index]
			if (element === null || box === undefined) {
				return
			}
			element.style.setProperty('--x', `${box.x}px`)
			element.style.setProperty('--y', `${box.y}px`)
			element.style.setProperty('--w', `${box.w}px`)
			element.style.setProperty('--h', `${box.h}px`)
			element.style.setProperty('--delay', `${index * STAGGER_MS}ms`)
		})

		// The arrows always follow the Gantt bars; they are only drawn while the Gantt view is shown.
		const gantt = layout.views.gantt.boxes
		for (const arrow of arrows) {
			const from = gantt[arrow.from]
			const to = gantt[arrow.to]
			if (from === undefined || to === undefined) {
				continue
			}
			const {line, head} = arrowBetween(from, to)
			arrow.line?.setAttribute('d', line)
			arrow.head?.setAttribute('d', head)
		}
	}

	const measure = () => {
		const width = stage.getBoundingClientRect().width
		if (width === 0 || width === measuredWidth) {
			return
		}
		measuredWidth = width
		const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
		layout = layoutStage(VIEWS_TASKS, width, rem)
		stage.style.setProperty('--stage-h', `${layout.height}px`)
		for (const [name, value] of Object.entries(layout.vars)) {
			stage.style.setProperty(name, value)
		}
		apply(false)
		stage.classList.add('is-ready')
	}

	const show = (next: ViewName) => {
		view = next
		stage.dataset.view = next
		const tab = tabs.find(candidate => candidate.dataset.viewTab === next)
		if (tab !== undefined) {
			selectTab(tabs, tab)
		}
		apply(canAutoplay())
	}

	// The tab of the current view fills up during the beats before the next one.
	const schedule = () => {
		window.clearTimeout(timer)
		tabs.forEach(tab => tab.classList.remove('is-counting'))
		if (!playing || chosen) {
			return
		}
		const tab = tabs.find(candidate => candidate.dataset.viewTab === view)
		if (tab !== undefined) {
			void tab.offsetWidth
			tab.classList.add('is-counting')
		}
		timer = window.setTimeout(() => {
			show(VIEW_NAMES[(VIEW_NAMES.indexOf(view) + 1) % VIEW_NAMES.length])
			schedule()
		}, ADVANCE_MS)
	}

	initTabs(tabs, tab => {
		const next = tab.dataset.viewTab
		if (!isViewName(next)) {
			return
		}
		chosen = true
		schedule()
		show(next)
	})

	measure()
	new ResizeObserver(() => window.requestAnimationFrame(measure)).observe(stage)
	watchPlayback(root, isPlaying => {
		playing = isPlaying
		schedule()
	})
}

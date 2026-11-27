import type {ViewsTask} from '../data/demo'

// Where each of the six demo tasks sits in each view. Pure geometry, so it can be tested without a browser:
// the demo moves the same elements between these boxes.

export type ViewName = 'list' | 'kanban' | 'gantt' | 'table'

export const VIEW_NAMES: ViewName[] = ['list', 'kanban', 'gantt', 'table']

/** Up to this stage width, in rem, the compact layouts apply. _views.scss has the same container query. */
export const COMPACT_REM = 32

export const GANTT_DAYS = 10

export const LANES = 3

export interface Box {
	x: number
	y: number
	w: number
	h: number
}

export interface ViewLayout {
	/** One box per task, in the order of the tasks. */
	boxes: Box[]
	height: number
}

export interface StageLayout {
	views: Record<ViewName, ViewLayout>
	/** The tallest view: every view gets this height, so switching never moves the rest of the page. */
	height: number
	/** Custom properties for the chrome of the views: lanes, day ruler and table header. */
	vars: Record<string, string>
	compact: boolean
}

// Sizes in rem, matching _views.scss and the app's own components.
const SIZE = {
	listInput: 2.5,
	listGap: .75,
	listRow: 2.75,
	laneGap: .75,
	lanePadX: .75,
	lanePadY: .625,
	laneHead: 1.25,
	laneHeadGap: .5,
	card: 4,
	cardCompact: 3.5,
	cardGap: .5,
	ruler: 2.75,
	ganttPad: .5,
	ganttRow: 2.25,
	ganttBar: 1.75,
	ganttMinBar: 2.5,
	tableHead: 2.25,
	tableRow: 2.5,
} as const

function rowsLayout(count: number, width: number, top: number, row: number): ViewLayout {
	return {
		boxes: Array.from({length: count}, (_value, index) => ({x: 0, y: top + index * row, w: width, h: row})),
		height: top + count * row,
	}
}

function kanbanLayout(tasks: ViewsTask[], width: number, rem: number, compact: boolean): ViewLayout & {laneHeight: number | null} {
	const gap = SIZE.laneGap * rem
	const padX = SIZE.lanePadX * rem
	const padY = SIZE.lanePadY * rem
	const head = (SIZE.laneHead + SIZE.laneHeadGap) * rem
	const cardGap = SIZE.cardGap * rem

	const lanes: number[][] = Array.from({length: LANES}, () => [])
	tasks.forEach((task, index) => lanes[task.lane].push(index))
	const boxes: Box[] = new Array(tasks.length)

	if (!compact) {
		// Three columns side by side, as tall as the stage.
		const laneWidth = (width - gap * (LANES - 1)) / LANES
		const card = SIZE.card * rem
		let bottom = 0
		lanes.forEach((indexes, lane) => indexes.forEach((taskIndex, position) => {
			const box = {
				x: lane * (laneWidth + gap) + padX,
				y: padY + head + position * (card + cardGap),
				w: laneWidth - 2 * padX,
				h: card,
			}
			boxes[taskIndex] = box
			bottom = Math.max(bottom, box.y + box.h)
		}))
		return {boxes, height: bottom + padY, laneHeight: null}
	}

	// Narrow stages stack the columns, with their cards side by side.
	const card = SIZE.cardCompact * rem
	const perLane = Math.max(1, ...lanes.map(indexes => indexes.length))
	const cardWidth = (width - 2 * padX - cardGap * (perLane - 1)) / perLane
	const laneHeight = padY + head + card + padY
	lanes.forEach((indexes, lane) => indexes.forEach((taskIndex, position) => {
		boxes[taskIndex] = {
			x: padX + position * (cardWidth + cardGap),
			y: lane * (laneHeight + gap) + padY + head,
			w: cardWidth,
			h: card,
		}
	}))
	return {boxes, height: LANES * laneHeight + (LANES - 1) * gap, laneHeight}
}

function ganttLayout(tasks: ViewsTask[], width: number, rem: number): ViewLayout {
	const day = width / GANTT_DAYS
	const top = (SIZE.ruler + SIZE.ganttPad) * rem
	const row = SIZE.ganttRow * rem
	const bar = SIZE.ganttBar * rem
	const minWidth = SIZE.ganttMinBar * rem

	const boxes = tasks.map((task, index) => {
		const [start, length] = task.gantt
		const w = Math.min(width, Math.max(minWidth, length * day))
		const x = Math.min(Math.max(0, start * day), width - w)
		return {x, y: top + index * row + (row - bar) / 2, w, h: bar}
	})
	return {boxes, height: top + tasks.length * row + SIZE.ganttPad * rem}
}

export function layoutStage(tasks: ViewsTask[], width: number, rem = 16): StageLayout {
	const compact = width <= COMPACT_REM * rem
	const kanban = kanbanLayout(tasks, width, rem, compact)
	const views: Record<ViewName, ViewLayout> = {
		list: rowsLayout(tasks.length, width, (SIZE.listInput + SIZE.listGap) * rem, SIZE.listRow * rem),
		kanban: {boxes: kanban.boxes, height: kanban.height},
		gantt: ganttLayout(tasks, width, rem),
		table: rowsLayout(tasks.length, width, SIZE.tableHead * rem, SIZE.tableRow * rem),
	}

	return {
		views,
		height: Math.ceil(Math.max(...VIEW_NAMES.map(name => views[name].height))),
		vars: {
			'--lane-gap': `${SIZE.laneGap * rem}px`,
			'--lane-h': kanban.laneHeight === null ? '100%' : `${kanban.laneHeight}px`,
			'--ruler-h': `${SIZE.ruler * rem}px`,
			'--head-h': `${SIZE.tableHead * rem}px`,
		},
		compact,
	}
}

const round = (value: number) => Math.round(value * 10) / 10

/** A dependency arrow of the Gantt chart, from the end of one bar to the start of the other. */
export function arrowBetween(from: Box, to: Box): {line: string, head: string} {
	const startX = round(from.x + from.w)
	const startY = round(from.y + from.h / 2)
	const endX = round(to.x)
	const endY = round(to.y + to.h / 2)
	const tip = 5
	const elbow = 8

	let line: string
	if (endX - startX >= 2 * elbow + tip) {
		line = `M${startX} ${startY}H${startX + elbow}V${endY}H${endX - tip}`
	} else {
		// The next bar starts before this one ends: drop between the rows, go back, then enter the bar.
		const between = round((from.y + from.h + to.y) / 2)
		line = `M${startX} ${startY}H${startX + elbow}V${between}H${endX - 2 * elbow}V${endY}H${endX - tip}`
	}

	return {
		line,
		head: `M${endX - tip} ${endY - 4}L${endX} ${endY}L${endX - tip} ${endY + 4}Z`,
	}
}

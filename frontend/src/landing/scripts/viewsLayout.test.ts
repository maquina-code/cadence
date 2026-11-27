import {describe, expect, it} from 'vitest'

import {VIEWS_DEPENDENCIES, VIEWS_TASKS} from '../data/demo'
import {arrowBetween, COMPACT_REM, layoutStage, VIEW_NAMES, type Box} from './viewsLayout'

const REM = 16
const WIDTHS = [288, 360, 480, COMPACT_REM * REM, COMPACT_REM * REM + 1, 640, 820, 1000]

function overlaps(a: Box, b: Box): boolean {
	return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
}

describe('views demo layout', () => {
	for (const width of WIDTHS) {
		describe(`on a ${width}px stage`, () => {
			const layout = layoutStage(VIEWS_TASKS, width, REM)

			it('uses the compact layouts up to the container query width', () => {
				expect(layout.compact).toBe(width <= COMPACT_REM * REM)
			})

			for (const view of VIEW_NAMES) {
				it(`places every task inside the stage in the ${view} view`, () => {
					const {boxes} = layout.views[view]
					expect(boxes).toHaveLength(VIEWS_TASKS.length)
					for (const box of boxes) {
						expect(box.w).toBeGreaterThan(0)
						expect(box.h).toBeGreaterThan(0)
						expect(box.x).toBeGreaterThanOrEqual(0)
						expect(box.y).toBeGreaterThanOrEqual(0)
						expect(box.x + box.w).toBeLessThanOrEqual(width + .001)
						expect(box.y + box.h).toBeLessThanOrEqual(layout.height)
					}
				})

				it(`keeps the tasks apart in the ${view} view`, () => {
					const {boxes} = layout.views[view]
					boxes.forEach((box, index) => {
						boxes.slice(index + 1).forEach(other => expect(overlaps(box, other)).toBe(false))
					})
				})
			}
		})
	}

	it('gives every view the height of the tallest one', () => {
		const layout = layoutStage(VIEWS_TASKS, 820, REM)
		const tallest = Math.max(...VIEW_NAMES.map(view => layout.views[view].height))
		expect(layout.height).toBe(Math.ceil(tallest))
	})

	it('draws each dependency from the end of one bar to the start of the next', () => {
		const {boxes} = layoutStage(VIEWS_TASKS, 820, REM).views.gantt
		for (const {from, to} of VIEWS_DEPENDENCIES) {
			const fromBox = boxes[VIEWS_TASKS.findIndex(task => task.id === from)]
			const toBox = boxes[VIEWS_TASKS.findIndex(task => task.id === to)]
			const {line, head} = arrowBetween(fromBox, toBox)
			expect(line.startsWith(`M${Math.round((fromBox.x + fromBox.w) * 10) / 10} `)).toBe(true)
			expect(head).toContain(`L${Math.round(toBox.x * 10) / 10} `)
		}
	})
})

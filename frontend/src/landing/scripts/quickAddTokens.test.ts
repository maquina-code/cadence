import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest'
import {createPinia, setActivePinia} from 'pinia'

import {queryClient} from '@/client/queryClient'
import {parseTaskText, PrefixMode} from '@/modules/quickAddMagic'
import {useAuthStore} from '@/stores/auth'

import {QUICK_ADD_EXAMPLES} from '../data/demo'
import {parseQuickAdd, segmentQuickAdd, taskTitle} from './quickAddTokens'

// The landing page cannot load the app's full parser, so it rebuilds it from the app's own helpers.
// These cases make sure both still agree whenever the app's quick add changes.
const CASES = [
	...QUICK_ADD_EXAMPLES,
	'Comprar café',
	'*cliente Ligar sobre o orçamento',
	'Revisar *"Site novo" com +Comercial',
	'Planejar !3 a campanha !5',
	'Dois projetos +Comercial +Site',
	'Etiqueta repetida *design *design',
	'Pedir ajuda @marina e @rafael',
	'"Texto literal *sem +prefixos"',
	'Prioridade inválida !9',
]

describe('quick add demo parser', () => {
	beforeEach(() => {
		vi.useFakeTimers()
		queryClient.clear()
		setActivePinia(createPinia())
		useAuthStore()
	})

	afterEach(() => {
		vi.useRealTimers()
	})

	for (const text of CASES) {
		it(`reads "${text}" like the app`, () => {
			const app = parseTaskText(text, PrefixMode.Default)
			expect(app.date).toBeNull()
			expect(app.repeats).toBeNull()

			const demo = parseQuickAdd(text)
			expect(demo.text).toBe(app.text)
			expect(demo.labels).toEqual(app.labels)
			expect(demo.project).toBe(app.project)
			expect(demo.priority).toBe(app.priority)
			expect(demo.assignees).toEqual(app.assignees)
		})
	}

	it('reads the Todoist prefixes like the app', () => {
		const text = 'Enviar proposta @cliente #Comercial !4 +marina'
		const app = parseTaskText(text, PrefixMode.Todoist)
		const demo = parseQuickAdd(text, PrefixMode.Todoist)
		expect(demo).toEqual({
			text: app.text,
			labels: app.labels,
			project: app.project,
			priority: app.priority,
			assignees: app.assignees,
		})
	})
})

describe('quick add highlighting', () => {
	it('marks the recognised prefixes and keeps the rest of the text', () => {
		const text = QUICK_ADD_EXAMPLES[0]
		const segments = segmentQuickAdd(text, parseQuickAdd(text))
		expect(segments.map(segment => segment.text).join('')).toBe(text)
		expect(segments.filter(segment => segment.kind !== null)).toEqual([
			{text: '*cliente', kind: 'label'},
			{text: '+Comercial', kind: 'project'},
			{text: '!4', kind: 'priority'},
			{text: '@marina', kind: 'assignee'},
		])
	})

	it('only marks the project and the priority the parser kept', () => {
		const text = 'Dois +Comercial +Site !9 !3 !5'
		const marked = segmentQuickAdd(text, parseQuickAdd(text)).filter(segment => segment.kind !== null)
		expect(marked).toEqual([
			{text: '+Comercial', kind: 'project'},
			{text: '!3', kind: 'priority'},
		])
	})

	it('gives the task its title without the people it was assigned to', () => {
		expect(taskTitle(parseQuickAdd(QUICK_ADD_EXAMPLES[0]))).toBe('Enviar proposta revisada')
	})
})

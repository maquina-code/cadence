// The cast of the demos: the "Site novo · Café Aurora" project, with Marina, Rafael and Bia.

export interface ViewsTask {
	/** Matches data-task in partials/views-tasks.html. */
	id: string
	/** Kanban column: 0 A fazer, 1 Em andamento, 2 Concluído. */
	lane: number
	/** Gantt bar as [start, length], in days from the Monday of this week. */
	gantt: [number, number]
}

export const VIEWS_TASKS: ViewsTask[] = [
	{id: 't1', lane: 2, gantt: [0, 1]},
	{id: 't2', lane: 2, gantt: [.5, 1.5]},
	{id: 't3', lane: 1, gantt: [2, 3]},
	{id: 't4', lane: 1, gantt: [2.5, 2]},
	{id: 't5', lane: 0, gantt: [7, 2]},
	{id: 't6', lane: 0, gantt: [9, 1]},
]

/** Dependencies drawn as arrows in the Gantt chart, from the end of one bar to the start of the next. */
export const VIEWS_DEPENDENCIES: {from: string, to: string}[] = [
	{from: 't3', to: 't5'},
	{from: 't5', to: 't6'},
]

/** Phrases typed by the quick add demo, in turn. */
export const QUICK_ADD_EXAMPLES = [
	'Enviar proposta revisada *cliente +Comercial !4 @marina',
	'Revisar o layout da home *design +Site !3 @bia',
	'Corrigir o envio do formulário *backend *urgente !5 @rafael',
]

/** The app's priority names in pt-BR (task.priority.* in the app translations). */
export const PRIORITY_NAMES: Record<number, string> = {
	1: 'Baixa',
	2: 'Média',
	3: 'Alta',
	4: 'Urgente',
	5: 'FAÇA AGORA',
}

/** Labels of the demo cast, with the classes that colour them. */
export const KNOWN_LABELS = ['design', 'urgente', 'backend', 'cliente']

/** Avatar colour of each person of the demo cast. */
export const PEOPLE: Record<string, string> = {
	marina: 'm',
	rafael: 'r',
	bia: 'b',
}

/** What the command palette demo types. */
export const PALETTE_QUERY = 'prop'

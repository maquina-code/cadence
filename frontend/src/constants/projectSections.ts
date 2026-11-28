export const PROJECT_SECTIONS = {
	TASKS: 'tasks',
	NOTES: 'notes',
	FILES: 'files',
} as const

export type ProjectSection = typeof PROJECT_SECTIONS[keyof typeof PROJECT_SECTIONS]

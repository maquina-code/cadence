import {
	keepPreviousData,
	queryOptions,
	useMutation,
} from '@tanstack/vue-query'
import {
	projectNotesCreate,
	projectNotesDelete,
	projectNotesList,
	projectNotesUpdate,
} from '@/client/generated'
import type {
	ProjectNote,
	ProjectNoteWritable,
} from '@/client/generated'
import {i18n} from '@/i18n'
import {contextMutationOptions} from './contextMutation'
import {
	removeFromPages,
	toPaginated,
	type Paginated,
} from './pagination'

export type ProjectNotePage = Paginated<ProjectNote>

export const projectNoteKeys = {
	project: (projectId: number) => ['projectNotes', 'list', projectId] as const,
	list: (projectId: number, page: number) => [...projectNoteKeys.project(projectId), page] as const,
}

export function projectNotesQuery(projectId: number, page: number) {
	return queryOptions({
		queryKey: projectNoteKeys.list(projectId, page),
		queryFn: async ({signal}): Promise<ProjectNotePage> => {
			const {data} = await projectNotesList({
				path: {project: projectId},
				query: {page},
				signal,
			})
			return toPaginated(data, page)
		},
		placeholderData: keepPreviousData,
	})
}

export function createProjectNoteMutationOptions() {
	return contextMutationOptions({
		mutationFn: async ({projectId, body}: {projectId: number, body: ProjectNoteWritable}) =>
			(await projectNotesCreate({path: {project: projectId}, body})).data,
		onSettled: ({projectId}, client) => client.invalidateQueries({queryKey: projectNoteKeys.project(projectId)}),
		successMessage: () => i18n.global.t('project.notes.createSuccess'),
	})
}

export function updateProjectNoteMutationOptions() {
	return contextMutationOptions({
		mutationFn: async ({projectId, id, body}: {projectId: number, id: number, body: ProjectNoteWritable}) =>
			(await projectNotesUpdate({path: {project: projectId, note: id}, body})).data,
		onSettled: ({projectId}, client) => client.invalidateQueries({queryKey: projectNoteKeys.project(projectId)}),
		successMessage: () => i18n.global.t('project.notes.updateSuccess'),
	})
}

export function deleteProjectNoteMutationOptions() {
	return contextMutationOptions({
		mutationFn: async ({projectId, id}: {projectId: number, id: number}) =>
			(await projectNotesDelete({path: {project: projectId, note: id}})).data,
		onSuccess: (_data, {projectId, id}, client) => removeFromPages<ProjectNote>(client, projectNoteKeys.project(projectId), note => note.id === id),
		onSettled: ({projectId}, client) => client.invalidateQueries({queryKey: projectNoteKeys.project(projectId)}),
		successMessage: () => i18n.global.t('project.notes.deleteSuccess'),
	})
}

export function useCreateProjectNoteMutation() { return useMutation(createProjectNoteMutationOptions()) }
export function useUpdateProjectNoteMutation() { return useMutation(updateProjectNoteMutationOptions()) }
export function useDeleteProjectNoteMutation() { return useMutation(deleteProjectNoteMutationOptions()) }

import {
	queryOptions,
	useMutation,
	type Query,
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

type ProjectNotesKey = ReturnType<typeof projectNoteKeys.list>

export function projectNotesQuery(projectId: number, page: number) {
	return queryOptions<ProjectNotePage, Error, ProjectNotePage, ProjectNotesKey>({
		queryKey: projectNoteKeys.list(projectId, page),
		queryFn: async ({signal}): Promise<ProjectNotePage> => {
			const {data} = await projectNotesList({
				path: {project: projectId},
				query: {page},
				signal,
			})
			return toPaginated(data, page)
		},
		// Not keepPreviousData: it would show the previous project's notes.
		placeholderData: (
			previousData: ProjectNotePage | undefined,
			previousQuery: Query<ProjectNotePage, Error, ProjectNotePage, ProjectNotesKey> | undefined,
		) => previousQuery?.queryKey[2] === projectId ? previousData : undefined,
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

// The note is sent whole because PUT replaces it; is_private is ignored for anyone but its creator.
export function recolorProjectNoteMutationOptions() {
	return contextMutationOptions({
		mutationFn: async ({projectId, note, color}: {projectId: number, note: ProjectNote, color: string}) =>
			(await projectNotesUpdate({
				path: {
					project: projectId,
					note: note.id ?? 0,
				},
				body: {
					title: note.title ?? '',
					content: note.content ?? '',
					is_private: note.is_private ?? false,
					color,
				},
			})).data,
		// Shown on the click, not after the round trip; no toast, a colour is no news.
		optimistic: {
			queryKeys: ({projectId}) => [projectNoteKeys.project(projectId)],
			update: ({projectId, note, color}, client) => {
				client.setQueriesData<ProjectNotePage>({queryKey: projectNoteKeys.project(projectId)}, page => page && ({
					...page,
					items: page.items.map(item => item.id === note.id ? {...item, color} : item),
				}))
			},
		},
		onSettled: ({projectId}, client) => client.invalidateQueries({queryKey: projectNoteKeys.project(projectId)}),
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
export function useRecolorProjectNoteMutation() { return useMutation(recolorProjectNoteMutationOptions()) }
export function useDeleteProjectNoteMutation() { return useMutation(deleteProjectNoteMutationOptions()) }

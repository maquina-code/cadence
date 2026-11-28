import {
	queryOptions,
	useMutation,
	type Query,
} from '@tanstack/vue-query'
import {
	projectAttachmentsDelete,
	projectAttachmentsDownload,
	projectAttachmentsList,
	projectAttachmentsUpload,
} from '@/client/generated'
import type {ProjectAttachment} from '@/client/generated'
import {i18n} from '@/i18n'
import {expectBlob} from './blobResponse'
import {contextMutationOptions} from './contextMutation'
import {
	removeFromPages,
	toPaginated,
	type Paginated,
} from './pagination'

export type ProjectFilePage = Paginated<ProjectAttachment>

export const projectFileKeys = {
	project: (projectId: number) => ['projectFiles', 'list', projectId] as const,
	list: (projectId: number, page: number) => [...projectFileKeys.project(projectId), page] as const,
}

type ProjectFilesKey = ReturnType<typeof projectFileKeys.list>

export function projectFilesQuery(projectId: number, page: number) {
	return queryOptions<ProjectFilePage, Error, ProjectFilePage, ProjectFilesKey>({
		queryKey: projectFileKeys.list(projectId, page),
		queryFn: async ({signal}): Promise<ProjectFilePage> => {
			const {data} = await projectAttachmentsList({
				path: {project: projectId},
				query: {page},
				signal,
			})
			return toPaginated(data, page)
		},
		// Not keepPreviousData: it would show the previous project's files.
		placeholderData: (
			previousData: ProjectFilePage | undefined,
			previousQuery: Query<ProjectFilePage, Error, ProjectFilePage, ProjectFilesKey> | undefined,
		) => previousQuery?.queryKey[2] === projectId ? previousData : undefined,
	})
}

export async function projectFileBlob(projectId: number, id: number) {
	const {data} = await projectAttachmentsDownload({
		path: {project: projectId, attachment: id},
		parseAs: 'blob',
	})
	return expectBlob(data, 'Project file')
}

export function uploadProjectFilesMutationOptions() {
	return contextMutationOptions({
		mutationFn: async ({projectId, files, isPrivate}: {projectId: number, files: File[], isPrivate: boolean}) =>
			(await projectAttachmentsUpload({
				path: {project: projectId},
				body: {files, is_private: isPrivate},
			})).data,
		onSettled: ({projectId}, client) => client.invalidateQueries({queryKey: projectFileKeys.project(projectId)}),
	})
}

export function deleteProjectFileMutationOptions() {
	return contextMutationOptions({
		mutationFn: async ({projectId, id}: {projectId: number, id: number}) =>
			(await projectAttachmentsDelete({path: {project: projectId, attachment: id}})).data,
		onSuccess: (_data, {projectId, id}, client) => removeFromPages<ProjectAttachment>(client, projectFileKeys.project(projectId), file => file.id === id),
		onSettled: ({projectId}, client) => client.invalidateQueries({queryKey: projectFileKeys.project(projectId)}),
		successMessage: () => i18n.global.t('project.files.deleteSuccess'),
	})
}

export function useUploadProjectFilesMutation() { return useMutation(uploadProjectFilesMutationOptions()) }
export function useDeleteProjectFileMutation() { return useMutation(deleteProjectFileMutationOptions()) }

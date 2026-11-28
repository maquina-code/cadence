<script lang="ts" setup>
import {computed, ref, watch, watchEffect} from 'vue'
import {useI18n} from 'vue-i18n'
import {useTitle} from '@vueuse/core'
import {useQuery} from '@tanstack/vue-query'

import CreateEdit from '@/components/misc/CreateEdit.vue'
import User from '@/components/misc/User.vue'
import PaginationEmit from '@/components/misc/PaginationEmit.vue'
import VisibilitySelect from '@/components/project/partials/VisibilitySelect.vue'
import VisibilityBadge from '@/components/project/partials/VisibilityBadge.vue'
import type {ProjectAttachment} from '@/client/generated'
import {projectQuery} from '@/client/queries/projects'
import {
	projectFileBlob,
	projectFilesQuery,
	useDeleteProjectFileMutation,
	useUploadProjectFilesMutation,
} from '@/client/queries/projectFiles'
import {useClampedPage} from '@/composables/useClampedPage'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import {PERMISSIONS} from '@/constants/permissions'
import {downloadBlob} from '@/helpers/downloadBlob'
import {getHumanSize} from '@/helpers/getHumanSize'
import {formatDateShort} from '@/helpers/time/formatDate'
import {error, success} from '@/message'
import {useAuthStore} from '@/stores/auth'
import {useBaseStore} from '@/stores/base'

const props = defineProps<{projectId: number}>()

defineOptions({name: 'ProjectFiles'})

const {t} = useI18n({useScope: 'global'})
useTitle(() => t('project.files.title'))

const authStore = useAuthStore()
const baseStore = useBaseStore()

const {data: project} = useQuery(computed(() => ({...projectQuery(props.projectId), enabled: props.projectId > 0})))
watchEffect(() => {
	if (project.value?.id === props.projectId) baseStore.setCurrentProject(project.value)
})
const canWrite = computed(() => (project.value?.max_permission ?? PERMISSIONS.READ) >= PERMISSIONS.READ_WRITE && !project.value?.is_archived)

const currentPage = ref(1)
const {data, isPending, isPlaceholderData, isFetching} = useQuery(computed(() => projectFilesQuery(props.projectId, currentPage.value)))
useClampedPage(currentPage, {data, isPlaceholderData})
const files = computed(() => data.value?.items ?? [])
const totalPages = computed(() => data.value?.total_pages ?? 0)
const showLoader = useDelayedLoading(computed(() => isPending.value || isPlaceholderData.value))

const uploadMutation = useUploadProjectFilesMutation()
const deleteMutation = useDeleteProjectFileMutation()
const loading = computed(() => isFetching.value || uploadMutation.isPending.value || deleteMutation.isPending.value)

const isPrivate = ref(true)
// Default to sharing once we know the user is allowed to.
watch(canWrite, value => {
	isPrivate.value = !value
}, {immediate: true})

const fileInput = ref<HTMLInputElement | null>(null)

async function upload(event: Event) {
	const input = event.target as HTMLInputElement
	const selected = Array.from(input.files ?? [])
	input.value = ''
	if (selected.length === 0) return

	let result
	try {
		result = await uploadMutation.mutateAsync({projectId: props.projectId, files: selected, isPrivate: isPrivate.value})
	} catch {
		return
	}
	for (const failure of result.errors ?? []) {
		error({message: failure.message})
	}
	if ((result.success ?? []).length > 0) {
		success({message: t('project.files.uploadSuccess')})
	}
}

function canDelete(file: ProjectAttachment) {
	if (file.is_private) return file.created_by?.id === authStore.info?.id
	return canWrite.value
}

async function download(file: ProjectAttachment) {
	if (!file.id) return
	try {
		const blob = await projectFileBlob(props.projectId, file.id)
		downloadBlob(URL.createObjectURL(blob), file.file?.name ?? 'download')
	} catch (e) {
		error(e)
	}
}

const fileToDelete = ref<ProjectAttachment | null>(null)
function doDelete() {
	if (fileToDelete.value?.id) {
		deleteMutation.mutate({projectId: props.projectId, id: fileToDelete.value.id})
	}
	fileToDelete.value = null
}
</script>

<template>
	<CreateEdit
		:title="$t('project.files.title')"
		:has-primary-action="false"
		:wide="true"
	>
		<div
			class="loader-container"
			:class="{'is-loading': showLoader}"
		>
			<div class="project-files-upload">
				<VisibilitySelect
					v-model="isPrivate"
					:can-share="canWrite"
				/>
				<input
					ref="fileInput"
					type="file"
					multiple
					class="is-hidden"
					data-cy="project-files-input"
					@change="upload"
				>
				<XButton
					icon="cloud-upload-alt"
					:loading="uploadMutation.isPending.value"
					@click="fileInput?.click()"
				>
					{{ $t('project.files.upload') }}
				</XButton>
			</div>

			<p
				v-if="!isPending && files.length === 0"
				class="has-text-centered has-text-grey is-italic p-4"
			>
				{{ $t('project.files.none') }}
			</p>

			<table
				v-if="files.length > 0"
				class="table has-actions is-striped is-hoverable is-fullwidth"
			>
				<thead>
					<tr>
						<th>{{ $t('project.files.name') }}</th>
						<th>{{ $t('project.visibility.label') }}</th>
						<th>{{ $t('project.files.size') }}</th>
						<th>{{ $t('project.files.uploadedBy') }}</th>
						<th>{{ $t('misc.created') }}</th>
						<th />
					</tr>
				</thead>
				<tbody>
					<tr
						v-for="f in files"
						:key="f.id"
					>
						<td class="project-file-name">
							{{ f.file?.name }}
						</td>
						<td>
							<VisibilityBadge :is-private="f.is_private ?? false" />
						</td>
						<td>{{ getHumanSize(f.file?.size ?? 0) }}</td>
						<td>
							<User
								:avatar-size="25"
								:user="f.created_by ?? {}"
							/>
						</td>
						<td>{{ formatDateShort(f.created) }}</td>
						<td class="actions">
							<XButton
								variant="secondary"
								icon="download"
								:aria-label="$t('misc.download')"
								@click="download(f)"
							/>
							<XButton
								v-if="canDelete(f)"
								danger
								icon="trash-alt"
								class="mis-2"
								:loading="loading && fileToDelete?.id === f.id"
								:aria-label="$t('project.files.delete')"
								@click="fileToDelete = f"
							/>
						</td>
					</tr>
				</tbody>
			</table>
			<PaginationEmit
				:total-pages="totalPages"
				:current-page="currentPage"
				@pageChanged="currentPage = $event"
			/>

			<Modal
				:enabled="fileToDelete !== null"
				@close="fileToDelete = null"
				@submit="doDelete()"
			>
				<template #header>
					<span>{{ $t('project.files.delete') }}</span>
				</template>
				<template #text>
					<p>{{ $t('project.files.deleteText') }}</p>
				</template>
			</Modal>
		</div>
	</CreateEdit>
</template>

<style lang="scss" scoped>
.project-files-upload {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-end;
	gap: 1rem;
	margin-block-end: 1rem;

	.field {
		margin-block-end: 0;
	}
}

.project-file-name {
	overflow-wrap: anywhere;
}
</style>

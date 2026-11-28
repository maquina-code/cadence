<script lang="ts" setup>
import {computed, ref, shallowRef, watch} from 'vue'
import {useI18n} from 'vue-i18n'
import {useDropZone} from '@vueuse/core'
import {useQuery} from '@tanstack/vue-query'

import BaseButton from '@/components/base/BaseButton.vue'
import Nothing from '@/components/misc/Nothing.vue'
import PaginationEmit from '@/components/misc/PaginationEmit.vue'
import User from '@/components/misc/User.vue'
import ProjectInTrashNotice from '@/components/project/ProjectInTrashNotice.vue'
import ProjectWrapper from '@/components/project/ProjectWrapper.vue'
import VisibilityBadge from '@/components/project/partials/VisibilityBadge.vue'
import VisibilitySelect from '@/components/project/partials/VisibilitySelect.vue'
import type {ProjectAttachment} from '@/client/generated'
import {
	projectFileBlob,
	projectFilesQuery,
	useDeleteProjectFileMutation,
	useUploadProjectFilesMutation,
} from '@/client/queries/projectFiles'
import {isRequestContextAbort} from '@/client/requestContext'
import {useClampedPage} from '@/composables/useClampedPage'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import {captureFocus} from '@/composables/useFocusAfterRemoval'
import {useProjectSection} from '@/composables/useProjectSection'
import {PROJECT_SECTIONS} from '@/constants/projectSections'
import {
	canPreviewAudio,
	canPreviewImage,
	canPreviewPdf,
	canPreviewVideo,
} from '@/helpers/attachmentPreview'
import {downloadBlob} from '@/helpers/downloadBlob'
import {getHumanSize} from '@/helpers/getHumanSize'
import {formatDateLong, formatDisplayDate} from '@/helpers/time/formatDate'
import {error, success} from '@/message'
import {useAuthStore} from '@/stores/auth'

const props = defineProps<{projectId: number}>()

defineOptions({name: 'ProjectFiles'})

const {t} = useI18n({useScope: 'global'})
const authStore = useAuthStore()
const {
	isLoadingProject,
	projectInTrash,
	isProjectUnavailable,
	canWrite,
} = useProjectSection(() => props.projectId)

const currentPage = ref(1)
const {
	data,
	isPending,
	isPlaceholderData,
} = useQuery(computed(() => projectFilesQuery(props.projectId, currentPage.value)))
useClampedPage(currentPage, {
	data,
	isPlaceholderData,
})
const files = computed(() => data.value?.items ?? [])
const totalPages = computed(() => data.value?.total_pages ?? 0)
const showLoader = useDelayedLoading(computed(() => isPending.value || isPlaceholderData.value))

watch(() => props.projectId, () => {
	currentPage.value = 1
})

const uploadMutation = useUploadProjectFilesMutation()
const deleteMutation = useDeleteProjectFileMutation()

// A link share can't own private files, so without write access it has nothing to upload.
const canUpload = computed(() => canWrite.value || !authStore.authLinkShare)

const isPrivate = ref(true)
// Default to sharing once we know the user is allowed to.
watch(canWrite, value => {
	isPrivate.value = !value
}, {immediate: true})

async function upload(selected: File[]) {
	if (selected.length === 0 || uploadMutation.isPending.value) return

	let result
	try {
		result = await uploadMutation.mutateAsync({
			projectId: props.projectId,
			files: selected,
			isPrivate: isPrivate.value,
		})
	} catch {
		return
	}
	for (const failure of result.errors ?? []) {
		error(failure)
	}
	if ((result.success ?? []).length > 0) {
		success({message: t('project.files.uploadSuccess')})
	}
}

const fileInput = ref<HTMLInputElement | null>(null)

function uploadPicked(event: Event) {
	const input = event.target as HTMLInputElement
	const picked = Array.from(input.files ?? [])
	// without this, re-picking the same file fires no change event
	input.value = ''
	upload(picked)
}

// The page, not the document: a task opened on top of it has a drop zone of its own.
const wrapper = ref<InstanceType<typeof ProjectWrapper> | null>(null)
const {isOverDropZone} = useDropZone(() => wrapper.value?.$el as HTMLElement | undefined, {
	// Dragged text or links are not an upload.
	checkValidity: items => canUpload.value && Array.from(items).some(item => item.kind === 'file'),
	onDrop: dropped => {
		if (canUpload.value) upload(dropped ?? [])
	},
})

function fileIcon(file: ProjectAttachment) {
	if (canPreviewImage(file)) return 'file-image'
	if (canPreviewPdf(file)) return 'file-pdf'
	if (canPreviewAudio(file)) return 'volume-high'
	if (canPreviewVideo(file)) return 'play'
	return 'file'
}

function canDelete(file: ProjectAttachment) {
	return file.is_private
		? file.created_by?.id === authStore.info?.id
		: canWrite.value
}

async function download(file: ProjectAttachment) {
	if (file.id === undefined) return
	try {
		const blob = await projectFileBlob(props.projectId, file.id)
		downloadBlob(URL.createObjectURL(blob), file.file?.name ?? 'download')
	} catch (e) {
		if (isRequestContextAbort(e)) return
		error(e)
	}
}

const listRef = ref<HTMLElement | null>(null)
const uploadButton = ref<{$el: HTMLElement} | null>(null)

function fileAction(id: number | undefined) {
	return listRef.value?.querySelector<HTMLElement>(`[data-file-id="${id}"] .file-row-action`)
}

// Focus is captured on the click that opens the dialog, not on the dialog's own button.
const deleteDialog = shallowRef<{
	file: ProjectAttachment,
	moveFocus: ReturnType<typeof captureFocus>,
} | null>(null)

function confirmDelete(file: ProjectAttachment) {
	deleteDialog.value = {
		file,
		moveFocus: captureFocus(),
	}
}

async function doDelete() {
	const dialog = deleteDialog.value
	deleteDialog.value = null
	const id = dialog?.file.id
	if (!dialog || id === undefined) return

	// Read before the request: the file is gone from the list once it returns.
	const ids = files.value.map(file => file.id)
	const index = ids.indexOf(id)
	const neighbours = [
		...ids.slice(index + 1),
		...ids.slice(0, index).reverse(),
	]
	try {
		await deleteMutation.mutateAsync({
			projectId: props.projectId,
			id,
		})
	} catch {
		return
	}
	// The deleted row took the focus with it: on to the next file, else the one before.
	await dialog.moveFocus(
		...neighbours.map(neighbour => () => fileAction(neighbour)),
		() => uploadButton.value?.$el,
	)
}

function isBeingDeleted(file: ProjectAttachment) {
	return deleteMutation.isPending.value && deleteMutation.variables.value?.id === file.id
}
</script>

<template>
	<div
		v-if="projectInTrash"
		class="content is-max-width-desktop"
	>
		<ProjectInTrashNotice :in-trash="projectInTrash" />
	</div>
	<ProjectWrapper
		v-else-if="!isProjectUnavailable"
		ref="wrapper"
		class="project-files"
		:is-loading-project="isLoadingProject"
		:project-id="projectId"
		:section="PROJECT_SECTIONS.FILES"
	>
		<div class="is-max-width-desktop">
			<h2 class="is-sr-only">
				{{ $t('project.files.title') }}
			</h2>

			<Card
				class="files-card"
				:class="{'is-drop-target': isOverDropZone}"
				:padding="false"
				:has-content="false"
			>
				<div
					v-if="canUpload"
					class="files-upload d-print-none"
				>
					<!-- Before the button: it decides who sees what is about to be uploaded. -->
					<VisibilitySelect
						v-model="isPrivate"
						class="files-upload-visibility"
						:can-share="canWrite"
					/>
					<div class="files-upload-action">
						<input
							ref="fileInput"
							v-cy="'project-files-input'"
							type="file"
							multiple
							class="is-hidden"
							@change="uploadPicked"
						>
						<XButton
							ref="uploadButton"
							icon="cloud-upload-alt"
							:loading="uploadMutation.isPending.value"
							@click="fileInput?.click()"
						>
							{{ $t('project.files.upload') }}
						</XButton>
						<p class="files-upload-hint">
							{{ $t('project.files.dropHint') }}
						</p>
					</div>
				</div>

				<div
					class="files-body loader-container"
					:class="{'is-loading': showLoader}"
				>
					<Nothing v-if="!isPending && files.length === 0">
						{{ $t('project.files.none') }}
					</Nothing>

					<ul
						v-if="files.length > 0"
						ref="listRef"
						class="files-list"
					>
						<li
							v-for="file in files"
							:key="file.id"
							class="file-row"
							:class="{'is-being-deleted': isBeingDeleted(file)}"
							:data-file-id="file.id"
						>
							<span class="file-row-icon">
								<Icon :icon="fileIcon(file)" />
							</span>
							<div class="file-row-main">
								<BaseButton
									v-tooltip="$t('misc.download')"
									class="file-row-name"
									@click="download(file)"
								>
									{{ file.file?.name }}
								</BaseButton>
								<div class="file-row-meta">
									<span>{{ getHumanSize(file.file?.size ?? 0) }}</span>
									<User
										:user="file.created_by ?? {}"
										:avatar-size="18"
										class="file-row-user"
									/>
									<time
										v-tooltip="formatDateLong(file.created)"
										:datetime="file.created"
									>
										{{ formatDisplayDate(file.created) }}
									</time>
								</div>
							</div>
							<VisibilityBadge
								class="file-row-visibility"
								:is-private="file.is_private ?? false"
							/>
							<div class="file-row-actions">
								<BaseButton
									v-tooltip="$t('misc.download')"
									:aria-label="$t('misc.download')"
									class="file-row-action"
									@click="download(file)"
								>
									<Icon icon="download" />
								</BaseButton>
								<BaseButton
									v-if="canDelete(file)"
									v-tooltip="$t('project.files.delete')"
									:aria-label="$t('project.files.delete')"
									class="file-row-action is-danger"
									@click="confirmDelete(file)"
								>
									<Icon icon="trash-alt" />
								</BaseButton>
							</div>
						</li>
					</ul>

					<PaginationEmit
						:total-pages="totalPages"
						:current-page="currentPage"
						@pageChanged="currentPage = $event"
					/>
				</div>

				<div
					v-if="isOverDropZone"
					class="files-drop-overlay"
				>
					<Icon icon="cloud-upload-alt" />
					{{ $t('task.attachment.drop') }}
				</div>
			</Card>
		</div>

		<Modal
			:enabled="deleteDialog !== null"
			@close="deleteDialog = null"
			@submit="doDelete()"
		>
			<template #header>
				<span>{{ $t('project.files.delete') }}</span>
			</template>
			<template #text>
				<p>{{ $t('project.files.deleteText') }}</p>
			</template>
		</Modal>
	</ProjectWrapper>
</template>

<style lang="scss" scoped>
.files-card {
	overflow: hidden;

	&.is-drop-target {
		border-color: var(--primary);
	}
}

.files-upload {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-start;
	justify-content: space-between;
	gap: 1rem 2rem;
	padding: 1rem 1.5rem;
	border-block-end: 1px solid var(--card-border-color);

	@media screen and (max-width: $tablet) {
		padding-inline: 1rem;
	}
}

.files-upload-visibility {
	flex: 1 1 20rem;
	min-inline-size: 0;
	margin-block-end: 0;
}

// Both halves are a control with a line of help under it, so they line up row by row.
.files-upload-action {
	display: flex;
	flex-direction: column;
	align-items: flex-end;
	gap: .25rem;
	margin-inline-start: auto;

	@media screen and (max-width: $tablet) {
		align-items: flex-start;
		margin-inline-start: 0;
	}
}

.files-upload-hint {
	font-size: .75rem;
	color: var(--text-muted);

	// Nothing to drag from on a phone.
	@media screen and (max-width: $tablet) {
		display: none;
	}
}

.files-body.is-loading {
	min-block-size: 6rem;
}

.files-list {
	list-style: none;
	margin: 0;
	padding: 0;
}

.file-row {
	display: flex;
	align-items: center;
	gap: .75rem 1rem;
	padding: .75rem 1.5rem;
	transition: background-color $transition, opacity $transition;

	& + & {
		border-block-start: 1px solid var(--grey-100);
	}

	&:hover {
		background: hsla(var(--grey-100-hsl), .6);
	}

	&.is-being-deleted {
		opacity: .5;
	}

	// The name keeps the first line to itself; who sees it and the actions go below.
	@media screen and (max-width: $tablet) {
		--file-row-indent: calc(2.5rem + 1rem);

		flex-wrap: wrap;
		padding-inline: 1rem;

		.file-row-main {
			flex-basis: calc(100% - var(--file-row-indent));
		}

		.file-row-visibility {
			margin-inline-start: var(--file-row-indent);
		}
	}
}

.file-row-icon {
	flex: none;
	display: flex;
	align-items: center;
	justify-content: center;
	inline-size: 2.5rem;
	block-size: 2.5rem;
	border-radius: $radius;
	background: var(--grey-100);
	font-size: 1.125rem;
	color: var(--grey-500);
}

.file-row-main {
	flex: 1 1 0;
	min-inline-size: 0;
}

.file-row-name {
	display: block;
	max-inline-size: 100%;
	font-weight: 600;
	text-align: start;
	color: var(--text-strong);
	overflow-wrap: anywhere;
	user-select: text;

	&:hover {
		color: var(--primary);
		text-decoration: underline;
	}
}

.file-row-meta {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: .25rem .75rem;
	font-size: .8125rem;
	color: var(--text-muted);
}

.file-row-user :deep(.avatar-wrapper) {
	margin-inline-end: .375rem;
}

.file-row-visibility {
	flex: none;
	color: var(--text-muted);
}

.file-row-actions {
	flex: none;
	display: flex;
	gap: .125rem;
	margin-inline-start: auto;
}

.file-row-action {
	display: flex;
	align-items: center;
	justify-content: center;
	inline-size: 2.25rem;
	block-size: 2.25rem;
	border-radius: 50%;
	color: var(--grey-500);
	transition: background-color $transition, color $transition;

	&:hover {
		background: var(--grey-200);
		color: var(--text-strong);
	}

	&.is-danger:hover {
		color: var(--danger-text);
	}

	@media (pointer: coarse) {
		inline-size: 2.75rem;
		block-size: 2.75rem;
	}
}

.files-drop-overlay {
	position: absolute;
	inset: 0;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	gap: .5rem;
	border: 2px dashed var(--primary);
	border-radius: $radius-large;
	background: hsla(var(--grey-100-hsl), .92);
	font-weight: 600;
	color: var(--nav-active-color);
	// The drag events have to keep reaching the page underneath.
	pointer-events: none;

	svg {
		font-size: 2rem;
	}
}
</style>

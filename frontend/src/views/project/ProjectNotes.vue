<script lang="ts" setup>
import {computed, ref, watch, watchEffect} from 'vue'
import {useI18n} from 'vue-i18n'
import {useTitle} from '@vueuse/core'
import {useQuery} from '@tanstack/vue-query'

import CreateEdit from '@/components/misc/CreateEdit.vue'
import PaginationEmit from '@/components/misc/PaginationEmit.vue'
import FormField from '@/components/input/FormField.vue'
import Editor from '@/components/input/AsyncEditor'
import VisibilitySelect from '@/components/project/partials/VisibilitySelect.vue'
import VisibilityBadge from '@/components/project/partials/VisibilityBadge.vue'
import type {ProjectNote} from '@/client/generated'
import {projectQuery} from '@/client/queries/projects'
import {
	projectNotesQuery,
	useCreateProjectNoteMutation,
	useDeleteProjectNoteMutation,
	useUpdateProjectNoteMutation,
} from '@/client/queries/projectNotes'
import {useClampedPage} from '@/composables/useClampedPage'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import {PERMISSIONS} from '@/constants/permissions'
import {getDisplayName} from '@/helpers/user'
import {sanitizeProjectDescription} from '@/helpers/sanitizeProjectDescription'
import {formatDateShort} from '@/helpers/time/formatDate'
import {useAuthStore} from '@/stores/auth'
import {useBaseStore} from '@/stores/base'

const props = defineProps<{projectId: number}>()

defineOptions({name: 'ProjectNotes'})

const {t} = useI18n({useScope: 'global'})
useTitle(() => t('project.notes.title'))

const authStore = useAuthStore()
const baseStore = useBaseStore()
const currentUserId = computed(() => authStore.info?.id ?? null)

const {data: project} = useQuery(computed(() => ({...projectQuery(props.projectId), enabled: props.projectId > 0})))
watchEffect(() => {
	if (project.value?.id === props.projectId) baseStore.setCurrentProject(project.value)
})
const canWrite = computed(() => (project.value?.max_permission ?? PERMISSIONS.READ) >= PERMISSIONS.READ_WRITE && !project.value?.is_archived)

const currentPage = ref(1)
const {data, isPending, isPlaceholderData} = useQuery(computed(() => projectNotesQuery(props.projectId, currentPage.value)))
useClampedPage(currentPage, {data, isPlaceholderData})
const notes = computed(() => data.value?.items ?? [])
const totalPages = computed(() => data.value?.total_pages ?? 0)
const showLoader = useDelayedLoading(computed(() => isPending.value || isPlaceholderData.value))

const createMutation = useCreateProjectNoteMutation()
const updateMutation = useUpdateProjectNoteMutation()
const deleteMutation = useDeleteProjectNoteMutation()
const saving = computed(() => createMutation.isPending.value || updateMutation.isPending.value)

// null: no form open. 0: a new note. Anything else: the id of the note being edited.
const editingId = ref<number | null>(null)
const draftTitle = ref('')
const draftContent = ref('')
const draftIsPrivate = ref(true)
const titleError = ref(false)
const editingNote = computed(() => notes.value.find(n => n.id === editingId.value) ?? null)
const canChangeVisibility = computed(() => editingId.value === 0 || editingNote.value?.created_by?.id === currentUserId.value)

watch(canWrite, value => {
	if (editingId.value === null) draftIsPrivate.value = !value
}, {immediate: true})

function isOwn(note: ProjectNote) {
	return note.created_by?.id === currentUserId.value
}

function canModify(note: ProjectNote) {
	return note.is_private ? isOwn(note) : canWrite.value
}

function startCreate() {
	editingId.value = 0
	draftTitle.value = ''
	draftContent.value = ''
	draftIsPrivate.value = !canWrite.value
	titleError.value = false
}

function startEdit(note: ProjectNote) {
	if (!note.id) return
	editingId.value = note.id
	draftTitle.value = note.title ?? ''
	draftContent.value = note.content ?? ''
	draftIsPrivate.value = note.is_private ?? false
	titleError.value = false
}

function cancel() {
	editingId.value = null
}

async function save() {
	if (draftTitle.value.trim() === '') {
		titleError.value = true
		return
	}
	const body = {
		title: draftTitle.value.trim(),
		content: draftContent.value,
		is_private: draftIsPrivate.value,
	}
	try {
		if (editingId.value === 0) {
			await createMutation.mutateAsync({projectId: props.projectId, body})
		} else if (editingId.value !== null) {
			await updateMutation.mutateAsync({projectId: props.projectId, id: editingId.value, body})
		}
	} catch {
		return
	}
	editingId.value = null
}

const noteToDelete = ref<ProjectNote | null>(null)
function doDelete() {
	if (noteToDelete.value?.id) {
		deleteMutation.mutate({projectId: props.projectId, id: noteToDelete.value.id})
		if (editingId.value === noteToDelete.value.id) editingId.value = null
	}
	noteToDelete.value = null
}
</script>

<!-- eslint-disable vue/no-v-html -->
<template>
	<CreateEdit
		:title="$t('project.notes.title')"
		:has-primary-action="false"
		:wide="true"
	>
		<div
			class="loader-container"
			:class="{'is-loading': showLoader}"
		>
			<XButton
				v-if="editingId === null"
				icon="plus"
				class="mbe-4"
				data-cy="project-notes-create"
				@click="startCreate"
			>
				{{ $t('project.notes.create') }}
			</XButton>

			<form
				v-if="editingId !== null"
				class="project-note-form box"
				@submit.prevent="save"
			>
				<FormField
					v-model="draftTitle"
					:label="$t('project.notes.noteTitle')"
					:placeholder="$t('project.notes.titlePlaceholder')"
					:error="titleError ? $t('project.notes.titleRequired') : null"
					maxlength="250"
					required
					@input="titleError = false"
				/>
				<div class="field">
					<Editor
						:key="editingId"
						v-model="draftContent"
						:placeholder="$t('project.notes.contentPlaceholder')"
						:project-id="projectId"
					/>
				</div>
				<VisibilitySelect
					v-model="draftIsPrivate"
					:can-share="canWrite || (editingNote?.is_private === false)"
					:disabled="!canChangeVisibility"
				/>
				<p
					v-if="!canChangeVisibility"
					class="help mbe-3"
				>
					{{ $t('project.notes.onlyCreatorCanChangeVisibility') }}
				</p>
				<div class="buttons">
					<XButton
						variant="secondary"
						@click="cancel"
					>
						{{ $t('misc.cancel') }}
					</XButton>
					<XButton
						icon="check"
						:loading="saving"
						@click="save"
					>
						{{ $t('misc.save') }}
					</XButton>
				</div>
			</form>

			<p
				v-if="!isPending && notes.length === 0 && editingId === null"
				class="has-text-centered has-text-grey is-italic p-4"
			>
				{{ $t('project.notes.none') }}
			</p>

			<article
				v-for="note in notes"
				v-show="note.id !== editingId"
				:key="note.id"
				class="project-note box"
			>
				<header class="project-note-header">
					<h3 class="title is-5 mbe-0">
						{{ note.title }}
					</h3>
					<VisibilityBadge :is-private="note.is_private ?? false" />
					<div
						v-if="canModify(note)"
						class="project-note-actions"
					>
						<XButton
							variant="secondary"
							icon="pen"
							:aria-label="$t('menu.edit')"
							@click="startEdit(note)"
						/>
						<XButton
							danger
							icon="trash-alt"
							class="mis-2"
							:aria-label="$t('project.notes.delete')"
							@click="noteToDelete = note"
						/>
					</div>
				</header>
				<p class="help mbe-2">
					{{ $t('project.notes.updatedBy', {date: formatDateShort(note.updated), user: getDisplayName(note.created_by ?? {})}) }}
				</p>
				<div
					v-if="note.content"
					class="content"
					data-user-content
					v-html="sanitizeProjectDescription(note.content)"
				/>
			</article>

			<PaginationEmit
				:total-pages="totalPages"
				:current-page="currentPage"
				@pageChanged="currentPage = $event"
			/>

			<Modal
				:enabled="noteToDelete !== null"
				@close="noteToDelete = null"
				@submit="doDelete()"
			>
				<template #header>
					<span>{{ $t('project.notes.delete') }}</span>
				</template>
				<template #text>
					<p>{{ $t('project.notes.deleteText') }}</p>
				</template>
			</Modal>
		</div>
	</CreateEdit>
</template>

<style lang="scss" scoped>
.project-note-header {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: .5rem;
	margin-block-end: .25rem;
}

.project-note-actions {
	margin-inline-start: auto;
	display: flex;
}
</style>

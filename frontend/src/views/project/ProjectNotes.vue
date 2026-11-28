<script lang="ts" setup>
import {computed, ref, shallowRef, watch} from 'vue'
import {useResizeObserver} from '@vueuse/core'
import {useQuery} from '@tanstack/vue-query'

import BaseButton from '@/components/base/BaseButton.vue'
import PaginationEmit from '@/components/misc/PaginationEmit.vue'
import ProjectInTrashNotice from '@/components/project/ProjectInTrashNotice.vue'
import ProjectWrapper from '@/components/project/ProjectWrapper.vue'
import ProjectNoteCard from '@/components/project/partials/ProjectNoteCard.vue'
import ProjectNoteForm from '@/components/project/partials/ProjectNoteForm.vue'
import type {ProjectNote} from '@/client/generated'
import {
	projectNotesQuery,
	useDeleteProjectNoteMutation,
	useRecolorProjectNoteMutation,
} from '@/client/queries/projectNotes'
import {useClampedPage} from '@/composables/useClampedPage'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import {captureFocus} from '@/composables/useFocusAfterRemoval'
import {useProjectSection} from '@/composables/useProjectSection'
import {PROJECT_SECTIONS} from '@/constants/projectSections'
import {buildNoteWall, noteColumnCount, type NoteColor} from '@/helpers/projectNoteWall'
import {useAuthStore} from '@/stores/auth'

const props = defineProps<{projectId: number}>()

defineOptions({name: 'ProjectNotes'})

// Keep in step with the wall's gap below.
const NOTE_GAP = 16
const NOTE_MIN_WIDTH = 240
const NOTE_MAX_COLUMNS = 6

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
} = useQuery(computed(() => projectNotesQuery(props.projectId, currentPage.value)))
useClampedPage(currentPage, {
	data,
	isPlaceholderData,
})
const notes = computed(() => data.value?.items ?? [])
const totalPages = computed(() => data.value?.total_pages ?? 0)
const showLoader = useDelayedLoading(computed(() => isPending.value || isPlaceholderData.value))

// A link share can't own private notes, so without write access it has nothing to create.
const canCreate = computed(() => canWrite.value || !authStore.authLinkShare)

function canModify(note: ProjectNote) {
	return note.is_private
		? note.created_by?.id === authStore.info?.id
		: canWrite.value
}

const composing = ref(false)
const composerTrigger = ref<InstanceType<typeof BaseButton> | null>(null)

function closeComposer() {
	const restoreFocus = captureFocus()
	composing.value = false
	restoreFocus(() => composerTrigger.value?.$el)
}

// Several notes can be open at once, each keeping its own draft.
const editingIds = ref<number[]>([])
const wallRef = ref<HTMLElement | null>(null)
const wallWidth = ref(0)
// Measured as soon as the wall exists, or it would start out as a single column.
watch(wallRef, wallElement => {
	if (wallElement) wallWidth.value = wallElement.clientWidth
}, {flush: 'post'})
useResizeObserver(wallRef, ([entry]) => {
	// Re-rendering the columns within the observer callback throws "ResizeObserver loop completed"
	requestAnimationFrame(() => wallWidth.value = entry.contentRect.width)
})
const wall = computed(() => buildNoteWall(
	notes.value,
	editingIds.value,
	noteColumnCount(wallWidth.value, NOTE_MIN_WIDTH, NOTE_GAP, NOTE_MAX_COLUMNS),
))

function startEditing(note: ProjectNote) {
	if (note.id === undefined || editingIds.value.includes(note.id)) return
	editingIds.value = [...editingIds.value, note.id]
}

function noteAction(id: number | undefined) {
	return wallRef.value?.querySelector<HTMLElement>(`[data-note-id="${id}"] .note-card-action`)
}

function stopEditing(note: ProjectNote) {
	const restoreFocus = captureFocus()
	editingIds.value = editingIds.value.filter(id => id !== note.id)
	restoreFocus(() => noteAction(note.id))
}

// Another page or project has other notes; an id left open would reopen on the way back.
watch([() => props.projectId, currentPage], () => {
	editingIds.value = []
})
watch(() => props.projectId, () => {
	currentPage.value = 1
	composing.value = false
})

const recolorMutation = useRecolorProjectNoteMutation()

function recolor(note: ProjectNote, color: NoteColor) {
	recolorMutation.mutate({
		projectId: props.projectId,
		note,
		color,
	})
}

const deleteMutation = useDeleteProjectNoteMutation()
// Focus is captured on the click that opens the dialog, not on the dialog's own button.
const deleteDialog = shallowRef<{
	note: ProjectNote,
	moveFocus: ReturnType<typeof captureFocus>,
} | null>(null)

function confirmDelete(note: ProjectNote) {
	deleteDialog.value = {
		note,
		moveFocus: captureFocus(),
	}
}

async function doDelete() {
	const dialog = deleteDialog.value
	deleteDialog.value = null
	const id = dialog?.note.id
	if (!dialog || id === undefined) return

	// Read before the request: the note is gone from the list once it returns.
	const ids = notes.value.map(note => note.id)
	const index = ids.indexOf(id)
	const neighbours = [
		...ids.slice(index + 1),
		...ids.slice(0, index).reverse(),
	]
	editingIds.value = editingIds.value.filter(editing => editing !== id)
	try {
		await deleteMutation.mutateAsync({
			projectId: props.projectId,
			id,
		})
	} catch {
		return
	}
	// The deleted note took the focus with it: on to the next note, else the one before.
	await dialog.moveFocus(
		...neighbours.map(neighbour => () => noteAction(neighbour)),
		() => composerTrigger.value?.$el,
	)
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
		class="project-notes"
		:is-loading-project="isLoadingProject"
		:project-id="projectId"
		:section="PROJECT_SECTIONS.NOTES"
	>
		<h2 class="is-sr-only">
			{{ $t('project.notes.title') }}
		</h2>

		<div
			v-if="canCreate"
			class="note-composer d-print-none"
		>
			<ProjectNoteForm
				v-if="composing"
				:project-id="projectId"
				:can-write="canWrite"
				@close="closeComposer"
			/>
			<BaseButton
				v-else
				ref="composerTrigger"
				v-cy="'project-notes-create'"
				class="note-composer-trigger"
				@click="composing = true"
			>
				{{ $t('project.notes.takeNote') }}
				<Icon icon="plus" />
			</BaseButton>
		</div>

		<div
			ref="wallRef"
			class="note-wall loader-container"
			:class="{'is-loading': showLoader}"
		>
			<div
				v-if="!isPending && notes.length === 0"
				class="note-wall-empty"
			>
				<Icon
					icon="note-sticky"
					class="note-wall-empty-icon"
				/>
				<p>{{ $t('project.notes.none') }}</p>
				<XButton
					v-if="canCreate && !composing"
					variant="secondary"
					icon="plus"
					@click="composing = true"
				>
					{{ $t('project.notes.create') }}
				</XButton>
			</div>

			<template
				v-for="block in wall"
				:key="block.key"
			>
				<ProjectNoteForm
					v-if="block.type === 'editor'"
					:project-id="projectId"
					:note="block.note"
					:can-write="canWrite"
					@close="stopEditing(block.note)"
				/>
				<div
					v-else
					class="note-columns"
				>
					<div
						v-for="(column, index) in block.columns"
						:key="index"
						class="note-column"
					>
						<ProjectNoteCard
							v-for="note in column"
							:key="note.id"
							:data-note-id="note.id"
							:note="note"
							:can-modify="canModify(note)"
							@edit="startEditing(note)"
							@delete="confirmDelete(note)"
							@color="recolor(note, $event)"
						/>
					</div>
				</div>
			</template>
		</div>

		<PaginationEmit
			:total-pages="totalPages"
			:current-page="currentPage"
			@pageChanged="currentPage = $event"
		/>

		<Modal
			:enabled="deleteDialog !== null"
			@close="deleteDialog = null"
			@submit="doDelete()"
		>
			<template #header>
				<span>{{ $t('project.notes.delete') }}</span>
			</template>
			<template #text>
				<p>{{ $t('project.notes.deleteText') }}</p>
			</template>
		</Modal>
	</ProjectWrapper>
</template>

<style lang="scss" scoped>
.note-composer {
	max-inline-size: 42rem;
	margin: 0 auto 1.5rem;
}

.note-composer-trigger {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 1rem;
	inline-size: 100%;
	min-block-size: 3rem;
	padding: .75rem 1rem;
	border: 1px solid var(--card-border-color);
	border-radius: $radius-large;
	background: var(--white);
	box-shadow: var(--shadow-sm);
	font-weight: 600;
	text-align: start;
	color: var(--text-muted);
	transition: box-shadow $transition, color $transition;

	&:hover {
		box-shadow: var(--shadow-md);
		color: var(--text-strong);
	}
}

.note-wall {
	display: flex;
	flex-direction: column;
	gap: 1rem;

	&.is-loading {
		min-block-size: 8rem;
	}
}

// A surface of its own: on a project background bare text would be unreadable.
.note-wall-empty {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: .75rem;
	inline-size: 100%;
	max-inline-size: 42rem;
	margin-inline: auto;
	padding: 2.5rem 1.5rem;
	border: 1px dashed var(--grey-300);
	border-radius: $radius-large;
	background: var(--white);
	text-align: center;
	color: var(--text-muted);
}

.note-wall-empty-icon {
	font-size: 2rem;
	color: var(--grey-400);
}

.note-columns {
	display: flex;
	align-items: flex-start;
	gap: 1rem;
}

.note-column {
	flex: 1 1 0;
	min-inline-size: 0;
	display: flex;
	flex-direction: column;
	gap: 1rem;
}
</style>

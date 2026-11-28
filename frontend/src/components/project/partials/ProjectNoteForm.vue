<script lang="ts" setup>
import {computed, onMounted, ref, useId} from 'vue'

import Editor from '@/components/input/AsyncEditor'
import NoteColorPicker from '@/components/project/partials/NoteColorPicker.vue'
import VisibilitySelect from '@/components/project/partials/VisibilitySelect.vue'
import type {ProjectNote} from '@/client/generated'
import {
	useCreateProjectNoteMutation,
	useUpdateProjectNoteMutation,
} from '@/client/queries/projectNotes'
import {isEditorContentEmpty} from '@/helpers/editorContentEmpty'
import {isNoteColor, noteColor} from '@/helpers/projectNoteWall'
import {useAuthStore} from '@/stores/auth'

const props = defineProps<{
	projectId: number,
	// Absent while writing a new note.
	note?: ProjectNote,
	canWrite: boolean,
}>()

const emit = defineEmits<{
	close: [],
}>()

const authStore = useAuthStore()
const createMutation = useCreateProjectNoteMutation()
const updateMutation = useUpdateProjectNoteMutation()
const saving = computed(() => createMutation.isPending.value || updateMutation.isPending.value)

// Seeded once, so a refetch of the list keeps what was typed; the parent keys the form on the note id.
const draft = ref(seedDraft())
const titleMissing = ref(false)

function seedDraft() {
	return {
		title: props.note?.title ?? '',
		content: props.note?.content ?? '',
		// A new note is shared whenever the user is allowed to share.
		isPrivate: props.note === undefined
			? !props.canWrite
			: props.note.is_private ?? false,
		// Kept empty until one is picked, so a note without a colour keeps its automatic one.
		color: props.note?.color ?? '',
	}
}

const isOwn = computed(() => props.note === undefined || props.note.created_by?.id === authStore.info?.id)
// A new note stays white until a colour is picked.
const color = computed(() => props.note === undefined && !isNoteColor(draft.value.color)
	? null
	: noteColor({
		id: props.note?.id,
		color: draft.value.color,
	}))

const formRef = ref<HTMLFormElement | null>(null)
const titleRef = ref<HTMLInputElement | null>(null)
const titleErrorId = useId()

// Focusing the title only brings that one line into view; a note opened near the
// bottom of the wall would leave its editor and buttons below the fold.
onMounted(() => formRef.value?.scrollIntoView({block: 'nearest'}))

function isSaveShortcut(event: KeyboardEvent) {
	return event.key === 'Enter' && (event.ctrlKey || event.metaKey)
}

function focusContent(event: KeyboardEvent) {
	// Enter also confirms an IME composition, which must stay in the title.
	if (event.isComposing || isSaveShortcut(event)) return
	event.preventDefault()
	formRef.value?.querySelector<HTMLElement>('.tiptap__editor [contenteditable]')?.focus()
}

// On the form, not through the editor's own save event: that one only fires when
// the content changed, and the title alone may have.
function saveOnShortcut(event: KeyboardEvent) {
	if (!isSaveShortcut(event)) return
	event.preventDefault()
	save()
}

async function save() {
	if (saving.value) return

	const title = draft.value.title.trim()
	if (title === '') {
		titleMissing.value = true
		titleRef.value?.focus()
		return
	}

	const body = {
		title,
		content: isEditorContentEmpty(draft.value.content) ? '' : draft.value.content,
		is_private: draft.value.isPrivate,
		color: draft.value.color,
	}
	try {
		if (props.note?.id) {
			await updateMutation.mutateAsync({
				projectId: props.projectId,
				id: props.note.id,
				body,
			})
		} else {
			await createMutation.mutateAsync({
				projectId: props.projectId,
				body,
			})
		}
	} catch {
		return
	}
	emit('close')
}
</script>

<template>
	<form
		ref="formRef"
		class="note-form"
		:class="color && `is-${color}`"
		:aria-label="note ? $t('menu.edit') : $t('project.notes.create')"
		@submit.prevent="save"
		@keydown="saveOnShortcut"
	>
		<input
			ref="titleRef"
			v-model="draft.title"
			v-focus.always
			class="note-form-title"
			type="text"
			maxlength="250"
			:placeholder="$t('project.notes.noteTitle')"
			:aria-label="$t('project.notes.noteTitle')"
			:aria-invalid="titleMissing || undefined"
			:aria-describedby="titleMissing ? titleErrorId : undefined"
			@input="titleMissing = false"
			@keydown.enter="focusContent"
		>
		<p
			v-if="titleMissing"
			:id="titleErrorId"
			class="help is-danger note-form-error"
			role="alert"
		>
			{{ $t('project.notes.titleRequired') }}
		</p>

		<Editor
			v-model="draft.content"
			class="note-form-editor"
			always-editing
			:placeholder="$t('project.notes.contentPlaceholder')"
			:project-id="projectId"
		/>

		<NoteColorPicker
			:selected="color"
			@pick="draft.color = $event"
		/>

		<div class="note-form-footer">
			<div class="note-form-visibility">
				<VisibilitySelect
					v-model="draft.isPrivate"
					:can-share="canWrite || note?.is_private === false"
					:disabled="!isOwn"
				/>
				<p
					v-if="!isOwn"
					class="help"
				>
					{{ $t('project.notes.onlyCreatorCanChangeVisibility') }}
				</p>
			</div>
			<div class="note-form-actions">
				<XButton
					variant="secondary"
					@click="emit('close')"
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
		</div>
	</form>
</template>

<style lang="scss" scoped>
.note-form {
	--note-surface: var(--white);

	display: flex;
	flex-direction: column;
	gap: .75rem;
	inline-size: 100%;
	max-inline-size: 42rem;
	margin-inline: auto;
	padding: 1rem;
	border: 1px solid var(--card-border-color);
	border-radius: $radius-large;
	background: var(--note-surface);
	box-shadow: var(--shadow-md);
	// Clear of the fixed navbar when scrolled into view.
	scroll-margin-block: calc(#{$navbar-height} + 1rem) 1rem;

	@each $color in (yellow, orange, pink, purple, blue, green) {
		&.is-#{$color} {
			--note-surface: var(--note-#{$color});

			border-color: transparent;
		}
	}
}

.note-form-title {
	inline-size: 100%;
	padding: .25rem 0;
	border: 0;
	border-block-end: 1px solid color-mix(in srgb, var(--grey-900) 15%, transparent);
	border-radius: 0;
	background: transparent;
	font-family: $vikunja-font;
	font-size: 1.125rem;
	font-weight: 700;
	color: var(--text-strong);
	transition: border-color $transition, box-shadow $transition;

	&::placeholder {
		color: var(--grey-600);
		opacity: 1;
	}

	&:focus {
		border-block-end-color: var(--primary);
		box-shadow: 0 1px 0 var(--primary);
	}

	&[aria-invalid='true'] {
		border-block-end-color: var(--danger);
	}
}

.note-form-error {
	margin-block-start: -.5rem;
}

.note-form-editor {
	// Holds the place of the toolbar and the first lines while the editor chunk loads,
	// so the form is measured at its real size when it scrolls into view.
	min-block-size: 10.25rem;

	:deep(.tiptap__editor.tiptap__editor-is-edit-enabled) {
		min-block-size: 7rem;
	}
}

.note-form-footer {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-end;
	justify-content: space-between;
	gap: 1rem;
}

.note-form-visibility {
	flex: 1 1 16rem;
	min-inline-size: 0;

	:deep(.field) {
		margin-block-end: 0;
	}
}

.note-form-actions {
	display: flex;
	gap: .5rem;
	margin-inline-start: auto;
}
</style>

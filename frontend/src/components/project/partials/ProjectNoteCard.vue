<script lang="ts" setup>
import {computed, nextTick, ref, useId, watch} from 'vue'
import {useResizeObserver} from '@vueuse/core'

import BaseButton from '@/components/base/BaseButton.vue'
import User from '@/components/misc/User.vue'
import NoteColorPicker from '@/components/project/partials/NoteColorPicker.vue'
import VisibilityBadge from '@/components/project/partials/VisibilityBadge.vue'
import type {ProjectNote} from '@/client/generated'
import {isEditorContentEmpty} from '@/helpers/editorContentEmpty'
import {noteColor, type NoteColor} from '@/helpers/projectNoteWall'
import {sanitizeProjectDescription} from '@/helpers/sanitizeProjectDescription'
import {formatDateLong, formatDisplayDate} from '@/helpers/time/formatDate'

const props = defineProps<{
	note: ProjectNote,
	canModify: boolean,
}>()

const emit = defineEmits<{
	edit: [],
	delete: [],
	color: [color: NoteColor],
}>()

const color = computed(() => noteColor(props.note))
const pickingColor = ref(false)

function pickColor(picked: NoteColor) {
	pickingColor.value = false
	// Picking the automatic colour stores it too, so it stops depending on the id.
	if (props.note.color !== picked) emit('color', picked)
}
const html = computed(() => {
	const content = props.note.content ?? ''
	return isEditorContentEmpty(content) ? '' : sanitizeProjectDescription(content)
})

const bodyRef = ref<HTMLElement | null>(null)
const expanded = ref(false)
const overflows = ref(false)

function measure() {
	const body = bodyRef.value
	// An expanded body has nothing left to overflow, so it can't answer the question.
	if (!body || expanded.value) return
	overflows.value = body.scrollHeight > body.clientHeight + 1
}

// A frame later: showing the toggle resizes the wall, and resizing an observed
// ancestor from within the callback throws "ResizeObserver loop completed".
useResizeObserver(bodyRef, () => requestAnimationFrame(measure))
watch(html, () => nextTick(measure))

const titleId = useId()
</script>

<template>
	<article
		class="note-card"
		:class="`is-${color}`"
		:aria-labelledby="titleId"
	>
		<h3
			:id="titleId"
			class="note-card-title"
		>
			{{ note.title }}
		</h3>
		<!-- eslint-disable vue/no-v-html -->
		<div
			v-if="html !== ''"
			ref="bodyRef"
			class="note-card-body content"
			:class="{
				'is-collapsed': !expanded,
				'is-overflowing': overflows && !expanded,
			}"
			data-user-content
			v-html="html"
		/>
		<!-- eslint-enable vue/no-v-html -->
		<BaseButton
			v-if="overflows"
			class="note-card-toggle"
			:aria-expanded="expanded"
			@click="expanded = !expanded"
		>
			{{ expanded ? $t('project.notes.showLess') : $t('project.notes.showMore') }}
		</BaseButton>

		<footer class="note-card-footer">
			<div class="note-card-meta">
				<User
					:user="note.created_by ?? {}"
					:avatar-size="20"
					class="note-card-author"
				/>
				<time
					v-tooltip="formatDateLong(note.updated)"
					:datetime="note.updated"
					class="note-card-date"
				>
					{{ formatDisplayDate(note.updated) }}
				</time>
			</div>
			<div class="note-card-bar">
				<VisibilityBadge :is-private="note.is_private ?? false" />
				<div
					v-if="canModify"
					class="note-card-actions"
					:class="{'is-open': pickingColor}"
				>
					<BaseButton
						v-tooltip="$t('project.notes.color')"
						:aria-label="$t('project.notes.color')"
						:aria-expanded="pickingColor"
						class="note-card-action"
						@click="pickingColor = !pickingColor"
					>
						<Icon icon="fill-drip" />
					</BaseButton>
					<BaseButton
						v-tooltip="$t('menu.edit')"
						:aria-label="$t('menu.edit')"
						class="note-card-action"
						@click="$emit('edit')"
					>
						<Icon icon="pen" />
					</BaseButton>
					<BaseButton
						v-tooltip="$t('project.notes.delete')"
						:aria-label="$t('project.notes.delete')"
						class="note-card-action"
						@click="$emit('delete')"
					>
						<Icon icon="trash-alt" />
					</BaseButton>
				</div>
			</div>
			<NoteColorPicker
				v-if="pickingColor"
				class="note-card-colors"
				:selected="color"
				@pick="pickColor"
			/>
		</footer>
	</article>
</template>

<style lang="scss" scoped>
.note-card {
	--note-surface: var(--note-yellow);
	// --grey-900 is the far end of the scale in both themes, so this tints any note colour.
	--note-shade: color-mix(in srgb, var(--grey-900) 8%, transparent);

	display: flex;
	flex-direction: column;
	gap: .5rem;
	padding: 1rem 1rem .5rem;
	border-radius: $radius;
	background: var(--note-surface);
	box-shadow: var(--shadow-sm);
	color: var(--text);
	// Long words and pasted urls must not push the card wider than its column.
	overflow-wrap: anywhere;
	transition: box-shadow $transition, transform $transition;

	&:hover,
	&:focus-within {
		box-shadow: var(--shadow-md);
	}

	@media (prefers-reduced-motion: no-preference) {
		&:hover {
			transform: translateY(-1px);
		}
	}

	@each $color in (yellow, orange, pink, purple, blue, green) {
		&.is-#{$color} {
			--note-surface: var(--note-#{$color});
		}
	}

	@media print {
		box-shadow: none;
		border: 1px solid var(--grey-300);
		break-inside: avoid;
	}
}

.note-card-title {
	font-size: 1.0625rem;
	line-height: 1.3;
	color: var(--text-strong);
}

.note-card-body {
	font-size: .9375rem;
	// .content would otherwise leave a gap under its last block
	margin-block-end: 0;

	&.is-collapsed {
		max-block-size: 16rem;
		overflow: hidden;
	}

	&.is-overflowing {
		mask-image: linear-gradient(to bottom, #000000 calc(100% - 3rem), transparent);
	}

	// The card's own gap already separates the body from the title and the footer.
	:deep(> :first-child) {
		margin-block-start: 0;
	}

	:deep(> :last-child) {
		margin-block-end: 0;
	}

	:deep(a) {
		color: var(--nav-active-color);
		text-decoration: underline;
	}

	:deep(blockquote),
	:deep(pre),
	:deep(code) {
		background: var(--note-shade);
	}

	:deep(blockquote) {
		border-inline-start-color: hsla(var(--grey-500-hsl), .5);
	}

	:deep(img) {
		border-radius: $radius-small;
	}

	// The sanitiser drops the checkbox inputs, so the boxes are drawn from data-checked.
	:deep(ul[data-type='taskList']) {
		list-style: none;
		margin-inline-start: 0;
		padding: 0;

		li {
			display: flex;
			gap: .5rem;
			margin-block-start: .25rem;
		}

		li > label {
			position: relative;
			flex: none;
			inline-size: 1rem;
			block-size: 1rem;
			margin: .25rem 0 0;
			border: 1.5px solid var(--grey-600);
			border-radius: 3px;

			> * {
				display: none;
			}
		}

		li[data-checked='true'] > label {
			background: var(--grey-600);

			&::after {
				content: '';
				position: absolute;
				inset-block-start: 1px;
				inset-inline-start: 4px;
				inline-size: 5px;
				block-size: 9px;
				border: solid var(--note-surface);
				border-width: 0 2px 2px 0;
				transform: rotate(45deg);
			}
		}

		li > div {
			flex: 1 1 auto;
			cursor: auto;
		}

		li[data-checked='true'] > div > :not(ul, ol) {
			color: var(--grey-600);
			text-decoration: line-through;
		}
	}
}

.note-card-toggle {
	display: inline-flex;
	align-items: center;
	align-self: flex-start;
	padding-block: .25rem;
	font-size: .8125rem;
	font-weight: 600;
	color: var(--nav-active-color);

	&:hover {
		text-decoration: underline;
	}

	@media (pointer: coarse) {
		min-block-size: 2.75rem;
	}
}

.note-card-footer {
	margin-block-start: auto;
	padding-block-start: .25rem;
	font-size: .75rem;
	color: var(--grey-600);
}

.note-card-meta {
	display: flex;
	align-items: center;
	gap: .5rem;
	min-inline-size: 0;
}

.note-card-author {
	min-inline-size: 0;
	font-weight: 600;

	:deep(.avatar-wrapper) {
		margin-inline-end: .375rem;
	}

	:deep(.username) {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
}

.note-card-date {
	flex: none;

	&::before {
		content: '·';
		margin-inline-end: .5rem;
	}
}

.note-card-bar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: .5rem;
	min-block-size: 2.25rem;
}

.note-card-actions {
	display: flex;
	gap: .125rem;
	// Keeps the icons flush with the card's text edge.
	margin-inline-end: -.5rem;
	transition: opacity $transition;

	// Hover reveals them only where there is a hover; touch and keyboard always get them.
	@media (hover: hover) and (pointer: fine) {
		opacity: 0;

		.note-card:hover &,
		.note-card:focus-within &,
		&.is-open {
			opacity: 1;
		}
	}
}

.note-card-colors {
	padding-block: .25rem .5rem;
}

.note-card-action {
	display: flex;
	align-items: center;
	justify-content: center;
	inline-size: 2.25rem;
	block-size: 2.25rem;
	border-radius: 50%;
	font-size: .875rem;
	color: var(--grey-700);
	transition: background-color $transition;

	&:hover {
		background: var(--note-shade);
	}

	@media (pointer: coarse) {
		inline-size: 2.75rem;
		block-size: 2.75rem;
	}
}
</style>

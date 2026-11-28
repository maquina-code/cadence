<script lang="ts" setup>
import {useI18n} from 'vue-i18n'

import BaseButton from '@/components/base/BaseButton.vue'
import {NOTE_COLORS, type NoteColor} from '@/helpers/projectNoteWall'

defineProps<{
	// The colour shown as picked: a note without one still has the colour it is drawn in.
	selected: NoteColor | null,
}>()

const emit = defineEmits<{
	pick: [color: NoteColor],
}>()

const {t} = useI18n({useScope: 'global'})
</script>

<template>
	<div
		class="note-color-picker"
		role="group"
		:aria-label="t('project.notes.color')"
	>
		<BaseButton
			v-for="color in NOTE_COLORS"
			:key="color"
			v-tooltip="t(`project.notes.colors.${color}`)"
			class="note-color-swatch"
			:class="`is-${color}`"
			:aria-label="t(`project.notes.colors.${color}`)"
			:aria-pressed="color === selected"
			@click="emit('pick', color)"
		>
			<Icon
				v-if="color === selected"
				icon="check"
			/>
		</BaseButton>
	</div>
</template>

<style lang="scss" scoped>
.note-color-picker {
	display: flex;
	flex-wrap: wrap;
	gap: .375rem;
}

.note-color-swatch {
	display: flex;
	align-items: center;
	justify-content: center;
	inline-size: 1.75rem;
	block-size: 1.75rem;
	border-radius: 50%;
	// Visible even on a note of the same colour.
	border: 1px solid color-mix(in srgb, var(--grey-900) 25%, transparent);
	font-size: .75rem;
	color: var(--grey-800);
	transition: transform $transition, box-shadow $transition;

	&:hover {
		transform: scale(1.1);
	}

	&[aria-pressed='true'] {
		box-shadow: 0 0 0 2px var(--grey-700);
	}

	@each $color in (yellow, orange, pink, purple, blue, green) {
		&.is-#{$color} {
			background: var(--note-#{$color});
		}
	}

	@media (pointer: coarse) {
		inline-size: 2.25rem;
		block-size: 2.25rem;
	}

	@media (prefers-reduced-motion: reduce) {
		&:hover {
			transform: none;
		}
	}
}
</style>

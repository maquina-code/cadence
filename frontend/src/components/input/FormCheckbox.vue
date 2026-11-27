<script setup lang="ts">
interface Props {
	modelValue?: boolean
	label?: string
	disabled?: boolean
}

defineProps<Props>()
const emit = defineEmits<{
	'update:modelValue': [value: boolean]
}>()

function handleChange(event: Event) {
	emit('update:modelValue', (event.target as HTMLInputElement).checked)
}
</script>

<template>
	<label class="checkbox">
		<input
			type="checkbox"
			:checked="modelValue"
			:disabled="disabled || undefined"
			@change="handleChange"
		>
		<slot>{{ label }}</slot>
	</label>
</template>

<style lang="scss" scoped>
// Ported from bulma-css-variables/sass/form/checkbox-radio.sass
// (the %checkbox-radio placeholder, scoped to .checkbox since this
// component is the sole consumer of that class).
label.checkbox {
	cursor: pointer;
	line-height: 1.25;
	position: relative;

	display: flex;
	// Top-aligned so the box stays beside the first line of a wrapped label.
	align-items: flex-start;
	gap: .5rem;
	inline-size: fit-content;

	&:hover {
		color: var(--input-hover-color);
	}

	&[disabled],
	input[disabled] {
		color: var(--input-disabled-color);
		cursor: not-allowed;
	}

	// Drawn by hand: the native box ignores the app's dark theme and stays white.
	input {
		appearance: none;
		flex: none;
		inline-size: 1.125rem;
		block-size: 1.125rem;
		margin: .0625rem 0 0;
		border: 1.5px solid var(--grey-500);
		border-radius: .3125rem;
		background: var(--white) center / .75rem no-repeat;
		cursor: pointer;
		transition: background-color $transition, border-color $transition;

		&:hover:not(:disabled) {
			border-color: var(--primary);
		}

		&:checked {
			border-color: var(--primary);
			background-color: var(--primary);
			background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M3.5 8.4l3 3 6-6.6' fill='none' stroke='%23fff' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
		}

		&:disabled {
			opacity: .5;
		}
	}

	&:not(:last-child) {
		margin-block-end: .75rem;
	}
}
</style>

<template>
	<div
		class="message-wrapper"
		:role="variant === 'danger' ? 'alert' : undefined"
	>
		<div
			class="message"
			:class="[variant, textAlignClass]"
		>
			<slot />
		</div>
	</div>
</template>

<script lang="ts" setup>
import {computed} from 'vue'

const props = withDefaults(defineProps<{
	variant?: 'info' | 'danger' | 'warning' | 'success',
	textAlign?: TextAlignVariant
}>(), {
	variant: 'info',
	textAlign: 'left',
})

const TEXT_ALIGN_MAP = {
	left: '',
	center: 'has-text-centered',
	right: 'has-text-end',
} as const

export type TextAlignVariant = keyof typeof TEXT_ALIGN_MAP

const textAlignClass = computed(() => TEXT_ALIGN_MAP[props.textAlign])
</script>

<style lang="scss" scoped>
.message-wrapper {
	border-radius: $radius;
	background: var(--white);
	// Modal dialogs set white text for their dark backdrop
	color: var(--text);
}

.message {
	padding: .75rem 1rem;
	border-radius: $radius;
}

.info {
	border: 1px solid hsla(var(--primary-hsl), .45);
	background: hsla(var(--primary-hsl), .06);
}

.danger {
	border: 1px solid hsla(var(--danger-h), var(--danger-s), var(--danger-l), .55);
	background: hsla(var(--danger-h), var(--danger-s), var(--danger-l), .07);
}

.warning {
	border: 1px solid hsla(var(--warning-h), var(--warning-s), var(--warning-l), .6);
	background: hsla(var(--warning-h), var(--warning-s), var(--warning-l), .08);
}

.success {
	border: 1px solid hsla(var(--success-h), var(--success-s), var(--success-l), .55);
	background: hsla(var(--success-h), var(--success-s), var(--success-l), .07);
}
</style>

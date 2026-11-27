<template>
	<div
		v-if="isDone"
		class="is-done"
		:class="{ 'is-done--small': variant === 'small' }"
	>
		{{ $t('task.attributes.done') }}
	</div>
</template>

<script lang="ts" setup>
withDefaults(defineProps<{
	isDone?: boolean
	variant?: 'default' | 'small'
}>(), {
	isDone: false,
	variant: 'default',
})
</script>


<style lang="scss" scoped>
.is-done {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	// bright brand green with fixed dark text passes contrast in both themes
	background: var(--success);
	color: hsl(215, 27.9%, 16.9%);
	padding: .375rem .625rem;
	font-size: .8125rem;
	font-weight: 700;
	line-height: 1;
	border-radius: $radius-small;
	text-align: center;
	white-space: nowrap;
}

.is-done--small {
	padding: .1875rem .5rem;
	font-size: .6875rem;
	border-radius: 9999px;
}
</style>

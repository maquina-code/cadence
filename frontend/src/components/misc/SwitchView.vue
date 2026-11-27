<template>
	<component
		:is="is"
		class="switch-view"
	>
		<slot />
	</component>
</template>

<script setup lang="ts">
import type {Component} from 'vue'

withDefaults(defineProps<{
	is?: string | Component,
}>(), {
	is: 'div',
})
</script>

<style lang="scss" scoped>
.switch-view {
	background: var(--white);
	display: inline-flex;
	gap: .125rem;
	border: 1px solid var(--card-border-color);
	border-radius: $radius;
	font-size: .8125rem;
	box-shadow: var(--shadow-xs);
	padding: .1875rem;
}

::v-slotted(.switch-view-button) {
	padding: .3125rem .75rem;
	display: block;
	white-space: nowrap;
	border-radius: $radius-small;
	font-weight: 600;
	color: var(--text-muted);
	transition: background-color $transition, color $transition;

	&:hover {
		color: var(--text-strong);
		background: var(--grey-100);
	}

	&.is-active {
		color: var(--switch-view-color);
		background: var(--switch-view-active-background);
	}
}
</style>

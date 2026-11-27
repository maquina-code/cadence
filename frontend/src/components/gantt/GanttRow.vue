<template>
	<GanttRowPrimitive
		:id="id"
		@focus="onFocus"
		@select="onSelect"
	>
		<div
			class="w-full flex items-center"
			:class="index % 2 ? 'bg-row-alt' : 'bg-row'"
			role="presentation"
		>
			<slot />
		</div>
	</GanttRowPrimitive>
</template>

<script setup lang="ts">
import GanttRowPrimitive from '@/components/gantt/primitives/GanttRowPrimitive.vue'

const props = defineProps<{ 
	id: string
	index: number 
}>()
const emit = defineEmits<{
  (e: 'focus', id: string): void
  (e: 'select', id: string): void
}>()
const onFocus = () => emit('focus', props.id)
const onSelect = () => emit('select', props.id)
</script>

<style scoped>
/* A hairline instead of zebra stripes: the weekend columns already shade the grid.
   An inset shadow, because a border would add a pixel to the fixed row height. */
.bg-row,
.bg-row-alt {
	box-shadow: inset 0 -1px 0 var(--grey-100);
	transition: background-color 150ms ease;
}

.bg-row:hover,
.bg-row-alt:hover {
	background: hsla(var(--primary-hsl), .05);
}
</style>

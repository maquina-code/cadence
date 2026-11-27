<template>
	<div class="gantt-grid-lines">
		<svg
			class="gantt-vertical-lines"
			:width="totalWidth"
			:height="height"
			xmlns="http://www.w3.org/2000/svg"
		>
			<template
				v-for="(date, index) in timelineData"
				:key="date.toISOString()"
			>
				<rect
					v-if="isWeekend(date)"
					:x="index * dayWidthPixels"
					:y="0"
					:width="dayWidthPixels"
					:height="height"
					class="gantt-weekend"
				/>
				<line
					:x1="index * dayWidthPixels"
					:y1="0"
					:x2="index * dayWidthPixels"
					:y2="height"
					class="gantt-grid-line"
					:class="{'is-month-start': date.getDate() === 1}"
				/>
			</template>
			<line
				v-if="todayIndex >= 0"
				:x1="(todayIndex + .5) * dayWidthPixels"
				:y1="0"
				:x2="(todayIndex + .5) * dayWidthPixels"
				:y2="height"
				class="gantt-today-line"
			/>
		</svg>
	</div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {useGlobalNow} from '@/composables/useGlobalNow'

const props = defineProps<{
	timelineData: Date[]
	totalWidth: number
	height: number
	dayWidthPixels: number
}>()

const {now} = useGlobalNow()

const todayIndex = computed(() => {
	const today = now.value.toDateString()
	return props.timelineData.findIndex(date => date.toDateString() === today)
})

function isWeekend(date: Date) {
	const day = date.getDay()
	return day === 0 || day === 6
}
</script>

<style scoped lang="scss">
.gantt-grid-lines {
	position: absolute;
	inset-inline-start: 0;
	z-index: 1;
	pointer-events: none;
}

.gantt-vertical-lines {
	position: absolute;
	inset: 0;
}

.gantt-weekend {
	fill: hsla(var(--grey-500-hsl), .07);
}

.gantt-grid-line {
	stroke: var(--grey-200);
	stroke-width: 1;

	&.is-month-start {
		stroke: var(--grey-300);
	}
}

.gantt-today-line {
	stroke: var(--primary);
	stroke-width: 2;
	opacity: .35;
}
</style>

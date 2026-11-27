<template>
	<div
		class="gantt-timeline"
		role="columnheader"
		:aria-label="$t('project.gantt.timelineHeader')"
	>
		<!-- Upper timeunit for months -->
		<div
			class="gantt-timeline-months"
			role="row"
			:aria-label="$t('project.gantt.monthsRow')"
		>
			<div
				v-for="monthGroup in monthGroups"
				:key="monthGroup.key"
				class="timeunit-month"
				:style="{ width: `${monthGroup.width}px` }"
				role="columnheader"
				:aria-label="$t('project.gantt.monthLabel', {month: monthGroup.label})"
			>
				<span class="timeunit-month-label">{{ monthGroup.label }}</span>
			</div>
		</div>
        
		<!-- Lower timeunit for days -->
		<div
			class="gantt-timeline-days"
			role="row"
			:aria-label="$t('project.gantt.daysRow')"
		>
			<div
				v-for="date in timelineData"
				:key="date.toISOString()"
				class="timeunit"
				:style="{ width: `${dayWidthPixels}px` }"
				role="columnheader"
				:aria-label="dateIsToday(date) 
					? $t('project.gantt.dayLabelToday', {
						date: date.toLocaleDateString(),
						weekday: weekDayFromDate(date)
					})
					: $t('project.gantt.dayLabel', {
						date: date.toLocaleDateString(),
						weekday: weekDayFromDate(date)
					})"
			>
				<div
					class="timeunit-wrapper"
					:class="{'today': dateIsToday(date), 'weekend': isWeekend(date)}"
				>
					<span class="day">{{ date.getDate() }}</span>
					<span class="weekday">
						{{ weekDayFromDate(date) }}
					</span>
				</div>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {useGlobalNow} from '@/composables/useGlobalNow'
import {useWeekDayFromDate} from '@/helpers/time/formatDate'
import dayjs from 'dayjs'

const props = defineProps<{
    timelineData: Date[]
    dayWidthPixels: number
}>()

const weekDayFromDate = useWeekDayFromDate()
const { now: today } = useGlobalNow()

const dateIsToday = computed(() => {
	const todayStr = today.value.toDateString()
	return (date: Date) => date.toDateString() === todayStr
})

function isWeekend(date: Date) {
	const day = date.getDay()
	return day === 0 || day === 6
}

const monthGroups = computed(() => {
	const groups = props.timelineData.reduce(
		(groups, date) => {
			const month = date.getMonth()
			const year = date.getFullYear()
			const key = `${year}-${month}`

			const lastGroup = groups[groups.length - 1]
			if (lastGroup?.key === key) {
				lastGroup.width += props.dayWidthPixels
			} else {
				groups.push({
					key,
					label: dayjs(date).format('MMMM YYYY'),
					width: props.dayWidthPixels,
				})
			}

			return groups
		},
		[] as Array<{key: string; label: string; width: number}>,
	)

	return groups
})
</script>

<style scoped lang="scss">
.gantt-timeline {
	background: var(--white);
	border-block-end: 1px solid var(--card-border-color);
	position: sticky;
	inset-block-start: 0;
	z-index: 10;
}

.gantt-timeline-months {
	display: flex;

	.timeunit-month {
		flex: none;
		// Not `hidden`, which would turn the month into the label's sticky scroll container.
		overflow: clip;
		padding-block: .625rem .125rem;
		border-inline-start: 1px solid var(--grey-300);
		font-family: $vikunja-font;
		font-size: .8125rem;
		font-weight: 700;
		text-align: start;
		color: var(--text-strong);

		&:first-child {
			border-inline-start-color: transparent;
		}
	}
}

// Stays in view while its month scrolls past.
.timeunit-month-label {
	position: sticky;
	inset-inline-start: 0;
	display: inline-block;
	padding-inline: .75rem;
	white-space: nowrap;

	&::first-letter {
		text-transform: uppercase;
	}
}

.gantt-timeline-days {
	display: flex;

	.timeunit {
		flex: none;
	}

	.timeunit-wrapper {
		display: flex;
		// The weekday reads as a caption above its number.
		flex-direction: column-reverse;
		align-items: center;
		gap: .125rem;
		inline-size: 100%;
		padding-block: .25rem .5rem;
		font-family: $vikunja-font;

		.day {
			display: grid;
			place-items: center;
			inline-size: 1.625rem;
			block-size: 1.625rem;
			border-radius: 50%;
			font-size: .8125rem;
			font-weight: 600;
			color: var(--text);
		}

		.weekday {
			font-size: .625rem;
			font-weight: 600;
			letter-spacing: .02em;
			text-transform: uppercase;
			color: var(--text-muted);
		}

		&.weekend .day {
			color: var(--text-muted);
		}

		&.today {
			.day {
				background: var(--primary);
				// --white flips to a dark tone in dark mode, where the lighter primary needs it.
				color: var(--white);
				font-weight: 700;
			}

			.weekday {
				color: var(--nav-active-color);
			}
		}
	}
}
</style>

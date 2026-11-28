<template>
	<nav
		v-if="!authStore.authLinkShare"
		class="project-sections d-print-none"
		:class="{'has-background': baseStore.background !== ''}"
		:aria-label="$t('project.sections.label')"
	>
		<BaseButton
			v-for="section in sections"
			:key="section.name"
			v-cy="`project-section-${section.name}`"
			:to="section.to"
			class="project-section"
			:class="{'is-active': section.name === active}"
			:aria-current="section.name === active ? 'page' : undefined"
		>
			<Icon
				:icon="section.icon"
				class="project-section-icon"
			/>
			{{ section.label }}
		</BaseButton>
	</nav>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {useI18n} from 'vue-i18n'
import type {RouteLocationRaw} from 'vue-router'
import type {IconProp} from '@fortawesome/fontawesome-svg-core'

import BaseButton from '@/components/base/BaseButton.vue'

import {PROJECT_SECTIONS, type ProjectSection} from '@/constants/projectSections'
import {useAuthStore} from '@/stores/auth'
import {useBaseStore} from '@/stores/base'

const props = defineProps<{
	projectId: number,
	// Passed in, not read from the route: behind an open task the route is the task's.
	active: ProjectSection,
}>()

const {t} = useI18n({useScope: 'global'})
const authStore = useAuthStore()
const baseStore = useBaseStore()

const sections = computed<{
	name: ProjectSection,
	label: string,
	icon: IconProp,
	to: RouteLocationRaw,
}[]>(() => {
	const params = {projectId: props.projectId}
	return [
		{
			name: PROJECT_SECTIONS.TASKS,
			label: t('quickActions.tasks'),
			icon: 'tasks',
			// The index route reopens the view this project was last left on.
			to: {
				name: 'project.index',
				params,
			},
		},
		{
			name: PROJECT_SECTIONS.NOTES,
			label: t('project.notes.title'),
			icon: 'note-sticky',
			to: {
				name: 'project.notes',
				params,
			},
		},
		{
			name: PROJECT_SECTIONS.FILES,
			label: t('project.files.title'),
			icon: 'paperclip',
			to: {
				name: 'project.files',
				params,
			},
		},
	]
})
</script>

<style lang="scss" scoped>
.project-sections {
	display: flex;
	gap: .25rem;
	// Together with the tabs' height this is $project-sections-space, which the kanban board subtracts.
	margin-block-end: 1rem;
	border-block-end: 1px solid var(--card-border-color);

	// A project background would show through and swallow the labels.
	&.has-background {
		// Gives back the two border widths, so the bar still takes up $project-sections-space.
		margin-block-end: calc(1rem - 2px);
		padding-inline: .25rem;
		border: 1px solid var(--card-border-color);
		border-radius: $radius;
		background: hsla(var(--grey-100-hsl), .82);
		backdrop-filter: saturate(1.6) blur(12px);

		.project-section {
			margin-block-end: 0;
		}
	}
}

.project-section {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: .5rem;
	min-block-size: $project-sections-height;
	padding-inline: .875rem;
	// Sits on the bar's own border.
	margin-block-end: -1px;
	border-block-end: 2px solid transparent;
	font-family: $vikunja-font;
	font-size: 1rem;
	font-weight: 700;
	white-space: nowrap;
	color: var(--text-muted);
	transition: color $transition, border-color $transition;

	&:hover {
		color: var(--text-strong);
		border-block-end-color: var(--grey-300);
	}

	&.is-active {
		color: var(--nav-active-color);
		border-block-end-color: var(--primary);
	}

	@media screen and (max-width: $tablet) {
		flex: 1 1 0;
		min-inline-size: 0;
		padding-inline: .25rem;
	}
}

.project-section-icon {
	font-size: .9375rem;
}
</style>

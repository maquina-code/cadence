<template>
	<div
		:class="{
			'has-background': background || backgroundGradient,
			'link-share-is-fullwidth': isFullWidth,
		}"
		:style="{'background-image': background ? `url(${background})` : backgroundGradient || undefined}"
		class="link-share-container"
	>
		<div class="link-share-view">
			<header class="link-share-header">
				<Logo
					v-if="logoVisible"
					class="logo"
				/>
				<BaseButton
					v-if="!projectLoadError && currentProject"
					:to="getProjectRoute()"
					variant="text"
					class="project-title-button"
				>
					<h1 class="title clickable-title">
						{{ currentProject?.title === '' ? $t('misc.loading') : currentProject?.title }}
					</h1>
				</BaseButton>
				<h1
					v-else-if="!projectLoadError"
					class="title"
				>
					{{ $t('misc.loading') }}
				</h1>
			</header>
			<Message
				v-if="projectLoadError"
				variant="danger"
				class="mbe-4"
			>
				{{ $t('sharing.projectLoadError') }}
				<BaseButton
					variant="secondary"
					class="mls-2"
					@click="retryProjectLoad"
				>
					{{ $t('sharing.retry') }}
				</BaseButton>
			</Message>
			<Card
				class="has-text-start view"
				:has-content="false"
			>
				<RouterView />
			</Card>
			<PoweredByLink utm-medium="link_share" />
		</div>
	</div>
</template>

<script lang="ts" setup>
import {computed, ref, watch, onMounted} from 'vue'
import {useRoute} from 'vue-router'

import {useBaseStore} from '@/stores/base'
import {useAuthStore} from '@/stores/auth'
import {useCurrentProject} from '@/composables/useCurrentProject'
import {ensureProject} from '@/client/queries/projects'

import Logo from '@/components/home/Logo.vue'
import PoweredByLink from './PoweredByLink.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import Card from '@/components/misc/Card.vue'
import Message from '@/components/misc/Message.vue'
import {PROJECT_VIEW_KINDS} from '@/constants/projectView'

const baseStore = useBaseStore()
const authStore = useAuthStore()
const route = useRoute()

const {currentProject} = useCurrentProject()
const background = computed(() => baseStore.background)
const backgroundGradient = computed(() => baseStore.backgroundGradient)
const logoVisible = computed(() => baseStore.logoVisible)
const projectLoadError = ref(false)

// Ensure project is loaded for link share
async function ensureProjectLoaded() {
	if (!authStore.authLinkShare || !route.params.projectId) {
		return
	}
	
	try {
		projectLoadError.value = false
		
		// Load project if not already loaded
		const projectId = Number(route.params.projectId)
		if (!currentProject.value || currentProject.value.id !== projectId) {
			await ensureProject(projectId)
		}
	} catch (e) {
		console.error('Failed to load project for link share:', e)
		projectLoadError.value = true
	}
}

async function retryProjectLoad() {
	await ensureProjectLoaded()
}

// Watch for route changes and ensure project is loaded
watch(() => route.params.projectId, ensureProjectLoaded, { immediate: true })

onMounted(ensureProjectLoaded)

function getProjectRoute() {
	if (!currentProject.value) return undefined

	const hash = route.hash // Preserve link share hash

	// Default to the first available view or list view
	const projectId = currentProject.value.id
	const firstView = currentProject.value.views[0]
	
	if (firstView) {
		return {
			name: 'project.view',
			params: { projectId, viewId: firstView.id },
			hash,
		}
	}
	
	return {
		name: 'project.index', 
		params: { projectId },
		hash,
	}
}

const isFullWidth = computed(() => {
	const viewId = route.params?.viewId ?? null
	const projectId = route.params?.projectId ?? null
	if (!viewId || !projectId) {
		return false
	}

	const view = currentProject.value?.id === Number(projectId)
		? currentProject.value.views.find(view => view.id === Number(viewId))
		: undefined

	return view?.view_kind === PROJECT_VIEW_KINDS.KANBAN ||
		view?.view_kind === PROJECT_VIEW_KINDS.GANTT
})
</script>

<style lang="scss" scoped>
.link-share-container {
	min-block-size: 100vh;
	padding: 0 1rem 1rem;

	@media screen and (max-width: $tablet) {
		padding-inline: .5rem;
	}
}

.link-share-container.has-background .view {
	background-color: transparent;
	border: none;
}

// A slim bar like the app's own header, instead of a logo and title stacked over the content.
.link-share-header {
	display: flex;
	align-items: center;
	gap: .875rem;
	min-block-size: $navbar-height;
	padding-block: .75rem;
}

.logo {
	flex: none;

	:deep(.logo) {
		display: block;
		block-size: 2rem;
	}
}

// Sets the project apart from the brand mark next to it.
.logo + * {
	padding-inline-start: .875rem;
	border-inline-start: 1px solid var(--grey-300);
}

.title {
	margin: 0;
	font-size: 1.25rem;
	font-weight: 700 !important;
	letter-spacing: -.01em;
	line-height: 1.3;
	color: var(--text-strong);
}

.has-background .title {
	text-shadow: 0 0 1rem var(--white);
}

.project-title-button {
	min-inline-size: 0;
	background: none;
	text-decoration: none;

	&:hover .clickable-title {
		text-decoration: underline;
	}
}

.link-share-view {
	inline-size: 100%;
	max-inline-size: $desktop;
	margin: 0 auto;
}

.link-share-container.link-share-is-fullwidth {
	.link-share-view {
		max-inline-size: none;
	}
}

.link-share-container:not(.has-background) {
	:deep(.loader-container, .gantt-chart-container > .card) {
		box-shadow: none !important;
		border: none;

		.task-add {
			padding: 1rem 0 0;
		}
	}
}
</style>

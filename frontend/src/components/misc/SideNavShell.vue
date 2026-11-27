<template>
	<div class="content-widescreen">
		<div
			class="side-nav-shell"
			:class="{'is-narrow': narrow, 'is-stacked': stacked}"
		>
			<nav
				ref="navigation"
				class="navigation"
			>
				<ul>
					<template
						v-for="(item, index) in navigationItems"
						:key="`nav-${index}`"
					>
						<li
							v-if="item.group && item.group !== navigationItems[index - 1]?.group"
							class="navigation-group"
						>
							{{ item.group }}
						</li>
						<li>
							<RouterLink
								v-slot="{href, navigate, isActive, isExactActive}"
								:to="{name: item.routeName}"
								custom
							>
								<a
									:href="href"
									class="navigation-link"
									:class="{'is-active': (exact ? isExactActive : isActive) || isAliasActive(item)}"
									@click="navigate"
								>
									{{ item.title }}
								</a>
							</RouterLink>
						</li>
					</template>
					<li
						v-for="({url, text}, index) in extraLinks"
						:key="`extra-${index}`"
					>
						<BaseButton
							class="navigation-link is-flex is-align-items-center"
							:href="url"
						>
							<span>
								{{ text }}
							</span>
							<span class="ml-1 has-text-grey-light is-size-7">
								<Icon
									icon="arrow-up-right-from-square"
								/>
							</span>
						</BaseButton>
					</li>
				</ul>
			</nav>
			<section class="view">
				<RouterView />
			</section>
		</div>
	</div>
</template>

<script setup lang="ts">
import {computed, onMounted, useTemplateRef, watch} from 'vue'
import {useRoute} from 'vue-router'
import {useMediaQuery} from '@vueuse/core'

import BaseButton from '@/components/base/BaseButton.vue'

import {useIsMobile} from '@/composables/useIsMobile'
import {useBaseStore} from '@/stores/base'

export interface SideNavItem {
	title: string
	routeName: string
	activeRouteNames?: string[]
	// Consecutive items sharing a group are listed under that caption.
	group?: string
}

export interface SideNavExtraLink {
	url: string
	text: string
}

withDefaults(defineProps<{
	navigationItems: SideNavItem[]
	extraLinks?: SideNavExtraLink[]
	exact?: boolean
	narrow?: boolean
}>(), {
	extraLinks: () => [],
	exact: false,
	narrow: false,
})

const route = useRoute()

function isAliasActive(item: SideNavItem) {
	return item.activeRouteNames?.includes(route.name as string) ?? false
}

// Bulma's $widescreen is 1216px.
const BULMA_WIDESCREEN_BREAKPOINT = 1215

const isMobile = useIsMobile()
const isBelowWidescreen = useMediaQuery(`(max-width: ${BULMA_WIDESCREEN_BREAKPOINT}px)`)
const baseStore = useBaseStore()

// The side-by-side layout needs room for both columns. A phone never has it, and neither
// does a small laptop while the app sidebar is open, so both fall back to the stacked one.
// Decided here and not in CSS because it depends on the sidebar's state.
const stacked = computed(() => isMobile.value || (isBelowWidescreen.value && baseStore.menuActive))

const navigation = useTemplateRef<HTMLElement>('navigation')

// Stacked, the links are a single scrolling row, where the current one can start out of view.
// scrollIntoView would also move the page, so only the row's own offset changes.
function centerActiveLink() {
	const list = navigation.value?.querySelector('ul')
	const active = list?.querySelector('.is-active')
	if (!list || !active || list.scrollWidth <= list.clientWidth) {
		return
	}
	const listBox = list.getBoundingClientRect()
	const activeBox = active.getBoundingClientRect()
	list.scrollLeft += (activeBox.left + activeBox.width / 2) - (listBox.left + listBox.width / 2)
}

onMounted(centerActiveLink)
watch([() => route.name, stacked], centerActiveLink, {flush: 'post'})
</script>

<style lang="scss" scoped>
.side-nav-shell {
	display: flex;
	align-items: flex-start;
	gap: 2rem;

	&.is-stacked {
		flex-direction: column;
		align-items: stretch;
		gap: 1rem;
	}

	// Forms read better in a measured column than stretched across the window.
	&.is-narrow {
		max-inline-size: 68rem;
		margin-inline: auto;
	}
}

.navigation {
	flex: none;
	inline-size: 16rem;
	// Stays put while a long page scrolls past.
	position: sticky;
	inset-block-start: calc(#{$navbar-height} + 1.5rem);
	max-block-size: calc(100dvh - #{$navbar-height} - 3rem);
	overflow-y: auto;

	li + li {
		margin-block-start: 2px;
	}

	.is-stacked & {
		position: static;
		inline-size: auto;
		max-block-size: none;
		overflow: visible;

		// A column of links would push the page itself below the fold.
		ul {
			display: flex;
			gap: .375rem;
			overflow-x: auto;
			// Bleeds to the screen edges so the cut-off chip hints at more.
			margin-inline: -.5rem;
			padding: .125rem .5rem .375rem;
			scrollbar-width: none;
		}

		li {
			flex: none;
			margin-block-start: 0;
		}
	}
}

.navigation-group {
	padding: 1.25rem .75rem .375rem;
	font-size: .6875rem;
	font-weight: 700;
	letter-spacing: .08em;
	text-transform: uppercase;
	color: var(--text-muted);

	&:first-child {
		padding-block-start: 0;
	}

	.is-stacked & {
		display: none;
	}
}

.navigation-link {
	display: block;
	padding: .4375rem .75rem;
	font-size: .9375rem;
	color: var(--text);
	inline-size: 100%;
	border-radius: $radius;
	transition: background-color $transition, color $transition;

	&:hover {
		background: var(--grey-200);
	}

	&.is-active {
		background: var(--nav-active-background);
		color: var(--nav-active-color);
		font-weight: 600;
	}

	.is-stacked & {
		inline-size: auto;
		padding: .375rem .875rem;
		border: 1px solid var(--card-border-color);
		border-radius: 9999px;
		background: var(--white);
		font-size: .875rem;
		white-space: nowrap;

		&.is-active {
			border-color: transparent;
			background: var(--nav-active-background);
		}
	}
}

.view {
	flex: 1;
	min-inline-size: 0;
}

.is-narrow .view {
	max-inline-size: 50rem;
}
</style>

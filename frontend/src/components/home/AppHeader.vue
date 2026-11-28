<template>
	<header
		:class="{ 'has-background': background, 'menu-active': menuActive, 'is-resizing': isResizing }"
		:style="{'--sidebar-width': sidebarWidthStyle}"
		aria-label="main navigation"
		class="navbar d-print-none"
	>
		<MenuButton class="menu-button" />

		<RouterLink
			:to="{ name: 'home' }"
			class="logo-link"
			:aria-label="$t('navigation.home')"
		>
			<Logo />
		</RouterLink>

		<div
			v-if="currentProject?.id"
			class="project-title-wrapper"
		>
			<ColorBubble
				v-if="currentProject.hex_color"
				:color="`#${currentProject.hex_color.replace('#', '')}`"
				class="project-title-color"
			/>
			<span class="project-title">
				{{ currentProject.title === '' ? $t('misc.loading') : getProjectTitle(currentProject) }}
			</span>

			<BaseButton
				v-if="!isEditorContentEmpty(currentProject.description)"
				:to="{ name: 'project.info', params: { projectId: currentProject.id } }"
				class="project-title-button"
			>
				<span class="is-sr-only">{{ $t('project.description') }}</span>
				<Icon icon="circle-info" />
			</BaseButton>

			<template v-if="currentProject.id > 0">
				<BaseButton
					v-tooltip="$t('project.files.title')"
					:to="{ name: 'project.files', params: { projectId: currentProject.id } }"
					class="project-title-button"
					data-cy="project-files-button"
				>
					<span class="is-sr-only">{{ $t('project.files.title') }}</span>
					<Icon icon="paperclip" />
				</BaseButton>
				<BaseButton
					v-tooltip="$t('project.notes.title')"
					:to="{ name: 'project.notes', params: { projectId: currentProject.id } }"
					class="project-title-button"
					data-cy="project-notes-button"
				>
					<span class="is-sr-only">{{ $t('project.notes.title') }}</span>
					<Icon icon="file" />
				</BaseButton>
			</template>

			<ProjectSettingsDropdown
				v-if="canWriteCurrentProject && currentProject.id !== -1"
				class="project-title-dropdown"
				:project="currentProject"
			>
				<template #trigger="{ toggleOpen, open }">
					<BaseButton
						class="project-title-button"
						:aria-expanded="open"
						@click="toggleOpen"
					>
						<span class="is-sr-only">{{ $t('project.openSettingsMenu') }}</span>
						<Icon
							icon="ellipsis-h"
							class="icon"
						/>
					</BaseButton>
				</template>
			</ProjectSettingsDropdown>
		</div>

		<div
			v-else-if="pageTitle"
			class="project-title-wrapper"
		>
			<span class="project-title">{{ pageTitle }}</span>
		</div>

		<div class="navbar-end">
			<TimerBadge />
			<OpenQuickActions />
			<Notifications />
			<Dropdown>
				<template #trigger="{ toggleOpen, open }">
					<BaseButton
						class="username-dropdown-trigger"
						variant="secondary"
						:shadow="false"
						:aria-expanded="open"
						@click="toggleOpen"
					>
						<UserAvatar
							:user="authStore.info"
							:size="32"
							class="avatar"
						/>
						<span class="username">{{ authStore.userDisplayName }}</span>
						<span
							class="mis-1 dropdown-icon icon is-small"
							:style="{
								transform: open ? 'rotate(180deg)' : 'rotate(0)',
							}"
						>
							<Icon icon="chevron-down" />
						</span>
					</BaseButton>
				</template>

				<DropdownItem
					icon="cog"
					:to="{ name: 'user.settings' }"
				>
					{{ $t('user.settings.title') }}
				</DropdownItem>
				<DropdownItem
					v-if="adminPanelEnabled && authStore.info?.is_admin"
					icon="lock"
					:to="{ name: 'admin.overview' }"
				>
					{{ $t('admin.title') }}
				</DropdownItem>
				<DropdownItem
					v-for="(link, index) in legalLinks"
					:key="index"
					icon="arrow-up-right-from-square"
					:href="link.url"
				>
					{{ link.text }}
				</DropdownItem>
				<DropdownItem
					icon="keyboard"
					@click="baseStore.setKeyboardShortcutsActive(true)"
				>
					{{ $t('keyboardShortcuts.title') }}
				</DropdownItem>
				<DropdownItem
					icon="circle-info"
					:to="{ name: 'about' }"
				>
					{{ $t('about.title') }}
				</DropdownItem>
				<hr class="dropdown-divider">
				<DropdownItem
					icon="sign-out-alt"
					@click="authStore.logout()"
				>
					{{ $t('user.auth.logout') }}
				</DropdownItem>
			</Dropdown>
		</div>
	</header>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'

import { PERMISSIONS as Permissions } from '@/constants/permissions'
import { PRO_FEATURE } from '@/constants/proFeatures'

import ProjectSettingsDropdown from '@/components/project/ProjectSettingsDropdown.vue'
import Dropdown from '@/components/misc/Dropdown.vue'
import DropdownItem from '@/components/misc/DropdownItem.vue'
import Notifications from '@/components/notifications/Notifications.vue'
import TimerBadge from '@/components/time-tracking/TimerBadge.vue'
import Logo from '@/components/home/Logo.vue'
import BaseButton from '@/components/base/BaseButton.vue'
import MenuButton from '@/components/home/MenuButton.vue'
import OpenQuickActions from '@/components/misc/OpenQuickActions.vue'
import UserAvatar from '@/components/misc/UserAvatar.vue'
import ColorBubble from '@/components/misc/ColorBubble.vue'

import { getProjectTitle } from '@/helpers/getProjectTitle'
import { isEditorContentEmpty } from '@/helpers/editorContentEmpty'

import { useBaseStore } from '@/stores/base'
import { useConfigStore } from '@/stores/config'
import { useAuthStore } from '@/stores/auth'
import {useCurrentProject} from '@/composables/useCurrentProject'
import {useLegalLinks} from '@/composables/useLegalLinks'
import {useSidebarResize} from '@/composables/useSidebarResize'

const baseStore = useBaseStore()
const {currentProject} = useCurrentProject()
const background = computed(() => baseStore.background)
const canWriteCurrentProject = computed(() =>
	currentProject.value?.max_permission !== null &&
	currentProject.value?.max_permission !== undefined &&
	currentProject.value.max_permission > Permissions.READ,
)
const menuActive = computed(() => baseStore.menuActive)
const {sidebarWidthStyle, isResizing} = useSidebarResize()

// Standalone pages (no project) surface their route's title in the header.
const route = useRoute()
const { t } = useI18n()
const pageTitle = computed(() => {
	const title = route.meta.title as string | undefined
	return title ? t(title) : ''
})

const authStore = useAuthStore()

const configStore = useConfigStore()
const legalLinks = useLegalLinks()
const adminPanelEnabled = computed(() => configStore.isProFeatureEnabled(PRO_FEATURE.ADMIN_PANEL))
</script>

<style lang="scss" scoped>
.navbar {
	--navbar-control-size: 2.5rem;
	--navbar-icon-size: 1.125rem;

	position: fixed;
	inset-block-start: 0;
	inset-inline: 0;
	z-index: 30;

	display: flex;
	align-items: center;
	gap: .5rem;
	block-size: $navbar-height;
	padding-inline: .5rem;

	background: hsla(var(--grey-100-hsl), .82);
	backdrop-filter: saturate(1.6) blur(12px);
	border-block-end: 1px solid var(--card-border-color);
	transition: inset-inline-start $transition-duration;

	@media screen and (min-width: $tablet) {
		padding-inline: 1rem;

		// The sidebar runs the full height of the window; the header only spans the content next to it.
		&.menu-active {
			inset-inline-start: var(--sidebar-width);
		}
	}

	&.is-resizing {
		transition: none;
	}

	&.menu-active {
		@media screen and (max-width: $tablet) {
			z-index: 0;
		}
	}

	// FIXME: notifications should provide a slot for the icon instead, so that we can style it as we want
	:deep() {
		.trigger-button {
			display: flex;
			align-items: center;
			justify-content: center;
			min-inline-size: var(--navbar-control-size);
			block-size: var(--navbar-control-size);
			border-radius: $radius;
			color: var(--grey-500);
			font-size: var(--navbar-icon-size);
			transition: background-color $transition, color $transition;

			&:hover {
				background: var(--grey-200);
				color: var(--text-strong);
			}
		}

		.notifications {
			align-items: center;

			.unread-indicator {
				inset-block-start: .375rem;
				inset-inline-end: .375rem;
				border-color: var(--grey-100);
			}
		}
	}
}

.menu-button {
	flex: none;
}

// The sidebar carries the brand while it is open.
.logo-link {
	display: none;

	@media screen and (min-width: $tablet) {
		.navbar:not(.menu-active) & {
			display: flex;
			align-items: center;
			border-radius: $radius;
		}
	}

	:deep(.logo) {
		display: block;
		block-size: 1.75rem;
	}
}

.project-title-wrapper {
	display: flex;
	align-items: center;
	gap: .625rem;
	padding-inline-start: .25rem;

	// this makes the truncated text of the project title work
	// inside the flexbox parent
	min-inline-size: 0;
}

.project-title-color {
	inline-size: .625rem;
	block-size: .625rem;
}

.project-title {
	font-family: $vikunja-font;
	font-size: 1.0625rem;
	font-weight: 700;
	letter-spacing: -.01em;
	color: var(--text-strong);
	// We need the following for overflowing ellipsis to work
	text-overflow: ellipsis;
	overflow: hidden;
	white-space: nowrap;

	@media screen and (min-width: $tablet) {
		font-size: 1.25rem;
	}
}

.project-title-dropdown {
	align-self: center;
}

.project-title-button {
	flex: none;
	inline-size: 2rem;
	block-size: 2rem;
	display: flex;
	place-items: center;
	justify-content: center;
	border-radius: $radius;
	font-size: 1rem;
	color: var(--grey-500);
	transition: background-color $transition, color $transition;

	&:hover {
		background: var(--grey-200);
		color: var(--text-strong);
	}
}

.project-title-wrapper > .project-title-button {
	margin-inline: -.25rem -.5rem;
}

.navbar-end {
	flex: 0 0 auto;
	display: flex;
	align-items: center;
	gap: .25rem;
	margin-inline-start: auto;
}

.username-dropdown-trigger {
	display: inline-flex;
	align-items: center;
	gap: .5rem;
	block-size: var(--navbar-control-size);
	padding-inline: .25rem .5rem;
	border-radius: 9999px;
	font-size: .875rem;
	font-weight: 600;
	color: var(--text-strong);
	transition: background-color $transition;

	&:hover {
		background: var(--grey-200);
	}

	:deep(.avatar) {
		margin-inline-end: 0;
	}

	[dir="rtl"] & {
		flex-direction: row-reverse;
	}
}

.username {
	font-family: $vikunja-font;
	max-inline-size: 12rem;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;

	@media screen and (max-width: $tablet) {
		display: none;
	}
}

.dropdown-icon {
	color: var(--grey-500);
	font-size: .75rem;
	transition: transform $transition;
}

.avatar {
	border-radius: 100%;
	vertical-align: middle;
	inline-size: 2rem;
	block-size: 2rem;
}
</style>

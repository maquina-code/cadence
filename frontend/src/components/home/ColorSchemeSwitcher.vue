<template>
	<Dropdown class="color-scheme-switcher">
		<template #trigger="{toggleOpen, open}">
			<BaseButton
				class="trigger-button"
				:title="triggerLabel"
				:aria-label="triggerLabel"
				:aria-expanded="open"
				@click="toggleOpen"
			>
				<!-- A sun reads as a settings gear at this size, so the trigger keeps the neutral contrast icon. -->
				<Icon icon="circle-half-stroke" />
			</BaseButton>
		</template>

		<template #default="{close}">
			<DropdownItem
				v-for="option in options"
				:key="option.value"
				:icon="option.icon"
				class="color-scheme-option"
				:class="{'is-selected': option.value === current.value}"
				:aria-pressed="option.value === current.value"
				@click="select(option.value, close)"
			>
				{{ option.label }}
				<Icon
					v-if="option.value === current.value"
					icon="check"
					class="color-scheme-option__check"
				/>
			</DropdownItem>
		</template>
	</Dropdown>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {useI18n} from 'vue-i18n'
import type {BasicColorSchema} from '@vueuse/core'
import type {IconProp} from '@fortawesome/fontawesome-svg-core'

import BaseButton from '@/components/base/BaseButton.vue'
import Dropdown from '@/components/misc/Dropdown.vue'
import DropdownItem from '@/components/misc/DropdownItem.vue'
import {useUpdateFrontendSettingsMutation} from '@/client/queries/account'
import {useColorScheme} from '@/composables/useColorScheme'
import {useAuthStore} from '@/stores/auth'

const {t} = useI18n({useScope: 'global'})
const authStore = useAuthStore()
const {store: colorScheme} = useColorScheme()
const updateFrontendSettings = useUpdateFrontendSettingsMutation()

const options = computed<{value: BasicColorSchema, label: string, icon: IconProp}[]>(() => [
	{value: 'light', label: t('user.settings.appearance.colorScheme.light'), icon: 'sun'},
	{value: 'dark', label: t('user.settings.appearance.colorScheme.dark'), icon: 'moon'},
	{value: 'auto', label: t('user.settings.appearance.colorScheme.system'), icon: 'desktop'},
])

const current = computed(() => options.value.find(option => option.value === colorScheme.value) ?? options.value[2])
const triggerLabel = computed(() => t('navigation.colorScheme', {scheme: current.value.label}))

// The account setting the general settings page edits too, so the choice follows the user to other devices.
// The mutation applies it optimistically: the theme switches before the request returns.
async function select(value: BasicColorSchema, close: () => void) {
	close()
	const session = authStore.session
	if (!session || value === colorScheme.value) {
		return
	}

	try {
		await updateFrontendSettings.mutateAsync({
			id: session.id,
			type: session.type,
			frontendSettings: {color_schema: value},
		})
	} catch {
		// Already reported, and the optimistic switch is rolled back.
	}
}
</script>

<style lang="scss" scoped>
.color-scheme-option {
	gap: .25rem;

	&.is-selected {
		font-weight: 600;
		color: var(--text-strong);
	}

	// The label and the check share DropdownItem's text slot.
	:deep(span:last-child) {
		display: flex;
		flex: 1;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
}

.color-scheme-option__check {
	color: var(--primary);
	font-size: .75rem;
}
</style>

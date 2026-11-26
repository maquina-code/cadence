<script setup lang="ts">
import { computed } from 'vue'
import { useColorScheme } from '@/composables/useColorScheme'

import logoUrl from '@/assets/logo-cgear.png'

withDefaults(defineProps<{
	showName?: boolean,
}>(), {
	showName: false,
})

const { isDark } = useColorScheme()

const CustomLogo = computed(() => {
	const lightLogo = window.CUSTOM_LOGO_URL
	const darkLogo = window.CUSTOM_LOGO_URL_DARK

	if (!lightLogo && !darkLogo) return ''
	if (!darkLogo) return lightLogo
	if (!lightLogo) return darkLogo

	return isDark.value ? darkLogo : lightLogo
})
</script>

<template>
	<div :class="{ 'logo-with-name': showName }">
		<img
			v-if="!CustomLogo"
			:src="logoUrl"
			alt="Cadence"
			class="logo"
		>
		<img
			v-else
			:src="CustomLogo"
			alt="Cadence"
			class="logo"
		>
		<span
			v-if="showName"
			class="app-name"
			aria-hidden="true"
		>Cadence</span>
	</div>
</template>

<style lang="scss" scoped>
.logo {
	color: var(--logo-text-color);
	max-inline-size: 168px;
	max-block-size: 48px;
}

.logo-with-name {
	display: flex;
	align-items: center;
	gap: .5rem;
}

.app-name {
	color: var(--logo-text-color);
	font-family: $vikunja-font;
	font-size: 1.5rem;
	font-weight: 700;
	letter-spacing: -.02em;
	line-height: 1;
	white-space: nowrap;
}
</style>

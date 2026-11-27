<template>
	<Modal
		variant="hint-modal"
		@close="goBack()"
	>
		<Card
			class="has-no-shadow"
			:title="$t('about.title')"
			:show-close="true"
			@close="goBack()"
		>
			<div>
				<p v-if="versionsEqual">
					{{ $t('about.version', {version: apiVersion}) }}
				</p>
				<template v-else>
					<p>{{ $t('about.frontendVersion', {version: frontendVersion}) }}</p>
					<p>{{ $t('about.apiVersion', {version: apiVersion}) }}</p>
				</template>
				<p v-if="proActive">
					{{ $t('about.proActive') }}
				</p>
				<p class="about-license">
					{{ $t('about.license') }}
					<a
						:href="SOURCE_CODE"
						target="_blank"
						rel="noopener"
					>{{ $t('about.sourceCode') }}</a>
				</p>
			</div>
			<template #footer>
				<XButton
					variant="secondary"
					@click.prevent.stop="goBack()"
				>
					{{ $t('misc.close') }}
				</XButton>
			</template>
		</Card>
	</Modal>
</template>

<script setup lang="ts">
import {computed} from 'vue'

import {VERSION as frontendVersion} from '@/version.json'
import {SOURCE_CODE} from '@/urls'

import {useConfigStore} from '@/stores/config'
import {useGoBack} from '@/composables/useGoBack'

const configStore = useConfigStore()
const goBack = useGoBack()
const apiVersion = computed(() => configStore.version)
const versionsEqual = computed(() => apiVersion.value === frontendVersion)
const proActive = computed(() => configStore.enabled_pro_features.length > 0)
</script>

<style lang="scss" scoped>
.about-license {
	margin-block-start: 1rem;
	color: var(--text-muted);
}
</style>

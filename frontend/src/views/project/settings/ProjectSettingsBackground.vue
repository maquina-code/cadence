<template>
	<CreateEdit
		v-if="colorBackgroundEnabled || uploadBackgroundEnabled || unsplashBackgroundEnabled"
		:title="$t('project.background.title')"
		:loading="backgroundMutationLoading || project.isPending.value"
		class="project-background-setting"
		:wide="true"
	>
		<ErrorMessage v-if="project.isError.value" />

		<template v-if="canWrite">
			<section
				v-if="colorBackgroundEnabled"
				class="background-section"
				aria-labelledby="project-background-colors"
			>
				<h2
					id="project-background-colors"
					class="background-section__title"
				>
					{{ $t('project.background.colors') }}
				</h2>
				<ul class="color-swatches">
					<li
						v-for="option in BACKGROUND_COLORS"
						:key="option.name"
					>
						<BaseButton
							v-tooltip="$t(`project.background.colorNames.${option.name}`)"
							class="color-swatch"
							:style="{'background-image': backgroundColorGradient(option.color), color: getTextColor(option.color)}"
							:aria-label="$t('project.background.setColor', {color: $t(`project.background.colorNames.${option.name}`)})"
							:aria-pressed="currentColor === option.color"
							@click="setColor(option.color)"
						>
							<Icon
								v-if="currentColor === option.color"
								icon="check"
							/>
						</BaseButton>
					</li>
					<li>
						<!-- The native picker sits over the swatch, so a click opens it right there. -->
						<label
							v-tooltip="$t('project.background.customColor')"
							class="color-swatch is-custom"
							:class="{'is-selected': hasCustomColor}"
							:style="hasCustomColor ? {'background-image': backgroundColorGradient(currentColor), color: getTextColor(currentColor)} : undefined"
						>
							<input
								type="color"
								class="color-swatch__input"
								:value="`#${currentColor || BACKGROUND_COLORS[0].color}`"
								:aria-label="$t('project.background.customColor')"
								@change="setColor(($event.target as HTMLInputElement).value)"
							>
							<Icon :icon="hasCustomColor ? 'check' : 'palette'" />
						</label>
					</li>
				</ul>
			</section>

			<section
				v-if="uploadBackgroundEnabled || unsplashBackgroundEnabled"
				class="background-section"
				aria-labelledby="project-background-photos"
			>
				<h2
					id="project-background-photos"
					class="background-section__title"
				>
					{{ $t('project.background.photos') }}
				</h2>
				<div
					v-if="uploadBackgroundEnabled"
					class="mbe-4"
				>
					<input
						ref="backgroundUploadInput"
						accept="image/*"
						class="is-hidden"
						type="file"
						@change="uploadBackground"
					>
					<XButton
						:loading="uploadBackgroundMutation.isPending.value"
						variant="primary"
						@click="backgroundUploadInput?.click()"
					>
						{{ $t('project.background.upload') }}
					</XButton>
				</div>
				<template v-if="unsplashBackgroundEnabled">
					<input
						v-model="backgroundSearchInput"
						:class="{'is-loading': searching}"
						class="input is-expanded"
						:placeholder="$t('project.background.searchPlaceholder')"
						type="text"
						@keyup="debounceNewBackgroundSearch()"
					>

					<p class="unsplash-credit">
						<BaseButton
							class="unsplash-credit__link"
							href="https://unsplash.com"
						>
							{{ $t('project.background.poweredByUnsplash') }}
						</BaseButton>
					</p>

					<div
						v-if="backgroundSearchQuery.isError.value"
						class="has-text-centered mbs-4"
					>
						<p class="has-text-danger">
							{{ $t('project.background.searchError') }}
						</p>
						<XButton
							variant="secondary"
							:shadow="false"
							@click="backgroundSearchQuery.refetch()"
						>
							{{ $t('project.background.retry') }}
						</XButton>
					</div>

					<ul class="image-search__result-list">
						<li
							v-for="im in backgroundSearchResult"
							:key="im.id"
							class="image-search__result-item"
						>
							<UnsplashBackgroundThumbnail
								:image="im"
								@select="setBackground(im.id)"
							/>
						</li>
					</ul>
					<XButton
						v-if="backgroundSearchResult.length > 0 && backgroundSearchQuery.hasNextPage.value"
						:disabled="backgroundSearchQuery.isFetchingNextPage.value"
						class="is-load-more-button mbs-4"
						:shadow="false"
						variant="secondary"
						@click="backgroundSearchQuery.fetchNextPage()"
					>
						{{ loadingMore ? $t('misc.loading') : $t('project.background.loadMore') }}
					</XButton>
				</template>
			</section>
		</template>
		<p v-else-if="project.data.value">
			{{ $t('project.background.noPermission') }}
		</p>

		<template #footer>
			<XButton
				v-if="hasBackground && canWrite"
				:shadow="false"
				variant="tertiary"
				danger
				@click.prevent.stop="removeBackground"
			>
				{{ $t('project.background.remove') }}
			</XButton>
			<XButton
				variant="secondary"
				@click.prevent.stop="goBack()"
			>
				{{ $t('misc.close') }}
			</XButton>
		</template>
	</CreateEdit>
</template>


<script setup lang="ts">
import {computed, ref} from 'vue'
import {useInfiniteQuery, useQuery} from '@tanstack/vue-query'
import {useI18n} from 'vue-i18n'
import {useRoute} from 'vue-router'
import {useDebounceFn} from '@vueuse/core'

import type {Image} from '@/client/generated'
import {
	unsplashBackgroundSearchQuery,
	useDeleteProjectBackgroundMutation,
	useSetColorProjectBackgroundMutation,
	useSetUnsplashProjectBackgroundMutation,
	useUploadProjectBackgroundMutation,
} from '@/client/queries/projectBackgrounds'
import {projectQuery} from '@/client/queries/projects'
import BaseButton from '@/components/base/BaseButton.vue'
import UnsplashBackgroundThumbnail from '@/components/project/partials/UnsplashBackgroundThumbnail.vue'

import {PERMISSIONS} from '@/constants/permissions'
import {getTextColor} from '@/helpers/color/getTextColor'
import {BACKGROUND_COLORS, backgroundColorGradient, normalizeBackgroundColor} from '@/helpers/projectBackgroundColor'

import {useConfigStore} from '@/stores/config'

import {useTitle} from '@/composables/useTitle'
import {useDelayedLoading} from '@/composables/useDelayedLoading'
import {useGoBack} from '@/composables/useGoBack'

import CreateEdit from '@/components/misc/CreateEdit.vue'
import ErrorMessage from '@/components/misc/Error.vue'

defineOptions({name: 'ProjectSettingBackground'})

const SEARCH_DEBOUNCE = 300

const {t} = useI18n({useScope: 'global'})
const route = useRoute()
const goBack = useGoBack()
const configStore = useConfigStore()

useTitle(() => t('project.background.title'))

const colorBackgroundEnabled = computed(() => configStore.enabled_background_providers.includes('color'))
const unsplashBackgroundEnabled = computed(() => configStore.enabled_background_providers.includes('unsplash'))
const uploadBackgroundEnabled = computed(() => configStore.enabled_background_providers.includes('upload'))
const projectId = computed(() => Number(route.params.projectId))
const project = useQuery(computed(() => projectQuery(projectId.value)))
const canWrite = computed(() => project.data.value !== undefined && (project.data.value.max_permission ?? 0) >= PERMISSIONS.READ_WRITE)
const backgroundSearchTerm = ref('')
const backgroundSearchInput = ref('')
const backgroundSearchQuery = useInfiniteQuery(computed(() => ({
	...unsplashBackgroundSearchQuery(backgroundSearchTerm.value),
	enabled: unsplashBackgroundEnabled.value && canWrite.value,
})))
const backgroundSearchResult = computed(() => (backgroundSearchQuery.data.value?.pages.flat() ?? [])
	.filter((image): image is Image & {id: string} => typeof image.id === 'string'))

const currentColor = computed(() => normalizeBackgroundColor(project.data.value?.background_color))
const hasCustomColor = computed(() => currentColor.value !== '' &&
	!BACKGROUND_COLORS.some(option => option.color === currentColor.value))
const hasBackground = computed(() => Boolean(project.data.value?.background_information) || currentColor.value !== '')

const debounceNewBackgroundSearch = useDebounceFn(() => {
	backgroundSearchTerm.value = backgroundSearchInput.value
}, SEARCH_DEBOUNCE)

const isCurrentProject = (id: number) => projectId.value === id
const setBackgroundMutation = useSetUnsplashProjectBackgroundMutation(isCurrentProject)
const uploadBackgroundMutation = useUploadProjectBackgroundMutation(isCurrentProject)
const deleteBackgroundMutation = useDeleteProjectBackgroundMutation(isCurrentProject)
const setColorMutation = useSetColorProjectBackgroundMutation(isCurrentProject)
const backgroundMutationLoading = computed(() =>
	setBackgroundMutation.isPending.value ||
	uploadBackgroundMutation.isPending.value ||
	deleteBackgroundMutation.isPending.value ||
	setColorMutation.isPending.value,
)
const searching = useDelayedLoading(backgroundSearchQuery.isFetching)
const loadingMore = useDelayedLoading(backgroundSearchQuery.isFetchingNextPage)

async function setBackground(backgroundId: string) {
	if (setBackgroundMutation.isPending.value) {
		return
	}

	await setBackgroundMutation.mutateAsync({
		imageId: backgroundId,
		projectId: projectId.value,
	}).catch(() => undefined)
}

async function setColor(value: string) {
	const color = normalizeBackgroundColor(value)
	if (color === '' || color === currentColor.value || setColorMutation.isPending.value) {
		return
	}

	await setColorMutation.mutateAsync({
		projectId: projectId.value,
		color,
	}).catch(() => undefined)
}

const backgroundUploadInput = ref<HTMLInputElement | null>(null)
async function uploadBackground() {
	const file = backgroundUploadInput.value?.files?.[0]
	if (!file) {
		return
	}

	await uploadBackgroundMutation.mutateAsync({projectId: projectId.value, file}).catch(() => undefined)
}

async function removeBackground() {
	const id = projectId.value
	const updated = await deleteBackgroundMutation.mutateAsync({projectId: id}).catch(() => undefined)
	if (updated && isCurrentProject(id)) {
		goBack()
	}
}
</script>

<style lang="scss" scoped>
.background-section + .background-section {
	margin-block-start: 1.75rem;
}

.background-section__title {
	margin-block-end: .75rem;
	font-family: $vikunja-font;
	font-size: .8125rem;
	font-weight: 700;
	letter-spacing: .04em;
	text-transform: uppercase;
	color: var(--text-muted);
}

.color-swatches {
	--swatches-per-row: 4;
	display: grid;
	grid-template-columns: repeat(var(--swatches-per-row), 1fr);
	gap: .625rem;
	margin: 0;
	padding: 0;
	list-style: none;

	@media screen and (min-width: $mobile) {
		--swatches-per-row: 6;
	}

	> li {
		margin: 0; // FIXME: removes the margin from .content
	}
}

.color-swatch {
	position: relative;
	display: flex;
	align-items: center;
	justify-content: center;
	inline-size: 100%;
	aspect-ratio: 16 / 10;
	border-radius: $radius-large;
	box-shadow: inset 0 0 0 1px hsla(0, 0%, 0%, .08);
	font-size: 1rem;
	cursor: pointer;
	transition: transform $transition, box-shadow $transition;

	&:hover {
		transform: translateY(-2px);
		box-shadow: inset 0 0 0 1px hsla(0, 0%, 0%, .08), var(--shadow-md);
	}

	&[aria-pressed='true'],
	&.is-selected {
		box-shadow: 0 0 0 2px var(--scheme-main), 0 0 0 4px var(--primary);
	}

	&:focus-visible,
	&:has(:focus-visible) {
		outline: 2px solid var(--primary);
		outline-offset: 2px;
	}

	@media (prefers-reduced-motion: reduce) {
		&:hover {
			transform: none;
		}
	}
}

// Before a custom colour is picked it shows the whole range it opens.
.color-swatch.is-custom:not(.is-selected) {
	background: var(--grey-100);
	color: var(--text-muted);
	box-shadow: inset 0 0 0 1px var(--grey-300);
}

.color-swatch__input {
	position: absolute;
	inset: 0;
	inline-size: 100%;
	block-size: 100%;
	opacity: 0;
	cursor: pointer;
}

.unsplash-credit {
	text-align: end;
	font-size: .8rem;
}

.unsplash-credit__link {
	color: var(--grey-800);
}

.image-search__result-list {
	--items-per-row: 1;
	margin: 1rem 0 0;
	display: grid;
	gap: 1rem;
	grid-template-columns: repeat(var(--items-per-row), 1fr);

	@media screen and (min-width: $mobile) {
		--items-per-row: 2;
	}
	@media screen and (min-width: $tablet) {
		--items-per-row: 4;
	}
	@media screen and (min-width: $tablet) {
		--items-per-row: 5;
	}
}

.image-search__result-item {
	margin-block-start: 0; // FIXME: removes padding from .content
	aspect-ratio: 16 / 10;
	display: flex;
}

.is-load-more-button {
	margin: 1rem auto 0 !important;
	display: block;
	inline-size: 200px;
}
</style>

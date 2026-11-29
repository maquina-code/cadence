import {computed, toValue, type MaybeRefOrGetter} from 'vue'
import {useQuery} from '@tanstack/vue-query'
import {useObjectUrl} from '@vueuse/core'

import {queryClient} from '@/client/queryClient'
import type {ProjectResponse} from '@/client/queries/projects'
import {projectBackgroundQuery} from '@/client/queries/projectBackgrounds'
import {useBlurHashUrl} from '@/composables/useBlurHashUrl'
import {getTextColor} from '@/helpers/color/getTextColor'
import {backgroundColorGradient, normalizeBackgroundColor} from '@/helpers/projectBackgroundColor'

export function useProjectBackground(project: MaybeRefOrGetter<ProjectResponse | null>) {
	const projectId = computed(() => toValue(project)?.id ?? 0)
	const hasBackground = computed(() => Boolean(toValue(project)?.background_information))
	const blurHash = computed(() => toValue(project)?.background_blur_hash ?? '')
	const query = useQuery(computed(() => ({
		...projectBackgroundQuery(projectId.value),
		enabled: hasBackground.value,
	})), queryClient)

	// Disabled queries keep serving cached data, so gate on hasBackground.
	const background = useObjectUrl(computed(() => hasBackground.value ? query.data.value : undefined))
	const blurHashUrl = useBlurHashUrl(computed(() => hasBackground.value ? blurHash.value : ''))

	// The API keeps image and colour exclusive; should both ever arrive, the image wins.
	const backgroundColor = computed(() => hasBackground.value
		? ''
		: normalizeBackgroundColor(toValue(project)?.background_color))
	const backgroundGradient = computed(() => backgroundColorGradient(backgroundColor.value))
	// For text laid straight onto the colour.
	const backgroundTextColor = computed(() => backgroundColor.value ? getTextColor(backgroundColor.value) : '')

	return {
		background,
		blurHashUrl,
		backgroundColor,
		backgroundGradient,
		backgroundTextColor,
	}
}

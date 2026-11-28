import {
	computed,
	toValue,
	watch,
	watchEffect,
	type MaybeRefOrGetter,
} from 'vue'
import {useQuery} from '@tanstack/vue-query'

import {projectQuery} from '@/client/queries/projects'
import {projectInTrashFromError} from '@/client/queries/trash'
import {useFocusAfterRemoval} from '@/composables/useFocusAfterRemoval'
import {PERMISSIONS} from '@/constants/permissions'
import {saveProjectToHistory} from '@/modules/projectHistory'
import {useAuthStore} from '@/stores/auth'
import {useBaseStore} from '@/stores/base'

// The project behind a page that is not one of its task views (notes, files).
// ProjectView does the same for the task views, together with their view handling.
export function useProjectSection(projectId: MaybeRefOrGetter<number>) {
	const authStore = useAuthStore()
	const baseStore = useBaseStore()

	const id = computed(() => toValue(projectId))
	const query = useQuery(computed(() => ({
		...projectQuery(id.value),
		enabled: id.value > 0,
	})))

	const project = computed(() => query.data.value)

	watch(project, loaded => baseStore.setCurrentProject(loaded ?? null), {immediate: true})

	watchEffect(() => {
		// The page is still mounted while logging out; that is not a visit to remember.
		if (authStore.authenticated && id.value > 0) {
			saveProjectToHistory({id: id.value})
		}
	})

	const projectInTrash = computed(() => projectInTrashFromError(query.error.value))
	// Restoring the project takes the notice away, and with it the button that held the focus.
	useFocusAfterRemoval(() => projectInTrash.value !== null, () => document.getElementById('main-content'))

	return {
		project,
		isLoadingProject: query.isPending,
		projectInTrash,
		// Missing or not shared with this user. The failed request has already said so in a toast.
		isProjectUnavailable: computed(() =>
			project.value === undefined
			&& query.isError.value
			&& projectInTrash.value === null,
		),
		// Shared notes and files need write access; private ones only need to read the project.
		canWrite: computed(() =>
			(project.value?.max_permission ?? PERMISSIONS.READ) >= PERMISSIONS.READ_WRITE
			&& !project.value?.is_archived,
		),
	}
}

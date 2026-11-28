<script lang="ts" setup>
defineProps<{isPrivate: boolean}>()
</script>

<template>
	<span
		class="tag"
		:class="isPrivate ? 'is-warning is-light' : 'is-info is-light'"
	>
		<Icon
			:icon="isPrivate ? 'lock' : 'users'"
			class="mie-1"
		/>
		{{ isPrivate ? $t('project.visibility.privateBadge') : $t('project.visibility.sharedBadge') }}
	</span>
</template>

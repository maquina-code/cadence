<script lang="ts" setup>
defineProps<{isPrivate: boolean}>()
</script>

<template>
	<span class="visibility-badge">
		<Icon
			:icon="isPrivate ? 'lock' : 'users'"
			class="mie-1"
		/>
		{{ isPrivate ? $t('project.visibility.privateBadge') : $t('project.visibility.sharedBadge') }}
	</span>
</template>

<style lang="scss" scoped>
// No colours of its own: it sits on sticky notes of any colour and on file rows, in both themes.
.visibility-badge {
	display: inline-flex;
	align-items: center;
	font-size: .75rem;
	white-space: nowrap;
}
</style>

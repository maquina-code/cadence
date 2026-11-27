<script setup lang="ts">
import BaseButton from '@/components/base/BaseButton.vue'
import {useBaseStore} from '@/stores/base'
import {onBeforeUnmount, onMounted} from 'vue'
import {eventToShortcutString} from '@/helpers/shortcut'
import {isAppleDevice} from '@/helpers/isAppleDevice'

const baseStore = useBaseStore()

// See https://github.com/github/hotkey/discussions/85#discussioncomment-5214660
function openQuickActionsViaHotkey(event: KeyboardEvent) {
	const shortcutString = eventToShortcutString(event)
	if (!shortcutString) return

	// On macOS, use Cmd+K (Meta+K), on other platforms use Ctrl+K (Control+K)
	const expectedShortcut = isAppleDevice() ? 'Meta+KeyK' : 'Control+KeyK'
	if (shortcutString !== expectedShortcut) return
	
	event.preventDefault()

	openQuickActions()
}

onMounted(() => {
	document.addEventListener('keydown', openQuickActionsViaHotkey)
})

onBeforeUnmount(() => {
	document.removeEventListener('keydown', openQuickActionsViaHotkey)
})

function openQuickActions() {
	baseStore.setQuickActionsActive(true)
}

const shortcutKeys = isAppleDevice() ? ['⌘', 'K'] : ['Ctrl', 'K']
</script>

<template>
	<BaseButton
		class="trigger-button quick-search"
		:title="$t('keyboardShortcuts.quickSearch')"
		:aria-label="$t('keyboardShortcuts.quickSearch')"
		@click="openQuickActions"
	>
		<Icon icon="search" />
		<span class="quick-search-label">{{ $t('navigation.search') }}</span>
		<span
			class="quick-search-keys"
			aria-hidden="true"
		>
			<kbd
				v-for="key in shortcutKeys"
				:key="key"
			>{{ key }}</kbd>
		</span>
	</BaseButton>
</template>

<style lang="scss" scoped>
.quick-search-label,
.quick-search-keys {
	display: none;
}

// With room to spare the icon grows into a search field look-alike.
@media screen and (min-width: $desktop) {
	.quick-search.quick-search {
		justify-content: flex-start;
		gap: .5rem;
		min-inline-size: 15rem;
		block-size: 2.25rem;
		margin-inline-end: .25rem;
		padding-inline: .75rem .375rem;
		border: 1px solid var(--card-border-color);
		background: var(--white);
		font-size: .875rem;

		&:hover {
			border-color: var(--grey-300);
			background: var(--white);
		}
	}

	.quick-search-label {
		display: block;
		flex: 1;
		text-align: start;
		font-size: .875rem;
		color: var(--text-muted);
	}

	.quick-search-keys {
		display: flex;
		gap: .1875rem;
	}

	kbd {
		padding: .125rem .375rem;
		border: 1px solid var(--grey-200);
		border-radius: .25rem;
		background: var(--grey-100);
		font-family: inherit;
		font-size: .6875rem;
		font-weight: 600;
		line-height: 1.3;
		color: var(--text-muted);
	}
}
</style>

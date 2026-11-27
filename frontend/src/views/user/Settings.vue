<template>
	<SideNavShell
		:navigation-items="navigationItems"
		:extra-links="extraSettingsLinks"
		narrow
	/>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {useI18n} from 'vue-i18n'
import {useTitle} from '@/composables/useTitle'
import {useConfigStore} from '@/stores/config'
import {useAuthStore} from '@/stores/auth'
import {canLinkAccounts} from '@/helpers/canLinkAccounts'

import SideNavShell from '@/components/misc/SideNavShell.vue'

const {t} = useI18n({useScope: 'global'})
useTitle(() => t('user.settings.title'))

const configStore = useConfigStore()
const authStore = useAuthStore()

const migratorsEnabled = computed(() => configStore.migratorsEnabled)
const isLocalUser = computed(() => authStore.info?.is_local_user)

const navigationItems = computed(() => {
	const account = t('user.settings.groups.account')
	const security = t('user.settings.groups.security')
	const integrations = t('user.settings.groups.integrations')
	const data = t('user.settings.groups.data')

	const items = [
		{
			title: t('user.settings.general.title'),
			routeName: 'user.settings.general',
			group: account,
		},
		{
			title: t('user.settings.newPasswordTitle'),
			routeName: 'user.settings.password-update',
			condition: isLocalUser.value,
			group: account,
		},
		{
			title: t('user.settings.updateEmailTitle'),
			routeName: 'user.settings.email-update',
			condition: isLocalUser.value,
			group: account,
		},
		{
			title: t('user.settings.avatar.title'),
			routeName: 'user.settings.avatar',
			group: account,
		},
		{
			title: t('user.settings.totp.title'),
			routeName: 'user.settings.totp',
			condition: configStore.totp_enabled && isLocalUser.value,
			group: security,
		},
		{
			title: t('user.settings.linkedAccounts.title'),
			routeName: 'user.settings.linked-accounts',
			condition: canLinkAccounts(configStore.auth.openid_connect, authStore.currentAccount),
			group: security,
		},
		{
			title: t('user.settings.sessions.title'),
			routeName: 'user.settings.sessions',
			group: security,
		},
		{
			title: t('user.settings.apiTokens.title'),
			routeName: 'user.settings.apiTokens',
			group: integrations,
		},
		{
			title: t('user.settings.caldav.title'),
			routeName: 'user.settings.caldav',
			condition: configStore.caldav_enabled,
			group: integrations,
		},
		{
			title: 'MCP',
			routeName: 'user.settings.mcp',
			group: integrations,
		},
		{
			title: t('user.settings.feeds.title'),
			routeName: 'user.settings.feeds',
			group: integrations,
		},
		{
			title: t('user.settings.webhooks.title'),
			routeName: 'user.settings.webhooks',
			condition: configStore.webhooks_enabled,
			group: integrations,
		},
		{
			title: t('user.settings.bots.title'),
			routeName: 'user.settings.bots',
			group: integrations,
		},
		{
			title: t('user.export.title'),
			routeName: 'user.settings.data-export',
			group: data,
		},
		{
			title: t('migrate.title'),
			routeName: 'migrate.start',
			activeRouteNames: ['migrate.service', 'migrate.csv'],
			condition: migratorsEnabled.value,
			group: data,
		},
		{
			title: t('user.deletion.title'),
			routeName: 'user.settings.deletion',
			condition: configStore.user_deletion_enabled,
			group: data,
		},
	]

	return items.filter(({condition}) => condition !== false)
})

const extraSettingsLinks = computed(() => Object.values(authStore.settings.extra_settings_links ?? {}))
</script>

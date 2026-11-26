<template>
	<div>
		<Message
			v-if="confirmedEmailSuccess"
			variant="success"
			text-align="center"
			class="mbe-4"
		>
			{{ $t('user.auth.confirmEmailSuccess') }}
		</Message>
		<Message
			v-if="errorMessage"
			variant="danger"
			class="mbe-4"
		>
			{{ errorMessage }}
		</Message>

		<DesktopLogin v-if="isDesktop" />

		<form
			v-if="!isDesktop && (localAuthEnabled || ldapAuthEnabled)"
			id="loginform"
			@submit.prevent="submit"
		>
			<FormField
				id="username"
				ref="usernameRef"
				v-focus
				:label="$t('user.auth.usernameEmail')"
				name="username"
				:placeholder="$t('user.auth.usernamePlaceholder')"
				required
				type="text"
				autocomplete="username"
				:error="usernameValid ? null : $t('user.auth.usernameRequired')"
				@keyup.enter="submit"
				@focusout="validateUsernameField()"
			/>
			<div class="field">
				<label
					class="label"
					for="password"
				>{{ $t('user.auth.password') }}</label>
				<Password
					v-model="password"
					:validate-initially="validatePasswordInitially"
					:validate-min-length="false"
					@submit="submit"
				/>
			</div>
			<FormField
				v-if="needsTotpPasscode"
				id="totpPasscode"
				ref="totpPasscode"
				v-focus
				:label="$t('user.auth.totpTitle')"
				autocomplete="one-time-code"
				:placeholder="$t('user.auth.totpPlaceholder')"
				required
				type="text"
				inputmode="numeric"
				@keyup.enter="submit"
			/>
			<div class="login-options">
				<!-- Wrapped so the checkbox stays a last child and keeps its own bottom margin off. -->
				<div>
					<FormCheckbox
						v-model="rememberMe"
						:label="$t('user.auth.remember')"
					/>
				</div>
				<RouterLink
					v-if="localAuthEnabled"
					:to="{ name: 'user.password-reset.request' }"
					class="reset-password-link"
				>
					{{ $t('user.auth.forgotPassword') }}
				</RouterLink>
			</div>

			<XButton
				:loading="isLoading"
				class="is-fullwidth"
				@click="submit"
			>
				{{ $t('user.auth.login') }}
			</XButton>
			<p
				v-if="registrationEnabled"
				class="login-register"
			>
				{{ $t('user.auth.noAccountYet') }}
				<RouterLink
					:to="{ name: 'user.register' }"
					type="secondary"
					class="inline-link"
				>
					{{ $t('user.auth.createAccount') }}
				</RouterLink>
			</p>
		</form>

		<div
			v-if="!isDesktop && hasOpenIdProviders"
			class="login-providers"
			:class="{'has-divider': localAuthEnabled || ldapAuthEnabled}"
		>
			<XButton
				v-for="(p, k) in openidConnect.providers"
				:key="k"
				variant="secondary"
				class="is-fullwidth"
				@click="redirectToProvider(p)"
			>
				{{ $t('user.auth.loginWith', {provider: p.name}) }}
			</XButton>
		</div>
	</div>
</template>

<script setup lang="ts">
import type {VikunjaErrorModel} from '@/client/generated'
import {computed, onBeforeMount, ref} from 'vue'
import {useI18n} from 'vue-i18n'
import {useRoute, useRouter} from 'vue-router'
import {useDebounceFn} from '@vueuse/core'

import Message from '@/components/misc/Message.vue'
import Password from '@/components/input/Password.vue'
import FormField from '@/components/input/FormField.vue'
import FormCheckbox from '@/components/input/FormCheckbox.vue'
import DesktopLogin from '@/views/user/DesktopLogin.vue'

import {getErrorText} from '@/message'
import {getAutoRedirectProvider, redirectToProvider} from '@/helpers/redirectToProvider'
import {useRedirectToLastVisited} from '@/composables/useRedirectToLastVisited'
import {isDesktopApp} from '@/helpers/desktopAuth'
import {REDIRECT_HASH_PREFIX} from '@/constants/redirectHash'
import {ERROR_CODE_TOTP_REQUIRED} from '@/constants/auth'

import {useAuthStore, JUST_LOGGED_OUT_KEY} from '@/stores/auth'
import {useConfigStore} from '@/stores/config'

import {useTitle} from '@/composables/useTitle'

const {t} = useI18n({useScope: 'global'})
useTitle(() => t('user.auth.login'))

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const configStore = useConfigStore()
const {redirectIfSaved} = useRedirectToLastVisited()

const registrationEnabled = computed(() => configStore.auth.local.registration_enabled)
const localAuthEnabled = computed(() => configStore.auth.local.enabled)
const ldapAuthEnabled = computed(() => configStore.auth.ldap.enabled)

const openidConnect = computed(() => configStore.auth.openid_connect)
const hasOpenIdProviders = computed(() => openidConnect.value.enabled && openidConnect.value.providers?.length > 0)

const isLoading = computed(() => authStore.isLoading)
const isDesktop = isDesktopApp()

const confirmedEmailSuccess = ref(false)
const errorMessage = ref('')
const password = ref('')
const validatePasswordInitially = ref(false)
const rememberMe = ref(false)

const authenticated = computed(() => authStore.authenticated)

onBeforeMount(() => {
	authStore.verifyEmail().then((confirmed) => {
		confirmedEmailSuccess.value = confirmed
	}).catch((e: Error) => {
		errorMessage.value = e.message
	})

	// Check if the user is already logged in, if so, redirect them to the homepage.
	// We intentionally use router.push here instead of redirectIfSaved() because
	// this hook also fires when Login.vue re-mounts inside the authenticated layout
	// after a successful login. Using redirectIfSaved() here would clear the saved
	// route before the submit() handler gets a chance to use it.
	if (authenticated.value) {
		router.push({name: 'home'})
		return
	}

	// Consumed on read so the next visit to the login page can auto-redirect again.
	const justLoggedOut = sessionStorage.getItem(JUST_LOGGED_OUT_KEY) !== null
	if (justLoggedOut) {
		sessionStorage.removeItem(JUST_LOGGED_OUT_KEY)
	}

	const autoRedirectProvider = getAutoRedirectProvider({
		localAuthEnabled: localAuthEnabled.value,
		ldapAuthEnabled: ldapAuthEnabled.value,
		openIdEnabled: openidConnect.value.enabled,
		providers: openidConnect.value.providers ?? [],
		isDesktopApp: isDesktop,
		justLoggedOut,
		hasCopyableRedirect: route.hash.startsWith(REDIRECT_HASH_PREFIX),
	})
	if (autoRedirectProvider) {
		redirectToProvider(autoRedirectProvider)
	}
})

const usernameValid = ref(true)
const usernameRef = ref<HTMLInputElement | null>(null)
const validateUsernameField = useDebounceFn(() => {
	usernameValid.value = usernameRef.value?.value !== ''
}, 100)


const needsTotpPasscode = computed(() => authStore.needsTotpPasscode)
const totpPasscode = ref<HTMLInputElement | null>(null)

async function submit() {
	errorMessage.value = ''
	// Some browsers prevent Vue bindings from working with autofilled values.
	// To work around this, we're manually getting the values here instead of relying on vue bindings.
	// For more info, see https://kolaente.dev/vikunja/frontend/issues/78
	const credentials: Parameters<typeof authStore.login>[0] = {
		username: usernameRef.value?.value,
		password: password.value,
		longToken: rememberMe.value,
	}

	if (credentials.username === '' || credentials.password === '') {
		// Trigger the validation error messages
		validateUsernameField()
		validatePasswordInitially.value = true
		return
	}

	if (needsTotpPasscode.value) {
		credentials.totpPasscode = totpPasscode.value?.value
	}

	try {
		await authStore.login(credentials)
		authStore.setNeedsTotpPasscode(false)

		redirectIfSaved()
	} catch (e) {
		if ((e as VikunjaErrorModel)?.code === ERROR_CODE_TOTP_REQUIRED && !credentials.totpPasscode) {
			return
		}

		errorMessage.value = getErrorText(e)
	}
}
</script>

<style lang="scss" scoped>
.login-options {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: .5rem 1rem;
	margin-block: 1.25rem 1.5rem;
	font-size: .875rem;

	// Drawn by hand: the native box ignores the app's dark theme and stays white.
	:deep(input[type='checkbox']) {
		appearance: none;
		flex: none;
		inline-size: 1.125rem;
		block-size: 1.125rem;
		margin: 0;
		border: 1.5px solid var(--grey-500);
		border-radius: .3125rem;
		background: var(--white) center / .75rem no-repeat;
		transition: background-color $transition, border-color $transition;

		&:hover {
			border-color: var(--primary);
		}

		&:checked {
			border-color: var(--primary);
			background-color: var(--primary);
			background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M3.5 8.4l3 3 6-6.6' fill='none' stroke='%23fff' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
		}
	}
}

.reset-password-link {
	font-weight: 600;
}

.login-register {
	margin-block-start: 1.5rem;
	text-align: center;
	color: var(--text-muted);
}

// Underline links sitting inside body text so they're not distinguished by color alone
.inline-link {
	font-weight: 600;
	text-decoration: underline;
}

.login-providers {
	display: grid;
	gap: .625rem;

	&.has-divider {
		margin-block-start: 1.75rem;
		padding-block-start: 1.75rem;
		border-block-start: 1px solid var(--grey-200);
	}
}
</style>

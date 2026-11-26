<template>
	<div class="auth">
		<div class="auth__panel">
			<div class="auth__inner">
				<header class="auth__header">
					<Logo show-name />
				</header>
				<main
					id="main-content"
					tabindex="-1"
					class="auth__main"
				>
					<div
						v-if="heading"
						class="auth__intro"
					>
						<h1 class="auth__title">
							{{ heading }}
						</h1>
						<p
							v-if="lead"
							class="auth__lead"
						>
							{{ lead }}
						</p>
					</div>
					<Message
						v-if="motd !== ''"
						class="mbe-4"
					>
						{{ motd }}
					</Message>
					<slot />
				</main>
				<footer class="auth__footer">
					<ApiConfig v-if="shouldShowApiConfig" />
					<Legal />
				</footer>
			</div>
		</div>
		<NoAuthStage class="auth__stage" />
	</div>
</template>

<script lang="ts" setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'

import Logo from '@/components/home/Logo.vue'
import Message from '@/components/misc/Message.vue'
import Legal from '@/components/misc/Legal.vue'
import ApiConfig from '@/components/misc/ApiConfig.vue'
import NoAuthStage from '@/components/misc/NoAuthStage.vue'

import { useTitle } from '@/composables/useTitle'
import { useConfigStore } from '@/stores/config'
import { isDesktopApp } from '@/helpers/desktopAuth'

const props = withDefaults(
	defineProps<{
		showApiConfig?: boolean;
	}>(),
	{
		showApiConfig: false,
	},
)

const isDesktop = isDesktopApp()
const hasStoredApiUrl = isDesktop && localStorage.getItem('API_URL') !== null
// Web users reach the server they loaded the page from; only the desktop app needs to switch servers here.
const shouldShowApiConfig = computed(() => props.showApiConfig && hasStoredApiUrl)

const configStore = useConfigStore()
const motd = computed(() => configStore.motd)

const route = useRoute()
const { t } = useI18n({ useScope: 'global' })
const title = computed(() =>
	route.meta?.title ? t(route.meta.title as string) : '',
)
useTitle(() => title.value)

// A route can greet with something warmer than its document title.
const heading = computed(() =>
	route.meta?.heading ? t(route.meta.heading as string) : title.value,
)
const lead = computed(() =>
	route.meta?.lead ? t(route.meta.lead as string) : '',
)
</script>

<style lang="scss" scoped>
.auth {
	--auth-radius: .75rem;
	// Darker than --primary: white text on --primary only reaches 4.2:1.
	--auth-accent: hsl(219, 92%, 47%);
	--auth-accent-hover: hsl(221, 92%, 40%);
	--auth-link: var(--auth-accent);

	display: flex;
	flex-direction: column;
	min-block-size: 100vh;
	min-block-size: 100dvh;
	background: var(--white);

	@media screen and (min-width: $desktop) {
		display: grid;
		grid-template-columns: clamp(27rem, 40vw, 38rem) minmax(0, 1fr);
	}
}

.dark .auth {
	--auth-link: hsl(217, 98%, 70%);
}

.auth__stage {
	// The stage follows the form in the DOM but leads visually when stacked.
	order: -1;
	flex: none;

	@media screen and (min-width: $desktop) {
		order: 0;
		position: sticky;
		inset-block-start: 0;
		block-size: 100vh;
		block-size: 100dvh;
	}
}

.auth__panel {
	flex: 1;
	display: flex;
	padding: 1.5rem;

	@media screen and (min-width: $desktop) {
		padding: 2rem clamp(2rem, 4vw, 4rem);
	}
}

.auth__inner {
	display: flex;
	flex-direction: column;
	inline-size: 100%;
	max-inline-size: 24rem;
	margin-inline: auto;
}

.auth__header {
	:deep(.logo) {
		block-size: 2.5rem;
	}
}

.auth__main {
	margin-block: auto;
	padding-block: 2rem;
	animation: auth-rise .5s cubic-bezier(.2, .7, .2, 1) backwards;

	@media screen and (min-width: $desktop) {
		padding-block: 3rem;
	}

	:deep(a:not(.button)) {
		color: var(--auth-link);

		&:hover {
			text-decoration: underline;
		}
	}

	:deep(.field:not(:last-child)) {
		margin-block-end: 1.125rem;
	}

	:deep(.label) {
		font-size: .875rem;
		font-weight: 600;

		&:not(:last-child) {
			margin-block-end: .375rem;
		}
	}

	:deep(.input) {
		block-size: 3rem;
		padding-inline: 1rem;
		border-color: var(--grey-300);
		border-radius: var(--auth-radius);
		font-size: 1rem;

		&:hover {
			border-color: var(--grey-400);
		}

		&:focus {
			border-color: var(--primary);
			box-shadow: 0 0 0 4px hsla(var(--primary-hsl), .18);
		}

		&[aria-invalid='true'] {
			border-color: var(--danger);
		}

		&[aria-invalid='true']:focus {
			box-shadow: 0 0 0 4px hsla(var(--danger-h), var(--danger-s), var(--danger-l), .18);
		}
	}

	:deep(.help) {
		font-size: .8125rem;

		&.is-danger {
			color: var(--danger-text);
		}
	}

	:deep(.password-field) {
		.input {
			padding-inline-end: 3.25rem;
		}

		.password-field-type-toggle {
			inset-inline-end: .25rem;
			padding: .75rem;
			border-radius: .5rem;
			color: var(--grey-500);

			&:hover {
				color: var(--text-strong);
			}
		}
	}

	:deep(.button) {
		min-block-size: 3rem;
		padding: .5rem 1.25rem;
		border-radius: var(--auth-radius);
		font-size: 1rem;
		// Long labels wrap at this column width; the base button's line-height of 1 makes the lines touch.
		line-height: 1.25;
		text-transform: none;

		&.is-primary {
			background-color: var(--auth-accent);
			box-shadow: 0 .75rem 1.5rem -.75rem hsla(219, 92%, 47%, .7);

			&:hover {
				background-color: var(--auth-accent-hover);
			}
		}

		&.is-outlined {
			border: 1px solid var(--grey-300);
			box-shadow: none;

			&:hover {
				border-color: var(--grey-400);
				background-color: var(--grey-100);
				color: var(--grey-900);
			}
		}
	}

	:deep(.message-wrapper),
	:deep(.message) {
		border-radius: var(--auth-radius);
	}
}

.auth__intro {
	margin-block-end: 2rem;
}

.auth__title {
	font-size: clamp(2rem, 1.4rem + 2vw, 2.75rem);
	// The global heading reset forces 400 with !important.
	font-weight: 700 !important;
	line-height: 1.1;
	letter-spacing: -.025em;
	color: var(--text-strong);
	text-wrap: balance;
}

.auth__lead {
	margin-block-start: .625rem;
	font-size: 1.0625rem;
	color: var(--text-muted);
}

.auth__footer {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-end;
	justify-content: space-between;
	gap: .5rem 1.5rem;
	font-size: .8125rem;
	color: var(--text-muted);

	:deep(.api-config) {
		margin: 0;

		// The url form needs the full row once it is opened.
		&:has(.field) {
			flex: 1 1 100%;
		}
	}

	:deep(.api-url-info) {
		font-size: inherit;
		text-align: start;
	}

	:deep(.legal-links) {
		margin-block-start: 0;
		margin-inline-start: auto;
		font-size: inherit;

		a {
			color: var(--text-muted);
			text-decoration: underline;
		}
	}
}

@keyframes auth-rise {
	from {
		transform: translateY(.75rem);
		opacity: 0;
	}
}

@media (prefers-reduced-motion: reduce) {
	.auth__main {
		animation: none;
	}
}
</style>

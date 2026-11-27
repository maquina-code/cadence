<template>
	<div class="notifications">
		<slot
			name="trigger"
			toggle-open="() => showNotifications = !showNotifications"
			:has-unread-notifications="unreadNotifications > 0"
		>
			<BaseButton
				class="trigger-button"
				:aria-expanded="showNotifications"
				@click.stop="showNotifications = !showNotifications"
			>
				<span class="is-sr-only">{{ $t('notification.title') }}</span>
				<span
					v-if="unreadNotifications > 0"
					class="unread-indicator"
				/>
				<Icon icon="bell" />
			</BaseButton>
		</slot>

		<CustomTransition name="fade">
			<div
				v-if="showNotifications"
				ref="popup"
				class="notifications-list"
			>
				<div class="head">
					<span>{{ $t('notification.title') }}</span>
					<div class="actions">
						<BaseButton
							v-if="notifications.length > 0"
							v-tooltip="$t('notification.clearAll')"
							class="action-link"
							:aria-label="$t('notification.clearAll')"
							@click="clearAll"
						>
							<Icon icon="check-double" />
						</BaseButton>
						<BaseButton
							v-tooltip="$t('notification.subscribeFeed')"
							class="action-link"
							:to="{name: 'user.settings.feeds'}"
							@click="showNotifications = false"
						>
							<span class="is-sr-only">{{ $t('notification.subscribeFeed') }}</span>
							<Icon icon="rss" />
						</BaseButton>
					</div>
				</div>
				<div
					v-for="n in notifications"
					:key="n.id"
					class="single-notification"
					:class="{'is-clickable': n.route, 'is-unread': !n.read}"
					:role="n.route ? 'link' : undefined"
					:tabindex="n.route ? 0 : undefined"
					@click="to(n)"
					@keydown.enter.self="to(n)"
				>
					<div
						class="read-indicator"
						:class="{'read': n.read}"
					>
						<span class="is-sr-only">{{ n.read ? $t('notification.read') : $t('notification.unread') }}</span>
					</div>
					<User
						v-if="n.doer"
						:user="n.doer"
						:show-username="false"
						:avatar-size="32"
					/>
					<span
						v-else
						class="notification-icon"
						aria-hidden="true"
					>
						<Icon icon="bell" />
					</span>
					<div class="detail">
						<div>
							<span
								v-if="n.doer"
								class="has-text-weight-bold mie-1"
							>
								{{ n.doerName }}
							</span>
							{{ n.text }}
						</div>
						<span
							v-tooltip="formatDateLong(n.created)"
							class="created"
						>
							{{ formatDisplayDate(n.created) }}
						</span>
					</div>
				</div>
				<XButton
					v-if="inbox.hasNextPage.value"
					variant="tertiary"
					class="notifications-action"
					:loading="inbox.isFetchingNextPage.value"
					@click="inbox.fetchNextPage()"
				>
					{{ $t('notification.loadMore') }}
				</XButton>
				<XButton
					v-if="notifications.length > 0 && unreadNotifications > 0"
					variant="tertiary"
					class="notifications-action"
					@click="markAllRead"
				>
					{{ $t('notification.markAllRead') }}
				</XButton>
				<p
					v-if="notifications.length === 0"
					class="nothing"
				>
					<span
						class="notification-icon"
						aria-hidden="true"
					>
						<Icon icon="bell" />
					</span>
					{{ $t('notification.none') }}<br>
					<span class="explainer">
						{{ $t('notification.explainer') }}
					</span>
				</p>
			</div>
		</CustomTransition>
	</div>
</template>

<script lang="ts" setup>
import {computed, onMounted, onUnmounted, ref} from 'vue'
import {useRouter, isNavigationFailure, NavigationFailureType} from 'vue-router'
import {useInfiniteQuery} from '@tanstack/vue-query'
import {
	notificationsQuery,
	useMarkNotificationReadMutation,
	useMarkAllNotificationsReadMutation,
	useClearNotificationsMutation,
} from '@/client/queries/notifications'
import {notificationDoer, notificationRoute, notificationText} from '@/helpers/notification'
import {parseDateOrNull} from '@/helpers/parseDateOrNull'
import BaseButton from '@/components/base/BaseButton.vue'
import CustomTransition from '@/components/misc/CustomTransition.vue'
import User from '@/components/misc/User.vue'
import {closeWhenClickedOutside} from '@/helpers/closeWhenClickedOutside'
import {formatDateLong, formatDisplayDate} from '@/helpers/time/formatDate'
import {getDisplayName} from '@/helpers/user'
import {useAuthStore} from '@/stores/auth'
import {useWebSocket} from '@/composables/useWebSocket'
import XButton from '@/components/input/Button.vue'

const {authenticated, isAwaitingFirstConnection} = useWebSocket()
const authStore = useAuthStore()
const router = useRouter()
const inbox = useInfiniteQuery(computed(() => ({
	...notificationsQuery(),
	// A fetch before the socket subscribes would be refetched by the subscribe sweep.
	enabled: !isAwaitingFirstConnection(),
	refetchInterval: authenticated.value ? false : 10_000,
})))
const readMutation = useMarkNotificationReadMutation()
const readAllMutation = useMarkAllNotificationsReadMutation()
const clearMutation = useClearNotificationsMutation()
// A notification arriving between page loads shifts the offsets and repeats a row on the next page.
const loadedNotifications = computed(() => [...new Map((inbox.data.value?.pages ?? [])
	.flatMap(page => page.items)
	.map(n => [n.id, n] as const)).values()])
const notifications = computed(() => loadedNotifications.value.flatMap(n => {
	if (!n.name || !n.id) return []
	const doer = notificationDoer(n)
	return [{
		id: n.id,
		created: n.created,
		doer,
		doerName: getDisplayName(doer),
		text: notificationText(n, authStore.info),
		route: notificationRoute(n),
		read: parseDateOrNull(n.read_at) !== null,
	}]
}))
type NotificationRow = typeof notifications.value[number]
const unreadNotifications = computed(() => notifications.value.filter(n => !n.read).length)
const showNotifications = ref(false)
const popup = ref<HTMLElement | null>(null)

onMounted(() => document.addEventListener('click', hidePopup))
onUnmounted(() => document.removeEventListener('click', hidePopup))

function hidePopup(e: MouseEvent) {
	if (showNotifications.value && popup.value !== null) {
		closeWhenClickedOutside(e, popup.value, () => showNotifications.value = false)
	}
}

async function to(n: NotificationRow) {
	if (!n.route) return
	readMutation.mutate(n.id)
	showNotifications.value = false
	const failure = await router.push(n.route)
	if (isNavigationFailure(failure, NavigationFailureType.duplicated)) router.go(0)
}

function markAllRead() { readAllMutation.mutate() }
function clearAll() { clearMutation.mutate() }
</script>

<style lang="scss" scoped>
.notifications {
	display: flex;

	.trigger-button {
		inline-size: 100%;
		position: relative;
	}

	.unread-indicator {
		position: absolute;
		inset-block-start: 1rem;
		inset-inline-end: .5rem;
		inline-size: .75rem;
		block-size: .75rem;

		background: var(--primary);
		border-radius: 100%;
		border: 2px solid var(--white);
	}
}

.notifications-list {
	position: absolute;
	inset-inline-end: 1rem;
	inset-block-start: calc(100% + .5rem);
	inline-size: 24rem;
	max-inline-size: calc(100vw - 2rem);
	max-block-size: min(32rem, calc(100dvh - #{$navbar-height} - 1.5rem));
	overflow-y: auto;

	background: var(--white);
	border: 1px solid var(--card-border-color);
	border-radius: $radius-large;
	box-shadow: var(--shadow-lg);
	font-size: .875rem;
	color: var(--text);
}

// Stays in view while the list scrolls under it.
.head {
	position: sticky;
	inset-block-start: 0;
	z-index: 1;
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: .625rem .625rem .625rem 1rem;
	border-block-end: 1px solid var(--card-border-color);
	background: var(--white);
	font-family: $vikunja-font;
	font-size: 1rem;
	font-weight: 700;
	color: var(--text-strong);

	.actions {
		display: flex;
		align-items: center;
		gap: .125rem;
	}

	.action-link {
		display: flex;
		align-items: center;
		justify-content: center;
		inline-size: 2rem;
		block-size: 2rem;
		border-radius: $radius;
		font-size: .875rem;
		color: var(--grey-500);
		transition: background-color $transition, color $transition;

		&:hover,
		&:focus-visible {
			background: var(--grey-100);
			color: var(--text-strong);
		}
	}
}

.single-notification {
	display: flex;
	align-items: flex-start;
	gap: .625rem;
	padding: .75rem 1rem .75rem .5rem;
	transition: background-color $transition;

	& + & {
		border-block-start: 1px solid var(--grey-100);
	}

	&.is-clickable {
		cursor: pointer;
	}

	&:hover {
		background: var(--grey-100);
	}

	// A tint as well as the dot: the dot alone is easy to miss in a long list.
	&.is-unread {
		background: hsla(var(--primary-hsl), .06);

		&:hover {
			background: hsla(var(--primary-hsl), .11);
		}
	}

	.read-indicator {
		flex: none;
		inline-size: .5rem;
		block-size: .5rem;
		// Centers the dot on the 2rem avatar next to it.
		margin-block-start: .75rem;
		border-radius: 100%;
		background: var(--primary);

		&.read {
			background: transparent;
		}
	}

	.user {
		flex: none;
		inline-size: auto;
		margin: 0;

		:deep(.avatar-wrapper) {
			margin-inline-end: 0;
		}
	}

	.detail {
		min-inline-size: 0;
		line-height: 1.4;
	}

	.created {
		display: block;
		margin-block-start: .125rem;
		font-size: .75rem;
		color: var(--text-muted);
	}

	a {
		color: var(--grey-800);
	}
}

// Stands in for the avatar on notifications nobody triggered, like reminders.
.notification-icon {
	flex: none;
	display: grid;
	place-items: center;
	inline-size: 2rem;
	block-size: 2rem;
	border-radius: 100%;
	background: var(--grey-200);
	font-size: .875rem;
	color: var(--grey-500);
}

.notifications-action {
	display: flex;
	inline-size: calc(100% - 1rem);
	margin: .5rem .5rem 0;

	&:last-child {
		margin-block-end: .5rem;
	}
}

.nothing {
	padding: 2rem 1.5rem;
	text-align: center;
	color: var(--text-muted);

	.notification-icon {
		margin: 0 auto .75rem;
	}

	.explainer {
		display: block;
		margin-block-start: .375rem;
		font-size: .8125rem;
	}
}
</style>

<template>
	<div class="stage">
		<div class="stage__copy">
			<p class="stage__tagline">
				{{ $t('misc.authTagline') }}
			</p>
			<p class="stage__sub">
				{{ $t('misc.authTaglineSub') }}
			</p>
		</div>

		<div
			class="roll"
			aria-hidden="true"
		>
			<p class="roll__today">
				<span class="roll__pulse" />
				{{ today }}
			</p>
			<div class="roll__timeline">
				<div
					v-for="layer in LAYERS"
					:key="layer"
					class="roll__layer"
					:class="`is-${layer}`"
				>
					<div class="roll__days">
						<span
							v-for="(day, index) in days"
							:key="index"
							class="roll__day"
						>{{ day }}</span>
					</div>
					<div class="roll__tracks">
						<div
							v-for="(track, trackIndex) in TRACKS"
							:key="trackIndex"
							class="roll__track"
						>
							<span
								v-for="bar in track"
								:key="bar.start"
								class="roll__bar"
								:class="{'is-accent': bar.accent}"
								:style="{
									'--start': bar.start,
									'--length': bar.length,
								}"
							>
								<span class="roll__bar-title" />
								<span class="roll__bar-check">
									<svg viewBox="0 0 16 16">
										<path d="M4.4 8.4l2.4 2.4 4.8-5.4" />
									</svg>
								</span>
							</span>
						</div>
					</div>
				</div>
				<div class="roll__playhead" />
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import {computed} from 'vue'
import {useI18n} from 'vue-i18n'

interface Bar {
	start: number
	length: number
	accent: boolean
}

const DAY_COUNT = 7

// The roll is drawn twice: `played` sits on top of `base` and is uncovered by the playhead.
const LAYERS = [
	'base',
	'played',
] as const

function task(start: number, length: number, accent = false): Bar {
	return {
		start,
		length,
		accent,
	}
}

// Positions and lengths are in days, counted from today.
const TRACKS: Bar[][] = [
	[
		task(0.15, 1.7),
		task(2.5, 1.35),
		task(4.6, 2.1),
	],
	[
		task(0.9, 2.3, true),
		task(3.9, 1.5),
		task(5.9, 0.95),
	],
	[
		task(0.15, 1),
		task(1.7, 2.6),
		task(4.9, 1.2),
	],
	[
		task(1.2, 1.5),
		task(3.3, 2.4),
		task(6.05, 0.8),
	],
	[
		task(0.15, 2.4),
		task(3.1, 1.1),
		task(4.7, 1.9, true),
	],
]

const {locale} = useI18n({useScope: 'global'})
const now = new Date()

const today = computed(() => new Intl.DateTimeFormat(locale.value, {
	weekday: 'long',
	day: 'numeric',
	month: 'long',
}).format(now))

const days = computed(() => {
	const formatter = new Intl.DateTimeFormat(locale.value, {weekday: 'short'})
	return Array.from({length: DAY_COUNT}, (_, offset) => {
		const day = new Date(now)
		day.setDate(now.getDate() + offset)
		// Some locales abbreviate with a trailing dot ("seg."), which reads as noise in a column header.
		return formatter.format(day).replace(/\.$/, '')
	})
})
</script>

<style lang="scss" scoped>
.stage {
	// The stage keeps its own palette in light and dark mode, so it deliberately bypasses the theme tokens.
	--stage-from: hsl(219, 92%, 47%);
	--stage-via: hsl(226, 84%, 36%);
	--stage-to: hsl(236, 70%, 20%);
	--stage-ink: hsl(0, 0%, 100%);
	--stage-accent: hsl(40, 100%, 60%);
	--stage-accent-ink: hsl(232, 70%, 18%);

	// One beat is one day under the playhead; the loop is seven days of travel plus one beat of rest.
	--roll-beat: 1.4s;
	--roll-loop: calc(var(--roll-beat) * 8);
	--roll-days: 7;
	--roll-bar-size: 1.375rem;
	--roll-ruler-size: 0rem;

	position: relative;
	display: flex;
	flex-direction: column;
	justify-content: center;
	overflow: hidden;
	color: var(--stage-ink);
	background:
		radial-gradient(44rem 30rem at 100% 0%, hsla(200, 100%, 60%, .38), transparent 70%),
		linear-gradient(160deg, var(--stage-from), var(--stage-via) 48%, var(--stage-to));

	@media screen and (min-width: $desktop) {
		--roll-bar-size: clamp(1.625rem, 4.4vh, 2.25rem);
		--roll-ruler-size: 1.75rem;

		gap: clamp(1.75rem, 6vh, 4rem);
		padding: clamp(2rem, 5vw, 4.5rem);
	}
}

.dark .stage {
	--stage-from: hsl(221, 88%, 40%);
	--stage-via: hsl(228, 78%, 28%);
	--stage-to: hsl(238, 68%, 14%);
}

.stage__copy {
	display: none;

	@media screen and (min-width: $desktop) {
		display: block;
		animation: stage-rise .7s cubic-bezier(.2, .7, .2, 1) .1s backwards;
	}
}

.stage__tagline {
	// 11ch breaks the line after the verb in both shipped languages.
	max-inline-size: 11ch;
	font-family: $vikunja-font;
	font-size: clamp(2.25rem, min(4.4vw, 8vh), 4.5rem);
	font-weight: 700;
	line-height: 1.02;
	letter-spacing: -.03em;
	text-wrap: balance;
}

.stage__sub {
	max-inline-size: 28ch;
	margin-block-start: 1.25rem;
	font-size: clamp(1rem, 1.3vw, 1.25rem);
	line-height: 1.5;
	color: hsla(0, 0%, 100%, .88);
}

.roll {
	inline-size: 100%;
	// Time runs left to right on the roll whatever the reading direction is.
	direction: ltr;

	@media screen and (min-width: $desktop) {
		max-inline-size: 46rem;
		padding: 1.25rem 1.5rem 1.5rem;
		border: 1px solid hsla(0, 0%, 100%, .16);
		border-radius: 1.25rem;
		background: hsla(232, 80%, 14%, .34);
		box-shadow: 0 2rem 4rem -1.5rem hsla(236, 80%, 10%, .6);
		animation: stage-rise .7s cubic-bezier(.2, .7, .2, 1) .2s backwards;
	}
}

.roll__today {
	display: none;
	align-items: center;
	gap: .625rem;
	margin-block-end: 1rem;
	font-size: .75rem;
	font-weight: 700;
	letter-spacing: .1em;
	text-transform: uppercase;
	color: hsla(0, 0%, 100%, .85);

	@media screen and (min-width: $desktop) {
		display: flex;
	}
}

.roll__pulse {
	position: relative;
	flex: none;
	inline-size: .5rem;
	block-size: .5rem;
	border-radius: 50%;
	background: var(--stage-accent);

	&::after {
		content: '';
		position: absolute;
		inset: 0;
		border-radius: 50%;
		background: var(--stage-accent);
		animation: roll-pulse var(--roll-beat) ease-out infinite;
	}
}

.roll__timeline {
	position: relative;
}

.roll__layer.is-played {
	position: absolute;
	inset: 0;
	animation: roll-reveal var(--roll-loop) linear infinite;
}

.roll__days {
	display: none;
	grid-template-columns: repeat(var(--roll-days), 1fr);
	block-size: var(--roll-ruler-size);

	@media screen and (min-width: $desktop) {
		display: grid;
	}
}

.roll__day {
	overflow: hidden;
	padding-inline-start: .5rem;
	font-size: .6875rem;
	font-weight: 700;
	letter-spacing: .1em;
	text-transform: uppercase;
	white-space: nowrap;
	color: hsla(0, 0%, 100%, .55);

	.is-played & {
		color: var(--stage-ink);
	}
}

.roll__tracks {
	display: grid;
	gap: .4rem;
	padding-block: .75rem;
	background: repeating-linear-gradient(
		to right,
		hsla(0, 0%, 100%, .12) 0 1px,
		transparent 1px calc(100% / var(--roll-days))
	);

	.is-played & {
		background: none;
	}

	@media screen and (min-width: $desktop) {
		gap: .5rem;
		padding-block: .625rem 0;
		border-block-start: 1px solid hsla(0, 0%, 100%, .12);

		.is-played & {
			border-block-start-color: transparent;
		}
	}
}

.roll__track {
	position: relative;
	block-size: var(--roll-bar-size);

	// The mobile ribbon only has room for three tracks.
	&:nth-child(n + 4) {
		display: none;
	}

	@media screen and (min-width: $desktop) {
		&:nth-child(n + 4) {
			display: block;
		}
	}

	@media screen and (min-width: $desktop) and (height <= 40rem) {
		&:nth-child(n + 4) {
			display: none;
		}
	}
}

.roll__bar {
	position: absolute;
	inset-block: 0;
	inset-inline-start: calc(var(--start) / var(--roll-days) * 100%);
	inline-size: calc(var(--length) / var(--roll-days) * 100%);
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: .375rem;
	padding-inline: .625rem .3rem;
	border-radius: calc(var(--roll-bar-size) * .32);
	background: hsla(0, 0%, 100%, .12);
	box-shadow: inset 0 0 0 1px hsla(0, 0%, 100%, .2);

	.is-played & {
		background: var(--stage-ink);
		box-shadow: 0 .5rem 1.25rem -.5rem hsla(236, 80%, 10%, .55);
	}

	.is-played &.is-accent {
		background: var(--stage-accent);
	}
}

.roll__bar-title {
	flex: 0 1 55%;
	min-inline-size: 0;
	block-size: .375rem;
	border-radius: 1rem;
	background: hsla(0, 0%, 100%, .34);

	.is-played & {
		background: hsla(222, 80%, 30%, .26);
	}

	.is-played .is-accent & {
		background: hsla(232, 70%, 18%, .3);
	}
}

.roll__bar-check {
	flex: none;
	display: grid;
	place-items: center;
	inline-size: calc(var(--roll-bar-size) * .62);
	block-size: calc(var(--roll-bar-size) * .62);
	border: 1.5px solid hsla(0, 0%, 100%, .5);
	border-radius: 50%;

	svg {
		inline-size: 100%;
		block-size: 100%;
		fill: none;
		stroke: transparent;
		stroke-width: 2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.is-played & {
		border-color: transparent;
		background: var(--stage-from);

		svg {
			stroke: var(--stage-ink);
		}
	}

	.is-played .is-accent & {
		background: var(--stage-accent-ink);
	}
}

.roll__playhead {
	position: absolute;
	inset: 0;
	pointer-events: none;
	animation: roll-playhead var(--roll-loop) linear infinite;

	&::before,
	&::after {
		content: '';
		position: absolute;
		background: var(--stage-accent);
	}

	// Needle: starts below the day ruler so it never crosses the labels.
	&::before {
		inset-block: var(--roll-ruler-size) 0;
		inset-inline-start: -1px;
		inline-size: 2px;
		box-shadow: 0 0 .75rem hsla(40, 100%, 60%, .8);
	}

	// Cap
	&::after {
		inset-block-start: max(0rem, calc(var(--roll-ruler-size) - .3125rem));
		inset-inline-start: -.3125rem;
		inline-size: .625rem;
		block-size: .625rem;
		border-radius: 50%;
	}
}

@keyframes roll-reveal {
	0% {
		clip-path: inset(0 100% 0 0);
		opacity: 1;
	}

	87.5%,
	95% {
		clip-path: inset(0 0 0 0);
		opacity: 1;
	}

	100% {
		clip-path: inset(0 0 0 0);
		opacity: 0;
	}
}

@keyframes roll-playhead {
	0% {
		transform: translateX(0);
		opacity: 0;
	}

	3% {
		opacity: 1;
	}

	87.5% {
		transform: translateX(100%);
		opacity: 1;
	}

	92%,
	100% {
		transform: translateX(100%);
		opacity: 0;
	}
}

@keyframes roll-pulse {
	from {
		transform: scale(1);
		opacity: .7;
	}

	to {
		transform: scale(3.2);
		opacity: 0;
	}
}

@keyframes stage-rise {
	from {
		transform: translateY(1rem);
		opacity: 0;
	}
}

@media (prefers-reduced-motion: reduce) {
	.stage__copy,
	.roll {
		animation: none;
	}

	// A still frame mid-week instead of the sweep.
	.roll__layer.is-played {
		clip-path: inset(0 45% 0 0);
		animation: none;
	}

	.roll__playhead {
		transform: translateX(55%);
		animation: none;
	}

	.roll__pulse::after {
		animation: none;
		opacity: 0;
	}
}
</style>

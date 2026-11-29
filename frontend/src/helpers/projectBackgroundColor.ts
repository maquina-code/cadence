// Solid-colour project backgrounds. The API stores a single hex colour; the
// gradient that keeps it from looking flat is drawn from it here, so every
// client can render the same colour its own way.

export const BACKGROUND_COLORS = [
	{name: 'blue', color: '0c66e4'},
	{name: 'sky', color: '0a85c2'},
	{name: 'teal', color: '1d7f8c'},
	{name: 'green', color: '1f845a'},
	{name: 'lime', color: '5b7f24'},
	{name: 'yellow', color: 'b38600'},
	{name: 'orange', color: 'c25100'},
	{name: 'red', color: 'c9372c'},
	{name: 'pink', color: 'ae2e6f'},
	{name: 'purple', color: '6e5dc6'},
	{name: 'slate', color: '505f79'},
] as const

export type BackgroundColorName = typeof BACKGROUND_COLORS[number]['name']

const HEX_COLOR = /^[0-9a-f]{6}$/

// '' unless the value is six hex digits; never let anything else reach a style.
export function normalizeBackgroundColor(value: string | null | undefined): string {
	const color = (value ?? '').trim().replace(/^#/, '').toLowerCase()
	return HEX_COLOR.test(color) ? color : ''
}

type Hsl = {h: number, s: number, l: number}

function hexToHsl(color: string): Hsl {
	const r = parseInt(color.slice(0, 2), 16) / 255
	const g = parseInt(color.slice(2, 4), 16) / 255
	const b = parseInt(color.slice(4, 6), 16) / 255
	const max = Math.max(r, g, b)
	const min = Math.min(r, g, b)
	const l = (max + min) / 2
	const delta = max - min
	if (delta === 0) {
		return {h: 0, s: 0, l: l * 100}
	}

	const s = delta / (1 - Math.abs(2 * l - 1))
	let h: number
	if (max === r) {
		h = ((g - b) / delta) % 6
	} else if (max === g) {
		h = (b - r) / delta + 2
	} else {
		h = (r - g) / delta + 4
	}
	return {h: h * 60, s: s * 100, l: l * 100}
}

function clamp(value: number, min: number, max: number) {
	return Math.min(max, Math.max(min, value))
}

function hsl({h, s, l}: Hsl, alpha?: number): string {
	const hue = Math.round(((h % 360) + 360) % 360)
	const channels = `${hue}deg ${Math.round(clamp(s, 0, 100))}% ${Math.round(clamp(l, 0, 100))}%`
	return alpha === undefined ? `hsl(${channels})` : `hsl(${channels} / ${alpha})`
}

// A diagonal run from a lighter, slightly cooler tone to a deeper, slightly
// warmer one, with a soft glow in the top corner: still clearly one colour.
export function backgroundColorGradient(color: string): string {
	const normalized = normalizeBackgroundColor(color)
	if (normalized === '') {
		return ''
	}

	const base = hexToHsl(normalized)
	const light = {h: base.h - 8, s: base.s, l: Math.min(base.l + 12, 90)}
	const deep = {h: base.h + 10, s: Math.min(base.s + 6, 100), l: Math.max(base.l - 14, 6)}
	const glow = {h: base.h, s: base.s, l: Math.min(base.l + 24, 94)}

	return [
		`radial-gradient(circle at 12% 8%, ${hsl(glow, 0.45)} 0%, ${hsl(glow, 0)} 50%)`,
		`linear-gradient(135deg, ${hsl(light)} 0%, ${hsl(base)} 50%, ${hsl(deep)} 100%)`,
	].join(', ')
}

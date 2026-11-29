import {describe, expect, it} from 'vitest'

import {BACKGROUND_COLORS, backgroundColorGradient, normalizeBackgroundColor} from './projectBackgroundColor'

describe('normalizeBackgroundColor', () => {
	it.each([
		['0c66e4', '0c66e4'],
		['#0C66E4', '0c66e4'],
		[' 1f845a ', '1f845a'],
	])('accepts %j', (input, expected) => {
		expect(normalizeBackgroundColor(input)).toBe(expected)
	})

	it.each([
		[''],
		['#fff'],
		['0c66e4ff'],
		['red'],
		['0c66e4); background: url(https://example.com/x'],
		[null],
		[undefined],
	])('rejects %j', input => {
		expect(normalizeBackgroundColor(input)).toBe('')
	})
})

describe('backgroundColorGradient', () => {
	it('draws a lighter-to-deeper diagonal of the colour with a glow on top', () => {
		// 0c66e4 is hsl(215deg 90% 47%).
		expect(backgroundColorGradient('0c66e4')).toBe(
			'radial-gradient(circle at 12% 8%, hsl(215deg 90% 71% / 0.45) 0%, hsl(215deg 90% 71% / 0) 50%), ' +
			'linear-gradient(135deg, hsl(207deg 90% 59%) 0%, hsl(215deg 90% 47%) 50%, hsl(225deg 96% 33%) 100%)',
		)
	})

	it('keeps a grey grey', () => {
		expect(backgroundColorGradient('808080')).toContain('hsl(0deg 0% 50%) 50%')
	})

	it('wraps the hue around red', () => {
		// ff0000 sits at 0deg, so the lighter stop lands at 352deg instead of -8deg.
		expect(backgroundColorGradient('ff0000')).toContain('hsl(352deg 100% 62%) 0%')
	})

	it('draws nothing for an invalid colour', () => {
		expect(backgroundColorGradient('nope')).toBe('')
	})

	it('only ships valid palette colours', () => {
		for (const {color} of BACKGROUND_COLORS) {
			expect(normalizeBackgroundColor(color)).toBe(color)
		}
	})
})

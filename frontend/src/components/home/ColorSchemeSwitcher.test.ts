import {defineComponent, h, ref} from 'vue'
import {flushPromises, mount} from '@vue/test-utils'
import {beforeEach, describe, expect, it, vi} from 'vitest'
import type {BasicColorSchema} from '@vueuse/core'

const state = vi.hoisted(() => ({
	scheme: undefined as unknown as import('vue').Ref<BasicColorSchema>,
	session: {id: 1, type: 1} as {id: number, type: number} | null,
	mutateAsync: vi.fn(),
	close: vi.fn(),
}))

vi.mock('@/composables/useColorScheme', () => ({
	useColorScheme: () => ({store: state.scheme}),
}))
vi.mock('@/client/queries/account', () => ({
	useUpdateFrontendSettingsMutation: () => ({mutateAsync: state.mutateAsync}),
}))
vi.mock('@/stores/auth', () => ({
	useAuthStore: () => ({get session() { return state.session }}),
}))
vi.mock('vue-i18n', async importOriginal => ({
	...await importOriginal<typeof import('vue-i18n')>(),
	useI18n: () => ({
		t: (key: string, params?: Record<string, string>) => params ? `${key}(${Object.values(params).join(',')})` : key,
	}),
}))

import ColorSchemeSwitcher from './ColorSchemeSwitcher.vue'

const DropdownStub = defineComponent({
	setup(_, {slots}) {
		return () => h('div', [
			slots.trigger?.({toggleOpen: () => {}, open: false, close: state.close}),
			slots.default?.({close: state.close}),
		])
	},
})
const DropdownItemStub = defineComponent({
	props: {icon: {type: [String, Array], default: undefined}},
	emits: ['click'],
	template: '<button class="item" @click="$emit(\'click\')"><slot /></button>',
})
const BaseButtonStub = defineComponent({template: '<button class="trigger"><slot /></button>'})
const IconStub = defineComponent({
	props: {icon: {type: [String, Array], required: true}},
	template: '<i :data-icon="JSON.stringify(icon)" />',
})

function mountSwitcher() {
	return mount(ColorSchemeSwitcher, {
		global: {
			stubs: {
				Dropdown: DropdownStub,
				DropdownItem: DropdownItemStub,
				BaseButton: BaseButtonStub,
				Icon: IconStub,
			},
		},
	})
}

function option(wrapper: ReturnType<typeof mountSwitcher>, label: string) {
	const item = wrapper.findAll('button.item').find(button => button.text() === label)
	if (!item) throw new Error(`no option ${label}`)
	return item
}

describe('ColorSchemeSwitcher', () => {
	beforeEach(() => {
		state.scheme = ref<BasicColorSchema>('light')
		state.session = {id: 1, type: 1}
		state.mutateAsync.mockReset().mockResolvedValue({})
		state.close.mockReset()
	})

	it('names the current scheme on the trigger', () => {
		state.scheme.value = 'dark'
		const wrapper = mountSwitcher()

		const trigger = wrapper.find('button.trigger')
		expect(trigger.attributes('aria-label')).toBe('navigation.colorScheme(user.settings.appearance.colorScheme.dark)')
		expect(trigger.attributes('title')).toBe('navigation.colorScheme(user.settings.appearance.colorScheme.dark)')
	})

	it('falls back to the system scheme for an unknown setting', () => {
		state.scheme.value = 'sepia' as BasicColorSchema
		const wrapper = mountSwitcher()

		expect(wrapper.find('button.trigger').attributes('aria-label'))
			.toBe('navigation.colorScheme(user.settings.appearance.colorScheme.system)')
		expect(wrapper.findAll('button.item').map(item => item.attributes('aria-pressed'))).toEqual(['false', 'false', 'true'])
	})

	it('lists light, dark and system and marks the current one', () => {
		const wrapper = mountSwitcher()

		const items = wrapper.findAll('button.item')
		expect(items.map(item => item.text())).toEqual([
			'user.settings.appearance.colorScheme.light',
			'user.settings.appearance.colorScheme.dark',
			'user.settings.appearance.colorScheme.system',
		])
		expect(items.map(item => item.attributes('aria-pressed'))).toEqual(['true', 'false', 'false'])
	})

	it('saves the picked scheme to the account and closes the menu', async () => {
		const wrapper = mountSwitcher()

		await option(wrapper, 'user.settings.appearance.colorScheme.dark').trigger('click')
		await flushPromises()

		expect(state.close).toHaveBeenCalled()
		expect(state.mutateAsync).toHaveBeenCalledWith({
			id: 1,
			type: 1,
			frontendSettings: {color_schema: 'dark'},
		})
	})

	it('does not save the scheme that is already set', async () => {
		const wrapper = mountSwitcher()

		await option(wrapper, 'user.settings.appearance.colorScheme.light').trigger('click')
		await flushPromises()

		expect(state.close).toHaveBeenCalled()
		expect(state.mutateAsync).not.toHaveBeenCalled()
	})

	it('swallows a failed save, which the mutation already reports', async () => {
		state.mutateAsync.mockRejectedValue(new Error('offline'))
		const wrapper = mountSwitcher()

		await option(wrapper, 'user.settings.appearance.colorScheme.system').trigger('click')
		await flushPromises()

		expect(state.mutateAsync).toHaveBeenCalledOnce()
	})
})

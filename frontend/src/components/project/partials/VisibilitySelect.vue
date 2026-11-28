<script lang="ts" setup>
import {computed, useId} from 'vue'

const props = withDefaults(defineProps<{
	canShare: boolean
	disabled?: boolean
}>(), {
	disabled: false,
})

const isPrivate = defineModel<boolean>({required: true})
const id = useId()

const value = computed({
	get: () => isPrivate.value ? 'private' : 'shared',
	set: (v: string) => {
		isPrivate.value = v === 'private'
	},
})
</script>

<template>
	<div class="field visibility-select">
		<div class="visibility-select-row">
			<label
				class="label"
				:for="id"
			>
				{{ $t('project.visibility.label') }}
			</label>
			<div class="control">
				<div class="select">
					<select
						:id="id"
						v-model="value"
						:disabled="props.disabled"
					>
						<option
							value="shared"
							:disabled="!props.canShare"
						>
							{{ $t('project.visibility.shared') }}
						</option>
						<option value="private">
							{{ $t('project.visibility.private') }}
						</option>
					</select>
				</div>
			</div>
		</div>
		<p class="help">
			{{ isPrivate ? $t('project.visibility.privateHint') : $t('project.visibility.sharedHint') }}
		</p>
	</div>
</template>

<style lang="scss" scoped>
// The label sits beside the select: this goes into toolbars and form footers, not full-width forms.
.visibility-select-row {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: .25rem .75rem;

	.label {
		margin-block-end: 0;
	}
}
</style>

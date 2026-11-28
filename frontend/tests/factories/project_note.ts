import {Factory} from '../support/factory'

export class ProjectNoteFactory extends Factory {
	static table = 'project_notes'

	static factory() {
		const now = new Date()
		return {
			id: '{increment}',
			project_id: 1,
			title: 'A note',
			content: '',
			is_private: false,
			created_by_id: 1,
			created: now.toISOString(),
			updated: now.toISOString(),
		}
	}
}

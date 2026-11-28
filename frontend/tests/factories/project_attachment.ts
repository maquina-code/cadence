import {Factory} from '../support/factory'

export class ProjectAttachmentFactory extends Factory {
	static table = 'project_attachments'

	static factory() {
		return {
			id: '{increment}',
			project_id: 1,
			file_id: 1,
			is_private: false,
			created_by_id: 1,
			created: new Date().toISOString(),
		}
	}
}

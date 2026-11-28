import {test, expect} from '../../support/fixtures'
import {ProjectFactory} from '../../factories/project'
import {ProjectNoteFactory} from '../../factories/project_note'
import {ProjectAttachmentFactory} from '../../factories/project_attachment'
import {createProjects} from './prepareProjects'

test.describe('Project sections', () => {
	test('switches between tasks, notes and files on the main screen', async ({authenticatedPage: page}) => {
		await createProjects(1)
		await ProjectNoteFactory.create(1, {title: 'A note on the wall'})
		await ProjectAttachmentFactory.create(0)

		await page.goto('/projects/1')
		await expect(page).toHaveURL(/\/projects\/1\/1/)
		const sections = page.getByRole('navigation', {name: 'Project sections'})
		await expect(sections.getByRole('link', {name: 'Tasks'})).toHaveAttribute('aria-current', 'page')
		await expect(page.locator('.switch-view')).toBeVisible()

		// Leave the tasks on the third view (the table), to come back to it later.
		const tableView = page.locator('.switch-view-button').nth(2)
		await tableView.click()
		await expect(page).toHaveURL(/\/projects\/1\/3/)

		await sections.getByRole('link', {name: 'Notes'}).click()
		await expect(page).toHaveURL(/\/projects\/1\/notes$/)
		await expect(sections.getByRole('link', {name: 'Notes'})).toHaveAttribute('aria-current', 'page')
		await expect(sections.getByRole('link', {name: 'Tasks'})).not.toHaveAttribute('aria-current', 'page')
		// In the page itself, not in a dialog on top of it, and without the task views
		await expect(page.locator('#main-content .note-card', {hasText: 'A note on the wall'})).toBeVisible()
		await expect(page.locator('dialog[open]')).toHaveCount(0)
		await expect(page.locator('.switch-view')).toHaveCount(0)

		await sections.getByRole('link', {name: 'Files'}).click()
		await expect(page).toHaveURL(/\/projects\/1\/files$/)
		await expect(sections.getByRole('link', {name: 'Files'})).toHaveAttribute('aria-current', 'page')
		await expect(page.locator('#main-content').getByText('There are no files in this project yet.')).toBeVisible()
		await expect(page.locator('dialog[open]')).toHaveCount(0)

		// Tasks reopens the view the project was left on.
		await sections.getByRole('link', {name: 'Tasks'}).click()
		await expect(page).toHaveURL(/\/projects\/1\/3/)
		await expect(tableView).toHaveClass(/is-active/)
	})

	// A saved filter is a pseudo project: it lists tasks, but has no notes or files of its own.
	test('offers only the task views on a saved filter', async ({authenticatedPage: page, apiContext, userToken}) => {
		await createProjects(1)
		const filterResponse = await apiContext.put('filters', {
			headers: {'Authorization': `Bearer ${userToken}`},
			data: {
				title: 'Open tasks',
				filters: {
					filter: 'done = false',
					filter_include_nulls: false,
					s: '',
				},
			},
		})
		const filter = await filterResponse.json()

		await page.goto(`/projects/${filter.id * -1 - 1}`)

		await expect(page.locator('.project-title')).toContainText('Open tasks')
		await expect(page.locator('.switch-view')).toBeVisible()
		await expect(page.getByRole('navigation', {name: 'Project sections'})).toHaveCount(0)
	})
})

test.describe('Project notes', () => {
	test.beforeEach(async ({currentUser}) => {
		await ProjectFactory.create(1, {id: 1, owner_id: currentUser.id}, false)
		// Someone else's notes: the shared one shows, the private one never does.
		await ProjectNoteFactory.create(2, {
			title: i => i === 1 ? 'Shared by someone else' : 'Private of someone else',
			is_private: i => i === 2,
			created_by_id: 9999,
		})
	})

	test('creates a private note, edits it and deletes it', async ({authenticatedPage: page, apiContext, userToken}) => {
		await page.goto('/projects/1/notes')
		const wall = page.locator('#main-content .note-wall')
		await expect(wall.locator('.note-card', {hasText: 'Shared by someone else'})).toBeVisible()
		await expect(wall.locator('.note-card', {hasText: 'Private of someone else'})).toHaveCount(0)

		await page.getByTestId('project-notes-create').click()
		const composer = page.locator('.note-composer .note-form')
		await composer.getByLabel('Title').fill('My private note')
		await composer.getByLabel('Visible to').selectOption('private')
		const created = page.waitForResponse(r => r.url().includes('/projects/1/notes') && r.request().method() === 'POST')
		await composer.getByRole('button', {name: 'Save'}).click()
		expect((await created).status()).toBe(201)
		await expect(composer).toHaveCount(0)

		const note = wall.locator('.note-card', {hasText: 'My private note'})
		await expect(note).toBeVisible()
		await expect(note).toContainText('Only you')
		await page.reload()
		await expect(note).toBeVisible()

		const stored = await apiContext.get('/api/v2/projects/1/notes', {headers: {Authorization: `Bearer ${userToken}`}})
		const body = await stored.json()
		const mine = body.items.find((n: {title: string}) => n.title === 'My private note')
		expect(mine.is_private).toBe(true)

		// The note opens in its place on the wall.
		await note.getByRole('button', {name: 'Edit'}).click()
		const editor = wall.locator('.note-form')
		await expect(editor.getByLabel('Title')).toHaveValue('My private note')
		await editor.getByLabel('Title').fill('My renamed note')
		const updated = page.waitForResponse(r => /\/projects\/1\/notes\/\d+/.test(r.url()) && r.request().method() === 'PUT')
		await editor.getByRole('button', {name: 'Save'}).click()
		expect((await updated).status()).toBe(200)
		await expect(editor).toHaveCount(0)
		const renamed = wall.locator('.note-card', {hasText: 'My renamed note'})
		await page.reload()
		await expect(renamed).toBeVisible()

		const deleted = page.waitForResponse(r => /\/projects\/1\/notes\/\d+/.test(r.url()) && r.request().method() === 'DELETE')
		await renamed.getByRole('button', {name: 'Delete note'}).click()
		await page.locator('dialog[open] .modal-content .actions .button').filter({hasText: 'Do it!'}).click()
		await deleted
		await page.reload()
		await expect(wall.locator('.note-card', {hasText: 'Shared by someone else'})).toBeVisible()
		await expect(renamed).toHaveCount(0)
	})

	test('picks a colour for a note and changes it from the note itself', async ({authenticatedPage: page, apiContext, userToken}) => {
		const storedColor = async (title: string) => {
			const stored = await apiContext.get('/api/v2/projects/1/notes', {headers: {Authorization: `Bearer ${userToken}`}})
			const body = await stored.json()
			return body.items.find((n: {title: string}) => n.title === title)?.color
		}

		await page.goto('/projects/1/notes')
		await page.getByTestId('project-notes-create').click()
		const composer = page.locator('.note-composer .note-form')
		await composer.getByLabel('Title').fill('Coloured note')
		await composer.getByRole('button', {name: 'Green'}).click()
		await expect(composer).toHaveClass(/is-green/)
		const created = page.waitForResponse(r => r.url().includes('/projects/1/notes') && r.request().method() === 'POST')
		await composer.getByRole('button', {name: 'Save'}).click()
		expect((await created).status()).toBe(201)

		const note = page.locator('#main-content .note-card', {hasText: 'Coloured note'})
		await expect(note).toHaveClass(/is-green/)
		expect(await storedColor('Coloured note')).toBe('green')

		await note.getByRole('button', {name: 'Note colour'}).click()
		const updated = page.waitForResponse(r => /\/projects\/1\/notes\/\d+/.test(r.url()) && r.request().method() === 'PUT')
		await note.getByRole('button', {name: 'Pink'}).click()
		expect((await updated).status()).toBe(200)
		await page.reload()
		await expect(note).toHaveClass(/is-pink/)
		expect(await storedColor('Coloured note')).toBe('pink')
	})

	test('asks for a title before saving', async ({authenticatedPage: page, apiContext, userToken}) => {
		await page.goto('/projects/1/notes')
		await page.getByTestId('project-notes-create').click()
		const composer = page.locator('.note-composer .note-form')
		await composer.getByRole('button', {name: 'Save'}).click()

		await expect(composer.getByRole('alert')).toContainText('Please give the note a title.')
		await expect(composer.getByLabel('Title')).toBeFocused()

		const stored = await apiContext.get('/api/v2/projects/1/notes', {headers: {Authorization: `Bearer ${userToken}`}})
		const body = await stored.json()
		expect(body.items.map((n: {title: string}) => n.title)).toEqual(['Shared by someone else'])
	})

	test('keeps a half-written note while another one is edited', async ({authenticatedPage: page}) => {
		await page.goto('/projects/1/notes')
		const wall = page.locator('#main-content .note-wall')

		await page.getByTestId('project-notes-create').click()
		const composer = page.locator('.note-composer .note-form')
		await composer.getByLabel('Title').fill('Half written')

		await wall.locator('.note-card', {hasText: 'Shared by someone else'}).getByRole('button', {name: 'Edit'}).click()
		const editor = wall.locator('.note-form')
		await expect(editor.getByLabel('Title')).toHaveValue('Shared by someone else')
		await editor.getByRole('button', {name: 'Cancel'}).click()

		await expect(editor).toHaveCount(0)
		await expect(wall.locator('.note-card', {hasText: 'Shared by someone else'})).toBeVisible()
		await expect(composer.getByLabel('Title')).toHaveValue('Half written')
	})
})

test.describe('Project files', () => {
	test.beforeEach(async ({currentUser}) => {
		await ProjectFactory.create(1, {id: 1, owner_id: currentUser.id}, false)
		await ProjectAttachmentFactory.create(0)
	})

	test('uploads a private file and deletes it', async ({authenticatedPage: page, apiContext, userToken}) => {
		await page.goto('/projects/1/files')
		const main = page.locator('#main-content')
		await expect(main.getByText('There are no files in this project yet.')).toBeVisible()
		await expect(page.locator('dialog[open]')).toHaveCount(0)

		await main.getByLabel('Visible to').selectOption('private')
		const uploaded = page.waitForResponse(r => r.url().includes('/projects/1/attachments') && r.request().method() === 'POST')
		await page.getByTestId('project-files-input').setInputFiles({
			name: 'plan.txt',
			mimeType: 'text/plain',
			buffer: Buffer.from('the plan'),
		})
		expect((await uploaded).status()).toBe(201)

		const row = main.locator('.file-row', {hasText: 'plan.txt'})
		await expect(row).toBeVisible()
		await expect(row).toContainText('Only you')
		await page.reload()
		await expect(row).toBeVisible()

		const stored = await apiContext.get('/api/v2/projects/1/attachments', {headers: {Authorization: `Bearer ${userToken}`}})
		const body = await stored.json()
		expect(body.items).toHaveLength(1)
		expect(body.items[0].is_private).toBe(true)

		const deleted = page.waitForResponse(r => /\/projects\/1\/attachments\/\d+/.test(r.url()) && r.request().method() === 'DELETE')
		await row.getByRole('button', {name: 'Delete file'}).click()
		await page.locator('dialog[open] .modal-content .actions .button').filter({hasText: 'Do it!'}).click()
		await deleted
		await page.reload()
		await expect(main.getByText('There are no files in this project yet.')).toBeVisible()
		await expect(row).toHaveCount(0)
	})
})

import {test, expect} from '../../support/fixtures'
import {ProjectFactory} from '../../factories/project'
import {ProjectNoteFactory} from '../../factories/project_note'
import {ProjectAttachmentFactory} from '../../factories/project_attachment'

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
		await expect(page.locator('.project-note', {hasText: 'Shared by someone else'})).toBeVisible()
		await expect(page.locator('.project-note', {hasText: 'Private of someone else'})).toHaveCount(0)

		await page.getByRole('button', {name: 'New note'}).click()
		await page.getByLabel('Title').fill('My private note')
		await page.getByLabel('Visible to').selectOption('private')
		const created = page.waitForResponse(r => r.url().includes('/projects/1/notes') && r.request().method() === 'POST')
		await page.locator('.project-note-form').getByRole('button', {name: 'Save'}).click()
		expect((await created).status()).toBe(201)

		const note = page.locator('.project-note', {hasText: 'My private note'})
		await expect(note).toBeVisible()
		await expect(note).toContainText('Only you')
		await page.reload()
		await expect(note).toBeVisible()

		const stored = await apiContext.get('/api/v2/projects/1/notes', {headers: {Authorization: `Bearer ${userToken}`}})
		const body = await stored.json()
		const mine = body.items.find((n: {title: string}) => n.title === 'My private note')
		expect(mine.is_private).toBe(true)

		await note.getByRole('button', {name: 'Edit'}).click()
		await page.getByLabel('Title').fill('My renamed note')
		const updated = page.waitForResponse(r => /\/projects\/1\/notes\/\d+/.test(r.url()) && r.request().method() === 'PUT')
		await page.locator('.project-note-form').getByRole('button', {name: 'Save'}).click()
		expect((await updated).status()).toBe(200)
		const renamed = page.locator('.project-note', {hasText: 'My renamed note'})
		await page.reload()
		await expect(renamed).toBeVisible()

		const deleted = page.waitForResponse(r => /\/projects\/1\/notes\/\d+/.test(r.url()) && r.request().method() === 'DELETE')
		await renamed.getByRole('button', {name: 'Delete note'}).click()
		await page.locator('dialog[open] .modal-content .actions .button').filter({hasText: 'Do it!'}).click()
		await deleted
		await page.reload()
		await expect(renamed).toHaveCount(0)
	})
})

test.describe('Project files', () => {
	test.beforeEach(async ({currentUser}) => {
		await ProjectFactory.create(1, {id: 1, owner_id: currentUser.id}, false)
		await ProjectAttachmentFactory.create(0)
	})

	test('uploads a private file and deletes it', async ({authenticatedPage: page, apiContext, userToken}) => {
		await page.goto('/projects/1/files')
		await expect(page.getByText('There are no files in this project yet.')).toBeVisible()

		await page.getByLabel('Visible to').selectOption('private')
		const uploaded = page.waitForResponse(r => r.url().includes('/projects/1/attachments') && r.request().method() === 'POST')
		await page.locator('[data-cy="project-files-input"]').setInputFiles({
			name: 'plan.txt',
			mimeType: 'text/plain',
			buffer: Buffer.from('the plan'),
		})
		expect((await uploaded).status()).toBe(201)

		const row = page.locator('table.table tbody tr', {hasText: 'plan.txt'})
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
		await expect(row).toHaveCount(0)
	})
})

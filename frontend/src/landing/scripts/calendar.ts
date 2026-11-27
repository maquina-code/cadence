// Real dates in the demos: the hero week starts today, like the login stage, and the Gantt chart shows this
// week and the next one.

const LOCALE = 'pt-BR'

function addDays(date: Date, days: number): Date {
	const result = new Date(date)
	result.setDate(date.getDate() + days)
	return result
}

// Some formats end abbreviations with a dot ("seg."), which reads as noise in a column header.
function withoutDots(text: string): string {
	return text.replaceAll('.', '')
}

export function initCalendar(now = new Date()): void {
	const weekday = new Intl.DateTimeFormat(LOCALE, {weekday: 'short'})

	const today = document.querySelector('[data-today]')
	if (today !== null) {
		today.textContent = new Intl.DateTimeFormat(LOCALE, {weekday: 'long', day: 'numeric', month: 'long'}).format(now)
	}
	for (const day of document.querySelectorAll<HTMLElement>('[data-day]')) {
		day.textContent = withoutDots(weekday.format(addDays(now, Number(day.dataset.day))))
	}

	const todayIndex = (now.getDay() + 6) % 7
	const monday = addDays(now, -todayIndex)
	for (const day of document.querySelectorAll<HTMLElement>('[data-gantt-day]')) {
		const index = Number(day.dataset.ganttDay)
		const date = addDays(monday, index)
		const number = document.createElement('b')
		number.textContent = String(date.getDate())
		day.replaceChildren(withoutDots(weekday.format(date)), number)
		day.classList.toggle('is-today', index === todayIndex)
	}
	document.querySelector<HTMLElement>('[data-views-today]')?.style.setProperty('--today-x', `${(todayIndex + .5) * 10}%`)

	// The repeating task comes back every Monday.
	const nextDate = new Intl.DateTimeFormat(LOCALE, {weekday: 'short', day: 'numeric', month: 'short'})
	for (const item of document.querySelectorAll<HTMLElement>('[data-next-date]')) {
		const week = Number(item.dataset.nextDate)
		item.textContent = withoutDots(nextDate.format(addDays(monday, week * 7))).replace(' de ', ' ')
	}
}

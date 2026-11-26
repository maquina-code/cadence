export function setTitle(title : undefined | string) {
	document.title = (typeof title === 'undefined' || title === '')
		? 'Cadence'
		: `${title} | Cadence`
}

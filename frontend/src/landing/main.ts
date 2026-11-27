import {initAudience} from './scripts/audience'
import {initCalendar} from './scripts/calendar'
import {initCodeWindow} from './scripts/codeWindow'
import {initCounters} from './scripts/counters'
import {initFeatureIndex} from './scripts/featureIndex'
import {initHeader} from './scripts/header'
import {initMotion} from './scripts/motion'
import {initPaletteDemo} from './scripts/paletteDemo'
import {initParallax} from './scripts/parallax'
import {initQuickAddDemo} from './scripts/quickAddDemo'
import {initReveal} from './scripts/reveal'
import {initTheme} from './scripts/theme'
import {initViewsDemo} from './scripts/viewsDemo'

// theme-init.js drops the .js class when this script takes more than a few seconds to arrive. It arrived:
// the demos need the class back.
document.documentElement.classList.add('js')

// Each part starts on its own, so one failing does not take the others down. If any fails, the .js class
// goes away and the page is shown as it is without the script, with nothing left hidden.
const parts: [string, () => void][] = [
	['motion', initMotion],
	['theme', initTheme],
	['calendar', initCalendar],
	['header', initHeader],
	['reveal', initReveal],
	['counters', initCounters],
	['views', initViewsDemo],
	['quick add', initQuickAddDemo],
	['palette', initPaletteDemo],
	['code', initCodeWindow],
	['audience', initAudience],
	['feature index', initFeatureIndex],
	['parallax', initParallax],
]

let ready = true
for (const [name, init] of parts) {
	try {
		init()
	} catch (error) {
		ready = false
		console.error(`Landing page: could not start ${name}`, error)
	}
}

if (ready) {
	document.documentElement.classList.add('lp-ready')
} else {
	document.documentElement.classList.remove('js')
}

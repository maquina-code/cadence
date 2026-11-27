// Builds the public landing page (src/landing) as a standalone static site in dist-landing/.
// It shares the app's design tokens and fonts, but none of its runtime: no Vue, no PWA, no API client.
import {defineConfig, loadEnv, type Plugin} from 'vite'
import {URL, fileURLToPath} from 'node:url'
import {readFileSync} from 'node:fs'
import postcssPresetEnv from 'postcss-preset-env'
import {fas, type IconPack} from '@fortawesome/free-solid-svg-icons'
import {far} from '@fortawesome/free-regular-svg-icons'

const frontendDir = fileURLToPath(new URL('.', import.meta.url)).replaceAll('\\', '/')
const pathSrc = `${frontendDir}src`
const landingDir = `${pathSrc}/landing`

// Same prelude as the app, so the landing page can use the app's SCSS variables and mixins.
const PREFIXED_SCSS_STYLES = `@use "sass:math";
@import "${pathSrc}/styles/common-imports.scss";`

const DEV_APP_URL = 'http://localhost:4173'
const DEV_SITE_URL = 'http://127.0.0.1:4174'

// The page ships code taken from Vikunja (AGPL-3.0), so it always points to its source.
const DEFAULT_SOURCE_URL = 'https://github.com/maquina-code/cadence'

interface LandingUrls {
	APP_URL: string
	SITE_URL: string
	PRIVACY_URL: string | null
	TERMS_URL: string | null
	SOURCE_URL: string | null
}

type UrlKey = keyof LandingUrls

interface FaqEntry {
	question: string
	answer: string
}

interface FeatureGroup {
	title: string
	icon: string
	items: string[]
}

function readUrl(env: Record<string, string>, key: string, fallback: string | null, required: boolean): string | null {
	const raw = (env[key] ?? '').trim()
	if (raw === '') {
		if (required) {
			throw new Error(`${key} is required to build the landing page, for example ${key}=https://app.example.com`)
		}
		return fallback
	}

	let url: URL
	try {
		url = new URL(raw)
	} catch {
		throw new Error(`${key} is not a valid URL: ${raw}`)
	}

	// Plain http is only acceptable when testing a build on this machine.
	const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1'
	if (url.protocol !== 'https:' && !isLocal) {
		throw new Error(`${key} must use https: ${raw}`)
	}

	return raw.replace(/\/+$/, '')
}

function resolveUrls(env: Record<string, string>, isBuild: boolean): LandingUrls {
	return {
		APP_URL: readUrl(env, 'VITE_APP_URL', DEV_APP_URL, isBuild) ?? DEV_APP_URL,
		SITE_URL: readUrl(env, 'VITE_SITE_URL', DEV_SITE_URL, isBuild) ?? DEV_SITE_URL,
		PRIVACY_URL: readUrl(env, 'VITE_PRIVACY_URL', null, false),
		TERMS_URL: readUrl(env, 'VITE_TERMS_URL', null, false),
		SOURCE_URL: readUrl(env, 'VITE_SOURCE_URL', DEFAULT_SOURCE_URL, false),
	}
}

function escapeHtml(value: string): string {
	return value
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
}

// JSON inside a <script> must not be able to close the element.
function jsonForScript(value: unknown): string {
	return JSON.stringify(value, null, '\t').replaceAll('<', '\\u003c')
}

// `<i data-icon="bell">` is a solid icon, `<i data-icon="r:clock">` a regular one.
const ICON_PACKS: Record<string, IconPack> = {
	s: fas,
	r: far,
}

function renderIcon(spec: string, className: string | undefined): string {
	const [pack, name] = spec.includes(':') ? spec.split(':') : ['s', spec]
	const key = `fa${name.split('-').map(part => part.charAt(0).toUpperCase() + part.slice(1)).join('')}`
	const definition = ICON_PACKS[pack]?.[key]
	if (definition === undefined) {
		throw new Error(`Unknown icon "${spec}" in the landing page`)
	}

	const [width, height, , , path] = definition.icon
	const d = Array.isArray(path) ? path.join(' ') : path
	const classes = ['icon', className].filter(Boolean).join(' ')
	return `<svg class="${classes}" viewBox="0 0 ${width} ${height}" aria-hidden="true" focusable="false"><path fill="currentColor" d="${d}"/></svg>`
}

function readData<T>(name: string): T {
	return JSON.parse(readFileSync(`${landingDir}/data/${name}.json`, 'utf-8'))
}

const TICK = '<svg class="tick" viewBox="0 0 18 18" aria-hidden="true" focusable="false"><path d="M4.5 9.5l3 3 6-7" pathLength="1"/></svg>'

// The full feature list. Categories start open, so the list reads completely without the page script.
function renderFeatureIndex(groups: FeatureGroup[]): string {
	return groups.map(({title, icon, items}) => `<details class="feature-index__group" open data-play>
	<summary class="feature-index__summary">
		<span class="feature-index__icon"><i data-icon="${escapeHtml(icon)}"></i></span>
		<h3 class="feature-index__title">${escapeHtml(title)}</h3>
		<span class="feature-index__count">${items.length}<span class="visually-hidden"> recursos</span></span>
		<span class="feature-index__toggle" aria-hidden="true"></span>
	</summary>
	<ul class="feature-index__list">
		${items.map(item => `<li>${TICK}${escapeHtml(item)}</li>`).join('\n\t\t')}
	</ul>
</details>`).join('\n')
}

function renderFaq(entries: FaqEntry[]): string {
	return entries.map(({question, answer}) => `<details class="faq__item">
	<summary class="faq__question">
		<span>${escapeHtml(question)}</span>
		<span class="faq__icon" aria-hidden="true"></span>
	</summary>
	<div class="faq__answer">
		<p>${escapeHtml(answer)}</p>
	</div>
</details>`).join('\n')
}

function renderStructuredData(entries: FaqEntry[], features: FeatureGroup[], urls: LandingUrls): string {
	const software = {
		'@context': 'https://schema.org',
		'@type': 'SoftwareApplication',
		name: 'Cadence',
		url: `${urls.SITE_URL}/`,
		applicationCategory: 'BusinessApplication',
		operatingSystem: 'Web',
		inLanguage: 'pt-BR',
		isAccessibleForFree: true,
		license: 'https://www.gnu.org/licenses/agpl-3.0.html',
		description: 'Gestão de tarefas e projetos para equipes: lista, Kanban, Gantt e tabela, adição mágica, compartilhamento, integrações e API.',
		featureList: features.flatMap(({items}) => items),
	}
	const faq = {
		'@context': 'https://schema.org',
		'@type': 'FAQPage',
		mainEntity: entries.map(({question, answer}) => ({
			'@type': 'Question',
			name: question,
			acceptedAnswer: {
				'@type': 'Answer',
				text: answer,
			},
		})),
	}

	return [software, faq]
		.map(data => `<script type="application/ld+json">\n${jsonForScript(data)}\n</script>`)
		.join('\n')
}

const MAX_INCLUDE_DEPTH = 4

function includePartials(html: string, depth = 0): string {
	return html.replace(/<!--\s*@include\s+([\w./-]+)\s*-->/g, (_match, path: string) => {
		if (depth >= MAX_INCLUDE_DEPTH) {
			throw new Error(`Landing page partials are nested too deeply at ${path}`)
		}
		return includePartials(readFileSync(`${landingDir}/${path}`, 'utf-8'), depth + 1)
	})
}

function renderHtml(html: string, urls: LandingUrls): string {
	const faq = readData<FaqEntry[]>('faq')
	const features = readData<FeatureGroup[]>('features')
	const withPartials = includePartials(html)
		.replace('<!-- @faq -->', renderFaq(faq))
		.replace('<!-- @feature-index -->', renderFeatureIndex(features))
		.replace('<!-- @structured-data -->', renderStructuredData(faq, features, urls))

	// Optional links: the block between the markers is dropped when its URL is not configured.
	const withConditions = withPartials.replace(
		/<!--\s*@if\s+(\w+)\s*-->([\s\S]*?)<!--\s*@endif\s*-->/g,
		(_match, key: string, block: string) => urls[key as UrlKey] ? block : '',
	)

	const withUrls = withConditions.replace(/%(APP_URL|SITE_URL|PRIVACY_URL|TERMS_URL|SOURCE_URL)%/g, (_match, key: UrlKey) => {
		const value = urls[key]
		if (value === null) {
			throw new Error(`%${key}% is used outside an @if ${key} block, but VITE_${key} is not set`)
		}
		return value
	})

	return withUrls.replace(
		/<i\s+data-icon="([\w:-]+)"(?:\s+class="([^"]*)")?\s*><\/i>/g,
		(_match, spec: string, className: string | undefined) => renderIcon(spec, className),
	)
}

const STATIC_TYPES: Record<string, string> = {
	txt: 'text/plain; charset=utf-8',
	xml: 'application/xml; charset=utf-8',
	ico: 'image/x-icon',
	png: 'image/png',
}

// Files served from the site root. The icons come from the app so both share one brand mark.
function staticFiles(urls: LandingUrls): Record<string, string | Uint8Array> {
	return {
		'robots.txt': `User-agent: *\nAllow: /\n\nSitemap: ${urls.SITE_URL}/sitemap.xml\n`,
		'sitemap.xml': `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
	<url>
		<loc>${urls.SITE_URL}/</loc>
	</url>
</urlset>
`,
		'favicon.ico': readFileSync(`${frontendDir}public/favicon.ico`),
		'favicon-32x32.png': readFileSync(`${frontendDir}public/images/icons/favicon-32x32.png`),
		'apple-touch-icon.png': readFileSync(`${frontendDir}public/images/icons/apple-touch-icon-180x180.png`),
		'og-image.png': readFileSync(`${frontendDir}public/images/og-image.png`),
	}
}

function landingPage(urls: LandingUrls): Plugin {
	return {
		name: 'cadence-landing',
		configureServer(server) {
			server.middlewares.use((request, response, next) => {
				const path = (request.url ?? '').split('?')[0].replace(/^\//, '')
				const file = staticFiles(urls)[path]
				if (file === undefined) {
					next()
					return
				}
				response.setHeader('Content-Type', STATIC_TYPES[path.split('.').pop() ?? ''] ?? 'application/octet-stream')
				response.end(file)
			})
		},
		handleHotUpdate({file, server}) {
			// Partials and the JSON data are read by the HTML transform, not imported, so nothing else reloads them.
			const isData = file.startsWith(`${landingDir}/data/`) && file.endsWith('.json')
			if (file.startsWith(`${landingDir}/partials/`) || isData) {
				server.ws.send({type: 'full-reload'})
				return []
			}
		},
		transformIndexHtml: {
			order: 'pre',
			handler(html, context) {
				const rendered = renderHtml(html, urls)
				if (context.server === undefined) {
					return rendered
				}
				// The build resolves "../assets/x.png" against src/landing like any import. The dev server roots
				// URLs at src/landing instead, so point those references at the file through Vite's /@fs/ route.
				return rendered.replace(
					/(src|href)="\.\.\/([^"]+)"/g,
					(_match, attribute: string, path: string) => `${attribute}="/@fs/${encodeURI(`${pathSrc}/${path}`)}"`,
				)
			},
		},
		generateBundle() {
			for (const [fileName, source] of Object.entries(staticFiles(urls))) {
				this.emitFile({type: 'asset', fileName, source})
			}
		},
	}
}

// The fonts are referenced from CSS, so the browser only finds them late. Preloading the two upright faces
// lets the headline render in its own font on the first paint.
function preloadFonts(): Plugin {
	return {
		name: 'cadence-landing:preload-fonts',
		apply: 'build',
		transformIndexHtml: {
			order: 'post',
			handler(_html, context) {
				return Object.keys(context.bundle ?? {})
					// The build turns "Quicksand[wght]_hash.woff2" into "Quicksand_wght__hash-hash.woff2".
					.filter(fileName => /\/(Quicksand|OpenSans)_wght__[^/]*\.woff2$/.test(fileName))
					.map(fileName => ({
						tag: 'link',
						attrs: {
							rel: 'preload',
							as: 'font',
							type: 'font/woff2',
							href: `./${fileName}`,
							crossorigin: '',
						},
						injectTo: 'head-prepend' as const,
					}))
			},
		},
	}
}

export default defineConfig(({command, mode}) => {
	const env = loadEnv(mode, frontendDir, '')
	const urls = resolveUrls(env, command === 'build')

	return {
		root: landingDir,
		envDir: frontendDir,
		base: './',
		appType: 'mpa',
		publicDir: `${landingDir}/public`,
		css: {
			preprocessorOptions: {
				scss: {
					additionalData: PREFIXED_SCSS_STYLES,
					charset: false,
					quietDeps: true,
					// The shared app stylesheets still use @import.
					silenceDeprecations: ['import', 'global-builtin'],
				},
			},
			postcss: {
				plugins: [
					postcssPresetEnv({
						features: {
							'logical-properties-and-values': false,
						},
					}),
				],
			},
		},
		resolve: {
			alias: [
				{
					find: '@',
					replacement: pathSrc,
				},
			],
		},
		plugins: [
			landingPage(urls),
			preloadFonts(),
		],
		server: {
			host: '127.0.0.1',
			port: 4174,
			strictPort: true,
		},
		preview: {
			host: '127.0.0.1',
			port: 4175,
			strictPort: true,
		},
		build: {
			outDir: `${frontendDir}dist-landing`,
			emptyOutDir: true,
			target: 'es2022',
			cssCodeSplit: false,
			// The polyfill is injected as an inline script, which a strict Content Security Policy would block.
			modulePreload: {
				polyfill: false,
			},
		},
	}
})

/**
 * aesthetik pen module — hosted page-mint + gallery + static sites.
 *
 * Proxies the aesthetik daemon HTTP API (default http://127.0.0.1:25270,
 * override AESTHETIK_URL). Tools mirror the daemon surface: mint/list/get/
 * delete pages, deploy/list/delete static sites (built Vite/Svelte dist),
 * and daemon health (fluxling rewrite router state).
 */
import type { ModuleRegistry } from '../registry.js'

const BASE = process.env.AESTHETIK_URL ?? 'http://127.0.0.1:25270'

async function call(path: string, init?: RequestInit): Promise<unknown> {
	const res = await fetch(BASE + path, init)
	const text = await res.text()
	try {
		return JSON.parse(text)
	} catch {
		return text
	}
}

function text(v: unknown) {
	return { content: [{ type: 'text', text: typeof v === 'string' ? v : JSON.stringify(v) }] }
}

function jsonPost(body: unknown): RequestInit {
	return { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
}

export function registerAesthetik(registry: ModuleRegistry): void {
	registry.register({
		namespace: 'aesthetik',
		description: 'aesthetik: hosted page-mint + gallery + static sites (fluxling rewrite + Lua render, daemon :25270)',
		tools: {
			'page.mint': {
				description:
					'Mint a permanent hosted page. Body: {source, format: md|code|diff|json|table|live, title, preset?: reddit|gwern|substack|wowhead|dune-visual, slug?, update?, ttlMs?, model?}. live: source is an http(s) URL, re-fetched after ttlMs.',
				handler: async (args) => text(await call('/mint', jsonPost(args))),
			},
			'page.list': {
				description: 'List minted pages as JSON (optional q / preset query args).',
				handler: async (args) => {
					const qs = new URLSearchParams()
					if (typeof args.q === 'string' && args.q) qs.set('q', args.q)
					if (typeof args.preset === 'string' && args.preset) qs.set('preset', args.preset)
					const suffix = qs.toString() ? `?${qs}` : ''
					return text(await call(`/pages${suffix}`))
				},
			},
			'page.get': {
				description: 'Get the standalone HTML of a minted page by slug.',
				handler: async (args) => text(await call(`/export/${String(args.slug ?? '')}.html`)),
			},
			'page.delete': {
				description: 'Delete a minted page by slug.',
				handler: async (args) => text(await call(`/p/${String(args.slug ?? '')}`, { method: 'DELETE' })),
			},
			'site.deploy': {
				description:
					'Deploy a built static site (Vite/Svelte dist). Body: {slug?, title, files: [{path, contentType, dataBase64}]}. Served at /s/<slug>/ with SPA fallback.',
				handler: async (args) => text(await call('/site', jsonPost(args))),
			},
			'site.list': {
				description: 'List deployed static sites.',
				handler: async () => text(await call('/sites?format=json')),
			},
			'site.delete': {
				description: 'Delete a static site by slug.',
				handler: async (args) => text(await call(`/s/${String(args.slug ?? '')}`, { method: 'DELETE' })),
			},
			health: {
				description: 'Aesthetik daemon state: fluxling rewrite router, live page stats, site count.',
				handler: async () => text(await call('/health')),
			},
		},
	})
}

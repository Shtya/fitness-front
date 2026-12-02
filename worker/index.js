/*
 * Offline app shell.
 *
 * This file is imported at the top of the generated sw.js (next-pwa custom worker), so its
 * fetch listener runs before Workbox's routes. Page navigations are handled here only:
 *   network first (with a short timeout when a saved copy exists) → the saved copy of that
 *   page → the offline page. Build files (/_next/static) are cache first (see ASSET_CACHE).
 *
 * Why it did not open offline before: the manifest start_url (/open?source=pwa) answers with a
 * 307 to /ar/open. Workbox stored that redirected response for the navigation, and browsers
 * refuse a redirected response for a navigation served by a service worker, so the installed
 * app showed the browser's offline error. No page HTML was precached and there was no fallback.
 */
import { installMediaCache } from './media';

// Exercise images/videos per workout day (worker/media.js). Registered first: its fetch
// listener answers only files it stored, before Workbox's rules see them.
installMediaCache();

const SHELL_CACHE = 'so7ba-shell-v1';
const OFFLINE_URL = '/offline.html';
const LOCALES = ['ar', 'en'];
// Warmed on install so the installed app opens offline before these were ever visited.
// /dashboard/whatsapp: the page the installed app reopens most (the Quran tab lives there).
const SHELL_PATHS = ['/open', '/auth', '/dashboard', '/dashboard/whatsapp', '/dashboard/my/workouts', '/dashboard/my/nutrition'];
// With a saved copy, wait this long for the network before opening from the copy: short enough
// that weak mobile data does not feel like a hang; the fresh page is still saved for next time.
const NAV_TIMEOUT_MS = 2500;
const LOCALE_KEY = '/__so7ba/last-locale';

function shellUrls() {
	return LOCALES.flatMap(locale => SHELL_PATHS.map(path => `/${locale}${path}`));
}

function isHtml(response) {
	return String(response.headers.get('content-type') || '').includes('text/html');
}

/** Saved pages are keyed by path only: ?source=pwa or tracking params must not miss the cache. */
function pageKey(url) {
	const parsed = new URL(url, self.location.origin);
	return `${parsed.origin}${parsed.pathname.replace(/\/+$/, '') || '/'}`;
}

function cacheablePage(response) {
	// Never store redirects (the cause of the original bug) or error pages.
	return response && response.ok && response.type === 'basic' && !response.redirected && isHtml(response);
}

/*
 * Build files (/_next/static: JS, CSS, fonts). Their names carry a content hash, so a stored
 * copy never goes stale: cache first, kept in one cache across deploys.
 *
 * They used to be precached by Workbox on install: 531 files / 8 MB that all had to arrive
 * before the worker activated. iOS freezes a worker as soon as the app leaves the screen, so on
 * iPhones the install rarely finished and the app had no worker at all offline (Safari's own
 * "not connected to the internet" page). Now install stores only the offline page; build files
 * are saved as pages use them, from the HTML of every saved page, and from the list the page
 * sends right after the worker takes over (files it loaded before there was a worker).
 */
const ASSET_CACHE = 'so7ba-assets-v1';
const ASSET_LIMIT = 1500;
const ASSET_CONCURRENCY = 4;

function isBuildAsset(url) {
	return url.origin === self.location.origin && url.pathname.startsWith('/_next/static/');
}

/** Keyed without the query (Next may add ?dpl=…): the hashed path already identifies the file. */
function assetKey(url) {
	const parsed = new URL(url, self.location.origin);
	return `${parsed.origin}${parsed.pathname}`;
}

async function storeAsset(cache, url) {
	const key = assetKey(url);
	if (await cache.match(key)) return;
	try {
		const response = await fetch(key, { credentials: 'same-origin' });
		if (response.ok && response.type === 'basic') await cache.put(key, response);
		else await response.body?.cancel();
	} catch {
		/* offline or gone after a deploy: the next use stores it */
	}
}

async function storeAssets(urls) {
	const queue = [...new Set(urls)]
		.map(url => {
			try {
				return new URL(url, self.location.origin);
			} catch {
				return null;
			}
		})
		.filter(url => url && isBuildAsset(url))
		.map(url => url.href);
	if (!queue.length) return;
	const cache = await caches.open(ASSET_CACHE);
	await Promise.all(
		Array.from({ length: ASSET_CONCURRENCY }, async () => {
			while (queue.length) await storeAsset(cache, queue.shift());
		}),
	);
}

/** Script, style and font URLs a page needs: <script>/<link> tags and the RSC payload. */
function assetUrlsFromHtml(html) {
	return [...String(html).matchAll(/\/_next\/static\/[^"'\\\s<>)]+/g)].map(match => match[0]);
}

async function serveAsset(event) {
	const cache = await caches.open(ASSET_CACHE);
	const key = assetKey(event.request.url);
	const hit = await cache.match(key);
	if (hit) return hit;
	const response = await fetch(event.request);
	if (response.ok && response.type === 'basic' && response.status === 200) {
		const copy = response.clone();
		event.waitUntil(cache.put(key, copy).catch(() => undefined));
	}
	return response;
}

/** Oldest first: Cache Storage keeps insertion order. */
async function trimAssets() {
	const cache = await caches.open(ASSET_CACHE);
	const keys = await cache.keys();
	const extra = keys.length - ASSET_LIMIT;
	for (let i = 0; i < extra; i += 1) await cache.delete(keys[i]);
}

const WARM_TIMEOUT_MS = 15000;

async function warmPage(cache, path) {
	// Bounded, so one slow page cannot keep the worker busy.
	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), WARM_TIMEOUT_MS);
	try {
		const response = await fetch(path, { credentials: 'include', cache: 'no-store', signal: controller.signal });
		if (cacheablePage(response)) {
			const html = await response.clone().text();
			await cache.put(pageKey(path), response);
			await storeAssets(assetUrlsFromHtml(html));
		}
		// A body nobody reads keeps its connection busy (6 per host): signed-out dashboard
		// pages answer with redirects.
		else await response.body?.cancel();
	} catch {
		/* offline, or the page needs a sign-in: it is saved on the next visit */
	} finally {
		clearTimeout(timer);
	}
}

/** Saves the main pages not saved yet. Runs after activation and again on each app start. */
let warming = null;
function warmShell() {
	if (!warming) {
		warming = (async () => {
			const cache = await caches.open(SHELL_CACHE);
			const missing = [];
			for (const path of shellUrls()) {
				if (!(await cache.match(pageKey(path)))) missing.push(path);
			}
			for (const path of missing) await warmPage(cache, path);
		})().finally(() => {
			warming = null;
		});
	}
	return warming;
}

self.addEventListener('install', event => {
	// Only the offline page: anything slower here can stop the worker from ever activating on iOS.
	event.waitUntil(
		caches.open(SHELL_CACHE).then(cache => cache.add(new Request(OFFLINE_URL, { cache: 'reload' }))),
	);
});

self.addEventListener('activate', event => {
	event.waitUntil(
		caches
			.keys()
			.then(keys =>
				Promise.all(
					keys
						// Old shells, and the previous navigation cache that held redirected responses.
						.filter(key => (key.startsWith('so7ba-shell-') && key !== SHELL_CACHE) || key === 'so7ba-pages')
						.map(key => caches.delete(key)),
				),
			)
			.then(trimAssets)
			.catch(() => undefined),
	);
});

async function rememberLocale(url) {
	const match = new URL(url).pathname.match(/^\/(ar|en)(\/|$)/);
	if (!match) return;
	const cache = await caches.open(SHELL_CACHE);
	await cache.put(LOCALE_KEY, new Response(match[1]));
}

async function preferredLocales() {
	try {
		const cache = await caches.open(SHELL_CACHE);
		const saved = await cache.match(LOCALE_KEY);
		const locale = saved ? (await saved.text()).trim() : '';
		return LOCALES.includes(locale) ? [locale, ...LOCALES.filter(l => l !== locale)] : LOCALES;
	} catch {
		return LOCALES;
	}
}

/** The saved copy of a page; a path without a locale (/open) maps to /<locale>/open. */
async function savedPage(url) {
	const cache = await caches.open(SHELL_CACHE);
	const key = pageKey(url);
	const exact = await cache.match(key);
	if (exact) return exact;
	const { pathname } = new URL(key);
	if (!/^\/(ar|en)(\/|$)/.test(pathname)) {
		for (const locale of await preferredLocales()) {
			const localized = await cache.match(pageKey(`/${locale}${pathname === '/' ? '' : pathname}`));
			if (localized) return localized;
		}
	}
	return null;
}

async function offlineResponse(url) {
	return (
		(await savedPage(url)) ||
		(await caches.match(OFFLINE_URL)) ||
		new Response('<!doctype html><meta charset="utf-8"><title>Offline</title><p>Offline</p>', {
			status: 503,
			headers: { 'Content-Type': 'text/html; charset=utf-8' },
		})
	);
}

async function handleNavigation(event) {
	const { request } = event;
	const network = fetch(request).then(response => {
		if (cacheablePage(response)) {
			const copy = response.clone();
			const save = copy
				.clone()
				.text()
				.then(html =>
					caches
						.open(SHELL_CACHE)
						.then(cache => cache.put(pageKey(request.url), copy))
						.then(() => rememberLocale(request.url))
						.then(() => storeAssets(assetUrlsFromHtml(html))),
				)
				.catch(() => undefined);
			try {
				event.waitUntil(save);
			} catch {
				/* the saved copy already answered; the write still runs while the worker is alive */
			}
		}
		// Redirects (opaqueredirect) go back to the browser as they are; it follows them itself.
		return response;
	});

	// A reload asked for a fresh page (the blank-screen guard adds ?__fresh=…): wait for the
	// network instead of answering from the saved copy after a few seconds.
	const fresh = new URL(request.url).searchParams.has('__fresh');
	const saved = await savedPage(request.url);
	if (!saved || fresh) {
		try {
			return await network;
		} catch {
			return saved || offlineResponse(request.url);
		}
	}
	// A saved copy exists: give the network a few seconds (slow mobile data), then use the copy.
	let timer;
	const timeout = new Promise(resolve => {
		timer = setTimeout(() => resolve(null), NAV_TIMEOUT_MS);
	});
	try {
		const winner = await Promise.race([network, timeout]);
		if (winner) return winner;
		// The saved copy answered: release the late network response (its clone, if any,
		// is still being written to the cache) so it does not hold a connection open.
		network.then(late => late.body?.cancel().catch(() => undefined)).catch(() => undefined);
		return saved;
	} catch {
		return saved;
	} finally {
		clearTimeout(timer);
		network.catch(() => undefined);
	}
}

self.addEventListener('fetch', event => {
	const { request } = event;
	if (request.method !== 'GET') return;
	const url = new URL(request.url);
	if (request.mode !== 'navigate') {
		if (!isBuildAsset(url) || request.headers.has('range')) return;
		event.stopImmediatePropagation();
		event.respondWith(serveAsset(event));
		return;
	}
	if (url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
	// Workbox's navigation rules must not answer the same request a second time.
	event.stopImmediatePropagation();
	event.respondWith(handleNavigation(event));
});

/** Background Sync: wake the open app so it sends what was saved offline (the token lives there). */
self.addEventListener('sync', event => {
	if (event.tag !== 'so7ba-outbox') return;
	event.waitUntil(
		self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
			for (const client of clients) client.postMessage({ type: 'outbox:flush' });
		}),
	);
});

self.addEventListener('push', event => {
	let payload = {};
	try {
		payload = event.data ? event.data.json() : {};
	} catch {
		payload = { body: event.data ? event.data.text() : '' };
	}

	const title = payload.title || 'New WhatsApp message';
	const options = {
		body: payload.body || '',
		icon: payload.icon || '/logo/logo1.png',
		badge: payload.badge || '/logo/logo1.png',
		tag: payload.tag || 'whatsapp-message',
		renotify: payload.renotify !== false,
		requireInteraction: Boolean(payload.requireInteraction),
		vibrate: payload.vibrate || [200, 100, 200],
		data: payload.data || { url: '/dashboard/whatsapp' },
	};

	event.waitUntil(
		Promise.all([
			applyAppBadge(payload.badgeCount),
			self.clients
				.matchAll({ type: 'window', includeUncontrolled: true })
				.then(clients => {
					// A visible, focused app already plays its own in-page sound. Every push must
					// still show a notification (iOS/Chrome revoke silent pushes), so just mute it.
					const foreground = clients.some(
						client => client.visibilityState === 'visible' && client.focused,
					);
					for (const client of clients) {
						client.postMessage({ type: 'push:received', data: options.data });
					}
					return self.registration.showNotification(title, {
						...options,
						silent: foreground,
						vibrate: foreground ? undefined : options.vibrate,
					});
				})
				.catch(() => self.registration.showNotification(title, options)),
		]),
	);
});

/** Badging API (installed PWA on Chromium, iOS 16.4+). Unsupported browsers ignore it. */
function applyAppBadge(count) {
	const value = Number(count);
	const nav = self.navigator;
	if (!Number.isFinite(value) || !nav || typeof nav.setAppBadge !== 'function') {
		return Promise.resolve();
	}
	const action = value > 0 ? nav.setAppBadge(Math.floor(value)) : nav.clearAppBadge?.();
	return Promise.resolve(action).catch(() => { });
}

self.addEventListener('message', event => {
	if (event.data?.type === 'app-badge') {
		event.waitUntil?.(applyAppBadge(event.data.count));
	}
	// From register-sw.js once this worker controls the page: what it loaded, then the main pages.
	if (event.data?.type === 'offline:warm') {
		const urls = Array.isArray(event.data.urls) ? event.data.urls.slice(0, 600) : [];
		event.waitUntil?.(storeAssets(urls).then(warmShell).catch(() => undefined));
	}
});

self.addEventListener('notificationclick', event => {
	event.notification.close();
	const rawUrl = event.notification.data?.url || '/dashboard/whatsapp';

	event.waitUntil(
		self.clients
			.matchAll({ type: 'window', includeUncontrolled: true })
			.then(async clients => {
				let locale = 'en';
				for (const client of clients) {
					try {
						const path = new URL(client.url).pathname || '';
						const match = path.match(/^\/(ar|en)(\/|$)/i);
						if (match) {
							locale = match[1].toLowerCase();
							break;
						}
					} catch {
						/* ignore */
					}
				}
				const withLocale = rawUrl.startsWith('/ar/') || rawUrl.startsWith('/en/')
					? rawUrl
					: `/${locale}${rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`}`;
				const targetUrl = new URL(withLocale, self.location.origin).href;

				for (const client of clients) {
					if (new URL(client.url).origin !== self.location.origin) continue;
					if ('navigate' in client) await client.navigate(targetUrl);
					return client.focus();
				}
				return self.clients.openWindow(targetUrl);
			}),
	);
});

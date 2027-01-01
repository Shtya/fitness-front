// Reads one Facebook post by its link (the words, the photos and who wrote it), or the list of posts on a page or in a search.
// Nothing on Facebook is changed. What both share inside the page is in story.js.

const READ_MAX_PHOTOS = 10;

/** The post's address on the site this browser is signed in to, or null when it is not a Facebook link. */
function postAddress(text) {
	try {
		const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
		const home = new URL(CONFIG.facebook);
		if (url.host !== home.host && !/(^|\.)(facebook\.com|fb\.com)$/i.test(url.hostname)) return null;
		if (url.pathname === '/') return null;
		return home.origin + url.pathname + url.search;
	} catch { return null; }
}

const helped = id => chrome.scripting.executeScript({ target: { tabId: id }, world: 'MAIN', files: ['story.js'] });

const fromFacebook = at => at.hostname === CONFIG.photos || at.hostname.endsWith(`.${CONFIG.photos}`);

/** Only Facebook's own pictures, as data the page can upload. */
async function download(list) {
	const photos = await Promise.all(list.map(async src => {
		const at = new URL(src);
		if (!fromFacebook(at)) return null;
		const r = await fetch(src).catch(() => null);
		const type = r?.headers.get('content-type')?.split(';')[0];
		return r?.ok && /^image\/(jpeg|png|webp|gif)$/.test(type) ? { type, data: base64(new Uint8Array(await r.arrayBuffer())) } : null;
	}));
	return photos.filter(Boolean);
}

async function readPost(link) {
	const url = postAddress(String(link || '').trim());
	if (!url) return { ok: false, code: 'address' };
	const tab = await chrome.tabs.create({ url, active: false });
	try {
		await new Promise(done => setTimeout(done, 400));
		await loaded(tab.id);
		await helped(tab.id);
		const found = await inTab(tab.id, findPost, READ_MAX_PHOTOS);
		if (!found?.ok) return { ok: false, code: found?.code || 'unread' };
		const got = await download(found.photos);
		return { ok: true, text: found.text, by: found.by, link: found.link, url: found.url, video: found.video, clip: found.clip, photos: got, missed: found.total - got.length };
	} finally {
		await chrome.tabs.remove(tab.id).catch(() => {});
	}
}

/** Runs inside the post's tab. Facebook writes the post as data in the page; what it draws is only the second choice. */
async function findPost(max) {
	const { wait, data, first, isStory, whole, full, outside } = window.so7bafitRead;
	let post = null;
	const pages = data(document);
	const story = first(pages, isStory);
	const single = first(pages, o => o.currMedia?.id)?.currMedia;
	const reel = first(pages, o => typeof o.creation_story?.message?.text === 'string');
	if (story) {
		post = whole(story);
	} else if (single) {
		const words = first(pages, o => typeof o.message?.text === 'string');
		const owner = first(pages, o => o.owner?.name);
		post = { text: words?.message.text || '', ids: [String(single.id)], video: single.__typename === 'Video', clip: single.__typename === 'Video' ? String(single.id) : '', link: '', by: owner?.owner.name || '', url: '' };
		if (post.video) post.ids = [];
	} else if (reel) {
		const made = reel.creation_story;
		post = { text: made.message.text, ids: [], video: true, clip: String(made.short_form_video_context?.playback_video?.id || made.attachments?.[0]?.media?.id || reel.id || ''), link: '', by: made.short_form_video_context?.video_owner?.name || first([reel], o => o.owner?.name)?.owner.name || '', url: '' };
	} else {
		for (let i = 0; i < 20 && !post; i++) {
			const words = [...document.querySelectorAll('[data-ad-rendering-role=story_message], [data-ad-preview=message]')].find(e => !e.closest('[role=article] [role=article]'));
			if (words) {
				const box = words.closest('[role=article], [role=dialog]') || words.parentElement.parentElement;
				const more = [...words.querySelectorAll('[role=button]')].at(-1);
				if (more) { more.click(); await wait(600); }
				const ids = [...box.querySelectorAll('a[href*="fbid="]')].map(a => new URL(a.href).searchParams.get('fbid')).filter(Boolean);
				post = { text: words.innerText.trim(), ids: [...new Set(ids)], video: Boolean(box.querySelector('video')), link: '', by: box.querySelector('[data-ad-rendering-role=profile_name]')?.innerText.split('\n')[0].trim() || '', url: '' };
			} else await wait(500);
		}
	}
	if (!post) return { code: document.querySelector('input[name=pass]') ? 'login' : 'unread' };

	const ids = [...new Set(post.ids)];
	const photos = await full(ids.slice(0, max), pages);
	const link = outside(post.link);
	if (!post.text && !ids.length && !link && !post.video) return { code: 'unread' };
	return { ok: true, text: post.text, by: post.by, url: post.url || location.href, video: post.video, clip: post.clip || '', link, total: Math.max(ids.length, post.count || 0), photos };
}

// ── A list of posts ────────────────────────────────────────────────────────

const FEED_MOST = 200;
const feedMs = most => Math.min(240000, 45000 + Math.max(0, most - 30) * 2800); // Chrome stops anything that runs for five minutes
const LISTENER = 'feed-listener';

/** A link opens that page or group; anything else is looked for among Facebook's posts. */
function feedAddress(text) {
	if (/^https?:\/\//i.test(text) || /^([a-z]+\.)?(facebook|fb)\.com(\/|$)/i.test(text)) return postAddress(text);
	return text ? `${CONFIG.facebook}search/posts/?q=${encodeURIComponent(text.slice(0, 200))}` : null;
}

async function readFeed(from, back, asked, words) {
	const most = Math.min(FEED_MOST, Math.max(1, Math.floor(asked) || 30));
	const url = feedAddress(String(from || '').trim());
	if (!url) return { ok: false, code: 'address' };
	const stop = () => chrome.scripting.unregisterContentScripts({ ids: [LISTENER] }).catch(() => {});
	const awake = setInterval(() => chrome.runtime.getPlatformInfo(), 20000);
	let tab;
	try {
		await stop();
		await chrome.scripting.registerContentScripts([{ id: LISTENER, js: ['listen.js'], matches: [CONFIG.tabs], runAt: 'document_start', world: 'MAIN', persistAcrossSessions: false }]);
		tab = await openTab(url); // in front: Facebook brings no more posts to a tab nobody can see
		await new Promise(done => setTimeout(done, 400));
		await loaded(tab.id);
		await helped(tab.id);
		const found = await inTab(tab.id, findPosts, most, feedMs(most), { got: String(words?.got || '{a} / {b}'), stop: String(words?.stop || 'OK') });
		return found?.posts?.length ? { ok: true, posts: found.posts } : { ok: false, code: found?.code || 'unread' };
	} finally {
		clearInterval(awake);
		await stop();
		if (tab) await chrome.tabs.remove(tab.id).catch(() => {});
		if (back?.id) await chrome.tabs.update(back.id, { active: true }).catch(() => {});
	}
}

/** Runs inside the tab: scrolls like a reader and gathers the posts Facebook sends. A small sign says how far it got and lets him stop there. */
async function findPosts(most, ms, words) {
	const { wait, data, lines, stories, whole, outside } = window.so7bafitRead;
	const end = Date.now() + ms;
	const found = new Map();
	const take = list => {
		for (const story of list.flatMap(stories)) {
			if (story.sponsored_data) continue;
			const p = whole(story);
			const id = String(story.post_id || p.url || p.text);
			const link = outside(p.link);
			if (found.has(id) || !(p.text || p.ids.length || p.clip || link)) continue;
			const ids = [...new Set(p.ids)];
			found.set(id, { id, text: p.text, by: p.by, url: p.url, at: p.at, reactions: p.reactions, video: p.video, clip: p.clip, link, ids: ids.slice(0, 10), small: p.small.filter(Boolean).slice(0, 4), total: Math.max(ids.length, p.count || 0) });
		}
	};
	let enough = false;
	const sign = document.createElement('div');
	sign.id = 'so7bafit-reading';
	sign.dir = 'auto';
	sign.style.cssText = 'position:fixed;z-index:2147483647;bottom:24px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:16px;padding:12px 12px 12px 20px;border-radius:16px;background:#111827;color:#fff;font:600 16px system-ui,sans-serif;box-shadow:0 8px 30px rgb(0 0 0 / .35)';
	const said = document.createElement('span');
	const stop = document.createElement('button');
	stop.textContent = words.stop;
	stop.style.cssText = 'padding:9px 16px;border:0;border-radius:10px;background:#fff;color:#111827;font:inherit;cursor:pointer';
	stop.onclick = () => { enough = true; };
	sign.append(said, stop);
	const tell = () => { said.textContent = words.got.replace('{a}', Math.min(found.size, most)).replace('{b}', most); if (!sign.isConnected) document.body.append(sign); };
	take(data(document));
	tell();
	let still = 0;
	let read = 0;
	while (found.size < most && Date.now() < end && still < (most > 30 ? 9 : 5) && !(enough && found.size)) {
		const before = found.size;
		window.scrollTo(0, document.documentElement.scrollHeight);
		await wait(1200);
		const heard = window.so7bafitHeard || [];
		for (; read < heard.length; read++) { take(lines(heard[read])); heard[read] = ''; }
		tell();
		still = found.size === before ? still + 1 : 0;
	}
	return { posts: [...found.values()].slice(0, most), code: document.querySelector('input[name=pass]') ? 'login' : 'unread' };
}

let spare = null; // one tab for the photos and videos of many posts, closed soon after the last one
let spareEnd;
let spareUsers = 0;

async function inSpare(func, ...args) {
	clearTimeout(spareEnd);
	spareUsers++;
	try {
		if (!spare || !(await chrome.tabs.get(spare).catch(() => null))) {
			spare = (await chrome.tabs.create({ url: CONFIG.facebook, active: false })).id;
			await new Promise(done => setTimeout(done, 400));
			await loaded(spare);
		}
		await helped(spare);
		return await inTab(spare, func, ...args);
	} finally {
		if (!--spareUsers) spareEnd = setTimeout(() => { const id = spare; spare = null; chrome.tabs.remove(id).catch(() => {}); }, 15000);
	}
}

const CLIP_MOST = 48 * 1024 * 1024; // what the site takes

/** A video in pieces: one message may not carry a whole one. The best copy that is not too big. */
async function readClip(id, tell) {
	if (!/^\d{1,30}$/.test(id)) return { ok: false, code: 'unread' };
	let big = false;
	for (const src of await inSpare(id => window.so7bafitRead.clip(id), id) || []) {
		if (!fromFacebook(new URL(src))) continue;
		const r = await fetch(src).catch(() => null);
		if (!r?.ok || !/^video\/mp4/.test(r.headers.get('content-type') || '')) continue;
		if (Number(r.headers.get('content-length')) > CLIP_MOST) { big = true; await r.body.cancel(); continue; }
		const bytes = new Uint8Array(await r.arrayBuffer());
		if (bytes.length > CLIP_MOST) { big = true; continue; }
		for (let i = 0; i < bytes.length; i += PIECE) tell(base64(bytes.subarray(i, i + PIECE)));
		return { ok: true };
	}
	return { ok: false, code: big ? 'big' : 'unread' };
}

async function readPhotos(ids) {
	const list = (ids || []).map(String).filter(id => /^\d{1,30}$/.test(id)).slice(0, READ_MAX_PHOTOS);
	if (!list.length) return { ok: true, photos: [] };
	return { ok: true, photos: await download(await inSpare(ids => window.so7bafitRead.full(ids, []), list) || []) };
}

// Reads one Facebook post by its link: the words, the photos and who wrote it. Nothing on Facebook is changed.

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

async function readPost(link) {
	const url = postAddress(String(link || '').trim());
	if (!url) return { ok: false, code: 'address' };
	const tab = await chrome.tabs.create({ url, active: false });
	try {
		await new Promise(done => setTimeout(done, 400));
		await loaded(tab.id);
		const found = await inTab(tab.id, findPost, READ_MAX_PHOTOS);
		if (!found?.ok) return { ok: false, code: found?.code || 'unread' };
		const photos = await Promise.all(found.photos.map(async src => {
			const at = new URL(src);
			if (at.hostname !== CONFIG.photos && !at.hostname.endsWith(`.${CONFIG.photos}`)) return null;
			const r = await fetch(src).catch(() => null);
			const type = r?.headers.get('content-type')?.split(';')[0];
			return r?.ok && /^image\/(jpeg|png|webp|gif)$/.test(type) ? { type, data: base64(new Uint8Array(await r.arrayBuffer())) } : null;
		}));
		const got = photos.filter(Boolean);
		return { ok: true, text: found.text, by: found.by, link: found.link, url: found.url, video: found.video, photos: got, missed: found.total - got.length };
	} finally {
		await chrome.tabs.remove(tab.id).catch(() => {});
	}
}

/** Runs inside the post's tab. Facebook writes the post as data in the page; what it draws is only the second choice. */
async function findPost(max) {
	const wait = ms => new Promise(done => setTimeout(done, ms));
	const data = root => [...root.querySelectorAll('script[type="application/json"]')].filter(s => /"comet_sections"|"currMedia"|"creation_story"/.test(s.textContent)).flatMap(s => { try { return [JSON.parse(s.textContent)]; } catch { return []; } });
	// The pages also carry other posts of the same person, under these names.
	const others = /recent_posts|news_feed|timeline|related|suggest/i;
	const search = (value, good) => {
		if (!value || typeof value !== 'object') return null;
		if (good(value)) return value;
		for (const key in value) if (!others.test(key)) { const hit = search(value[key], good); if (hit) return hit; }
		return null;
	};
	const first = (list, good) => { for (const one of list) { const hit = search(one, good); if (hit) return hit; } return null; };
	const isStory = o => o.comet_sections?.content?.story && ('attachments' in o || 'post_id' in o);

	const parts = story => {
		const inner = story.comet_sections?.content?.story || story;
		const list = story.attachments?.length ? story.attachments : inner.attachments || [];
		const ids = [];
		let video = false;
		let link = '';
		let count = 0;
		for (const a of list) {
			const shown = a.styles?.attachment || {};
			const many = a.all_subattachments?.nodes?.length ? a.all_subattachments : shown.all_subattachments;
			count = Math.max(count, many?.count || 0);
			for (const media of many?.nodes?.length ? many.nodes.map(n => n.media) : [a.media?.id ? a.media : shown.media]) {
				if (media?.__typename === 'Photo' && media.id) ids.push(String(media.id));
				else if (media?.__typename === 'Video') video = true;
			}
			link ||= shown.story_attachment_link_renderer?.attachment?.web_link?.url || shown.web_link?.url || '';
		}
		const text = inner.message?.text || inner.comet_sections?.message?.story?.message?.text || inner.comet_sections?.message_container?.story?.message?.text || story.message?.text || '';
		return { text, ids, count, video, link, by: (story.actors || inner.actors || [])[0]?.name || '', url: story.permalink_url || inner.wwwURL || '' };
	};

	let post = null;
	const pages = data(document);
	const story = first(pages, isStory);
	const single = first(pages, o => o.currMedia?.id)?.currMedia;
	const reel = first(pages, o => typeof o.creation_story?.message?.text === 'string');
	if (story) {
		post = parts(story);
		const shared = story.comet_sections.content.story.attached_story || story.attached_story; // the outer one is often empty
		if (shared) {
			const from = parts(shared);
			post = { ...post, by: post.text ? post.by : from.by || post.by, text: post.text || from.text, ids: post.ids.length ? post.ids : from.ids, count: post.ids.length ? post.count : from.count, video: post.video || from.video, link: post.link || from.link };
		}
	} else if (single) {
		const words = first(pages, o => typeof o.message?.text === 'string');
		const owner = first(pages, o => o.owner?.name);
		post = { text: words?.message.text || '', ids: [String(single.id)], video: single.__typename === 'Video', link: '', by: owner?.owner.name || '', url: '' };
		if (post.video) post.ids = [];
	} else if (reel) {
		const made = reel.creation_story;
		post = { text: made.message.text, ids: [], video: true, link: '', by: made.short_form_video_context?.video_owner?.name || first([reel], o => o.owner?.name)?.owner.name || '', url: '' };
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
	// Each photo's own page names its full size; the post shows a small one.
	const photos = await Promise.all(ids.slice(0, max).map(async id => {
		const html = await fetch(`/photo/?fbid=${encodeURIComponent(id)}`, { headers: { accept: 'text/html' } }).then(r => r.text(), () => '');
		const full = first(data(new DOMParser().parseFromString(html, 'text/html')), o => o.currMedia?.image?.uri && String(o.currMedia.id || id) === id)?.currMedia.image.uri;
		return full || first(pages, o => String(o.id) === id && (o.viewer_image?.uri || o.photo_image?.uri || o.image?.uri));
	}));
	let link = post.link;
	try { const out = new URL(link); if (/^lm?\.facebook\.com$/.test(out.hostname)) link = out.searchParams.get('u') || ''; if (/(^|\.)facebook\.com$/.test(new URL(link).hostname)) link = ''; } catch { link = ''; }
	if (!post.text && !ids.length && !link && !post.video) return { code: 'unread' };
	return { ok: true, text: post.text, by: post.by, url: post.url || location.href, video: post.video, link, total: Math.max(ids.length, post.count || 0), photos: photos.map(p => (typeof p === 'string' ? p : p?.viewer_image?.uri || p?.photo_image?.uri || p?.image?.uri)).filter(Boolean) };
}

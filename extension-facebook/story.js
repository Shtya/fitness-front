// How a post is written in Facebook's own data. Runs inside a Facebook tab, for read.js.
// When Facebook changes its data, this is the file to fix for reading.
window.so7bafitRead = (() => {
	const wait = ms => new Promise(done => setTimeout(done, ms));
	const data = (root, has = /"comet_sections"|"currMedia"|"creation_story"/) => [...root.querySelectorAll('script[type="application/json"]')].filter(s => has.test(s.textContent)).flatMap(s => { try { return [JSON.parse(s.textContent)]; } catch { return []; } });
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
		const small = [];
		let video = false;
		let clip = ''; // the number of its video
		let link = '';
		let count = 0;
		for (const a of list) {
			const shown = a.styles?.attachment || {};
			const many = a.all_subattachments?.nodes?.length ? a.all_subattachments : shown.all_subattachments;
			count = Math.max(count, many?.count || 0);
			for (const media of many?.nodes?.length ? many.nodes.map(n => n.media) : [a.media?.id ? a.media : shown.media]) {
				if (media?.__typename === 'Photo' && media.id) { ids.push(String(media.id)); small.push((media.photo_image || media.image || media.viewer_image || (many?.nodes?.length ? null : shown.media?.photo_image || shown.media?.image))?.uri || ''); }
				else if (media?.__typename === 'Video') {
					video = true;
					if (!clip && media.id) clip = String(media.id);
				}
			}
			if (clip && !ids.length && !small.length) { const cover = search(a, o => o.preferred_thumbnail?.image?.uri || o.thumbnailImage?.uri); small.push(cover?.preferred_thumbnail?.image?.uri || cover?.thumbnailImage?.uri || ''); }
			link ||= shown.story_attachment_link_renderer?.attachment?.web_link?.url || shown.web_link?.url || '';
		}
		const text = inner.message?.text || inner.comet_sections?.message?.story?.message?.text || inner.comet_sections?.message_container?.story?.message?.text || story.message?.text || '';
		return { text, ids, small: ids.length ? small.slice(-ids.length) : small, count, video, clip, link, by: (story.actors || inner.actors || [])[0]?.name || '', url: story.permalink_url || inner.wwwURL || '' };
	};

	/** A post with what it shares: the outer one is often empty. */
	const whole = story => {
		const number = key => { const hit = search(story, o => typeof (o[key]?.count ?? o[key]) === 'number'); return hit ? hit[key].count ?? hit[key] : null; };
		let post = parts(story);
		const shared = story.comet_sections.content.story.attached_story || story.attached_story;
		if (shared) {
			const from = parts(shared);
			post = { ...post, by: post.text ? post.by : from.by || post.by, text: post.text || from.text, ids: post.ids.length ? post.ids : from.ids, small: post.ids.length || post.clip ? post.small : from.small, count: post.ids.length ? post.count : from.count, video: post.video || from.video, clip: post.clip || from.clip, link: post.link || from.link };
		}
		return { ...post, at: number('creation_time'), reactions: number('reaction_count') };
	};

	/** Every post in the data, in its order. What a post shares is not a post of its own. */
	const stories = value => {
		if (!value || typeof value !== 'object') return [];
		if (isStory(value)) return [value];
		return Object.values(value).flatMap(stories);
	};

	/** Facebook answers with one piece of data to a line. */
	const lines = text => text.split('\n').flatMap(line => { try { return [JSON.parse(line)]; } catch { return []; } });

	/** The address a post points to, outside Facebook. */
	const outside = address => {
		let link = address;
		try { const out = new URL(link); if (/^lm?\.facebook\.com$/.test(out.hostname)) link = out.searchParams.get('u') || ''; if (/(^|\.)facebook\.com$/.test(new URL(link).hostname)) link = ''; } catch { link = ''; }
		return link;
	};

	/** Each photo's own page names its full size; the post shows a small one. */
	const full = async (ids, pages) => {
		const photos = await Promise.all(ids.map(async id => {
			const html = await fetch(`/photo/?fbid=${encodeURIComponent(id)}`, { headers: { accept: 'text/html' } }).then(r => r.text(), () => '');
			const big = first(data(new DOMParser().parseFromString(html, 'text/html')), o => o.currMedia?.image?.uri && String(o.currMedia.id || id) === id)?.currMedia.image.uri;
			const p = big ? null : first(pages, o => String(o.id) === id && (o.viewer_image?.uri || o.photo_image?.uri || o.image?.uri));
			return big || p?.viewer_image?.uri || p?.photo_image?.uri || p?.image?.uri;
		}));
		return photos.filter(Boolean);
	};

	/** The addresses of a whole video with its sound, the best first. They are in the video's own page. */
	const clip = async id => {
		const files = o => {
			const list = search(o, x => x.progressive_urls?.length)?.progressive_urls || [];
			const best = [...list].sort((a, b) => (b.metadata?.quality === 'HD') - (a.metadata?.quality === 'HD')).map(x => x.progressive_url);
			const old = search(o, x => x.browser_native_hd_url || x.browser_native_sd_url || x.playable_url) || {};
			return [...best, old.browser_native_hd_url, old.playable_url_quality_hd, old.browser_native_sd_url, old.playable_url].filter(Boolean);
		};
		for (const path of ['/watch/?v=', '/reel/']) {
			const html = await fetch(path + encodeURIComponent(id), { headers: { accept: 'text/html' } }).then(r => r.text(), () => '');
			const pages = data(new DOMParser().parseFromString(html, 'text/html'), /"browser_native_|"playable_url|"progressive_url/);
			const mine = first(pages, o => String(o.id) === id && files(o).length);
			if (mine) return [...new Set(files(mine))];
		}
		return [];
	};

	return { wait, clip, data, first, lines, stories, isStory, whole, full, outside };
})();

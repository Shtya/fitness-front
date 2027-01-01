// Carries messages between the Social page and the extension. The page never talks to Facebook itself.
const say = message => window.postMessage({ so7bafitPoster: 'answer', ...message }, location.origin);

window.addEventListener('message', event => {
	const ask = event.data;
	if (event.source !== window || event.origin !== location.origin || ask?.so7bafitPoster !== 'ask') return;
	const { id, type } = ask;
	try {
		if (type === 'post') {
			// A port, not one message: it stays open while a video uploads and carries the steps back.
			const port = chrome.runtime.connect({ name: 'post' });
			let over = false;
			port.onMessage.addListener(m => { over ||= Boolean(m.result); say({ id, ...m }); });
			port.onDisconnect.addListener(() => { void chrome.runtime.lastError; if (!over) say({ id, result: { ok: false, code: 'lost' } }); });
			port.postMessage(ask.job);
		} else chrome.runtime.sendMessage({ type, posts: ask.posts, page: ask.page, account: ask.account, name: ask.name, url: ask.url, ids: ask.ids, most: ask.most, words: ask.words }).then(result => say({ id, result }), () => say({ id, result: null }));
	} catch {
		say({ id, result: null }); // the extension was updated or removed while this page was open
	}
});

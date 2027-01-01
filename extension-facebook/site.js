// Carries messages between the Social page and the extension. The page never talks to Facebook itself.
// A post's time came and this tab shows the Social page: it is posted from here, with no new tab.
chrome.runtime.onMessage.addListener((message, sender, answer) => {
	if (message.type === 'here') return void answer({ here: true });
	if (message.type !== 'due') return;
	if (!message.origins.includes(location.origin) || !/\/dashboard\/social\/?$/.test(location.pathname)) return void answer({ taken: false });
	const heard = event => {
		if (event.source !== window || event.data?.so7bafitPoster !== 'taken' || event.data.id !== message.id) return;
		window.removeEventListener('message', heard);
		answer({ taken: true });
	};
	window.addEventListener('message', heard);
	setTimeout(() => window.removeEventListener('message', heard), 5000);
	window.postMessage({ so7bafitPoster: 'due', id: message.id }, location.origin);
	return true;
});

const say = message => window.postMessage({ so7bafitPoster: 'answer', ...message }, location.origin);

window.addEventListener('message', event => {
	const ask = event.data;
	if (event.source !== window || event.origin !== location.origin || ask?.so7bafitPoster !== 'ask') return;
	const { id, type } = ask;
	try {
		if (type === 'post' || type === 'clip') {
			// A port, not one message: it stays open while a video uploads and carries the steps, or a video in pieces, back.
			const port = chrome.runtime.connect({ name: type });
			let over = false;
			port.onMessage.addListener(m => { over ||= Boolean(m.result); say({ id, ...m }); });
			port.onDisconnect.addListener(() => { void chrome.runtime.lastError; if (!over) say({ id, result: { ok: false, code: 'lost' } }); });
			port.postMessage(ask.job);
		} else chrome.runtime.sendMessage({ type, posts: ask.posts, page: ask.page, account: ask.account, name: ask.name, url: ask.url, ids: ask.ids, most: ask.most, words: ask.words }).then(result => say({ id, result }), () => say({ id, result: null }));
	} catch {
		say({ id, result: type === 'plan' ? { gone: true } : null }); // the extension was updated or removed while this page was open
	}
});

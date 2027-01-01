importScripts('config.js', 'facebook.js', 'accounts.js', 'read.js');

const PIECE = 4 * 1024 * 1024;
const MAX_FILES = 10;
const LATE_MS = 6 * 60 * 60_000;
const SOON_MS = 10 * 60_000; // a Social page that opened by itself stays for a post that is this near
const NEXT_MS = 60_000; // and the Facebook tab only for one that is this near
const WAIT_MS = 35_000; // an alarm may not ring sooner than half a minute, so a nearer post is waited for
const QUIET_MS = 45_000; // a page that says nothing for this long is not going to post
const sleep = ms => new Promise(done => setTimeout(done, ms));
const own = url => CONFIG.sites.includes(url ? new URL(url).origin : '');

// ── When a post's time comes ───────────────────────────────────────────────
// Only the ids and times are kept here. At the time the Social page gets the id: it knows whether the post is still
// wanted, takes it so that no other computer posts it too, and writes down what happened. One after the other: one
// Facebook tab is enough for all of them.

chrome.runtime.onMessage.addListener((message, sender, answer) => {
	if (!own(sender.url)) return;
	if (message.type === 'hello') answer({ version: chrome.runtime.getManifest().version, accounts: true, read: true, feed: true, most: true, tab: true, clip: true });
	else if (message.type === 'read') readPost(message.url).then(answer, error => answer({ ok: false, code: error.code || 'unread' }));
	else if (message.type === 'feed') (posting ? Promise.resolve({ ok: false, code: 'busy' }) : (reading = readFeed(message.url, sender.tab, message.most, message.words))).then(answer, error => answer({ ok: false, code: error.code || 'unread' }));
	else if (message.type === 'photos') readPhotos(message.ids).then(answer, () => answer({ ok: false }));
	else if (Object.hasOwn(ACCOUNTS, message.type)) (posting && message.type !== 'accounts' ? Promise.resolve({ ok: false, code: 'busy' }) : ACCOUNTS[message.type](message)).then(answer, error => answer({ ok: false, code: error.code || 'changed' }));
	else if (message.type === 'plan') plan(message.posts, message.page, sender.tab.id).then(ids => answer({ ok: true, ids }));
	else if (message.type === 'over') { over = message.ids?.[0]; answer({ ok: true }); }
	else if (message.type === 'close') { answer({ ok: true }); near(SOON_MS).then(yes => yes || chrome.tabs.remove(sender.tab.id).catch(() => {})); }
	return true;
});

/** Answers the ids whose time has come and that still wait for their turn. */
async function plan(posts, page, tab) {
	const site = new URL(page);
	if (!own(site.href)) return [];
	const { pages = {} } = await chrome.storage.session.get('pages');
	await chrome.storage.session.set({ pages: { ...pages, [site.origin]: tab } });
	// Two sites (the live one and a local one) keep their plans apart.
	const { plans = {} } = await chrome.storage.local.get('plans');
	const next = (posts || []).slice(0, 500).map(p => ({ id: String(p.id), at: Number(p.at) })).filter(p => /^[0-9a-f-]{36}$/.test(p.id) && p.at > 0);
	// The page lists only what is still ahead. One whose time has come waits here for its turn.
	const due = (plans[site.origin]?.posts || []).filter(p => p.at <= Date.now() && p.at > Date.now() - LATE_MS && !next.some(n => n.id === p.id));
	plans[site.origin] = { page: site.origin + site.pathname, seen: Date.now(), posts: [...next, ...due] };
	await chrome.storage.local.set({ plans });
	// Chrome puts pages nobody looks at to sleep, and this one still has posts to send.
	await chrome.tabs.update(tab, { autoDiscardable: !(next.length + due.length) }).catch(() => {});
	await setAlarm();
	// The rest were paused or deleted: the Facebook tab kept for them has nothing to wait for.
	if (!posting && !await near(NEXT_MS)) await letGo();
	return due.map(p => p.id);
}

/** Every post once, the soonest first. Both sites can list the same post; the page he used last is the one that is right. */
async function line() {
	const { plans = {} } = await chrome.storage.local.get('plans');
	const all = new Map();
	for (const { page, posts } of Object.values(plans).sort((a, b) => (b.seen || 0) - (a.seen || 0))) {
		for (const p of posts) {
			if (p.at < Date.now() - LATE_MS || !own(page)) continue;
			if (all.has(p.id)) all.get(p.id).pages.push(page); else all.set(p.id, { ...p, pages: [page] });
		}
	}
	return [...all.values()].sort((a, b) => a.at - b.at);
}

async function takeOff(id) {
	const { plans = {} } = await chrome.storage.local.get('plans');
	for (const mine of Object.values(plans)) mine.posts = mine.posts.filter(p => p.id !== id);
	await chrome.storage.local.set({ plans });
}

/** Is another post about to go out? */
const near = async ms => (await line()).some(p => p.at < Date.now() + ms);

async function setAlarm() {
	await chrome.alarms.clearAll();
	const [next] = await line();
	if (next) chrome.alarms.create('next', { when: Math.max(next.at, Date.now() + 1000) });
}

chrome.runtime.onStartup.addListener(setAlarm);
chrome.runtime.onInstalled.addListener(setAlarm);
chrome.alarms.onAlarm.addListener(() => { drain(); });

/** Posts can be seconds apart and one takes longer than that, so each waits for the one before it. The list stays in storage: if Chrome stops this worker, the next alarm goes on from there. */
async function drain() {
	if (draining) return;
	draining = true;
	const awake = setInterval(() => chrome.runtime.getPlatformInfo(), 20000);
	try {
		for (;;) {
			await reading.catch(() => {});
			for (let seen; seen !== last; ) { seen = last; await seen; }
			const [next] = await line();
			if (!next || next.at > Date.now() + WAIT_MS) break;
			if (next.at > Date.now()) { await sleep(Math.min(1000, next.at - Date.now())); continue; } // it may be paused meanwhile
			await takeOff(next.id);
			over = '';
			if (!await callPage(next)) await openPage(`${next.pages[0]}?run=${next.id}`);
			for (let quiet = 0; quiet < QUIET_MS && over !== next.id; quiet = posting ? 0 : quiet + 250) await sleep(250);
		}
	} finally {
		draining = false;
		clearInterval(awake);
		await setAlarm();
		if (!posting && !await near(NEXT_MS)) await letGo();
	}
}

const ask = (tab, message) => Promise.race([chrome.tabs.sendMessage(tab, message).catch(() => null), sleep(2500).then(() => null)]);

/** Any Social page that is open does it, wherever it is. Tabs of other sites do not hear this. */
async function callPage({ id, pages }) {
	const origins = pages.map(page => new URL(page).origin);
	const { pages: known = {} } = await chrome.storage.session.get('pages');
	const first = origins.map(o => known[o]).filter(Boolean);
	const tabs = (await chrome.tabs.query({})).map(t => t.id).filter(t => !first.includes(t));
	for (const tab of [...first, ...tabs]) if ((await ask(tab, { type: 'due', id, origins }))?.taken) return true;
	return false;
}

/** No Social page is open. One is opened behind what he is looking at, and used again for the posts after it. */
async function openPage(url) {
	const { opened } = await chrome.storage.session.get('opened');
	if (opened && (await ask(opened, { type: 'here' }))?.here) return void await chrome.tabs.update(opened, { url });
	const window = await chrome.windows.getLastFocused({ windowTypes: ['normal'] }).catch(() => null);
	const tab = window ? await chrome.tabs.create({ windowId: window.id, url, active: false }) : (await chrome.windows.create({ url, focused: false })).tabs[0];
	await chrome.storage.session.set({ opened: tab.id });
}

/** In front, for reading a list of posts he has just asked for. Posting never comes in front. */
async function openTab(url) {
	const window = await chrome.windows.getLastFocused({ windowTypes: ['normal'] }).catch(() => null);
	if (!window) return (await chrome.windows.create({ url, focused: true })).tabs[0];
	if (window.state === 'minimized') await chrome.windows.update(window.id, { focused: true });
	return chrome.tabs.create({ windowId: window.id, url, active: true });
}

// ── Posting ────────────────────────────────────────────────────────────────

let last = Promise.resolve(); // one at a time
let draining = false; // posts whose time came are being handed to the page
let over = ''; // the one the page has just finished with
let reading = Promise.resolve(); // a list of posts being read in front
let posting = false; // accounts are not switched under a post

chrome.runtime.onConnect.addListener(port => {
	if (!own(port.sender?.url)) return port.disconnect();
	if (port.name === 'clip') return port.onMessage.addListener(job => readClip(String(job.id || ''), piece => port.postMessage({ piece })).catch(() => ({ ok: false, code: 'unread' })).then(result => { try { port.postMessage({ result }); port.disconnect(); } catch { /* the page was closed */ } }));
	if (port.name !== 'post') return port.disconnect();
	port.onMessage.addListener(job => {
		const tell = message => { try { port.postMessage(message); } catch { /* the page was closed; the post still goes on */ } };
		last = last.then(() => publish(job, step => tell({ step }))).then(result => tell({ result }), error => tell({ result: { ok: false, clicked: Boolean(error.clicked), code: error.clicked ? 'unsure' : error.code || 'lost', detail: String(error.message || error).slice(0, 200) } })).then(() => port.disconnect());
	});
});

const failure = (code, more) => Object.assign(new Error(more?.at || more?.who || code), { code });

async function publish(job, step) {
	const text = String(job.text || '');
	const media = (job.files || []).slice(0, MAX_FILES);
	if (!text.trim() && !media.length) throw failure('empty');
	if (media.some(f => !CONFIG.files.some(base => String(f.url).startsWith(base)))) throw failure('files', { at: 'address' });
	// Chrome stops a worker after 30 quiet seconds, and Facebook can take minutes over a video.
	const awake = setInterval(() => chrome.runtime.getPlatformInfo(), 20000);
	posting = true;
	let account;
	try {
		account = await borrow(job.name, String(job.account || ''));
		return await go(text, media, account.sure ? '' : job.name || '', step);
	} finally {
		await account?.back().catch(() => {});
		posting = false;
		clearInterval(awake);
	}
}

async function go(text, media, name, step) {
	step('files');
	const files = [];
	for (const f of media) {
		const r = await fetch(f.url).catch(() => null);
		if (!r?.ok) throw failure('files', { at: String(r?.status || 'network') });
		files.push({ type: f.type, bytes: new Uint8Array(await r.arrayBuffer()) });
	}

	try {
		await fill(text, files, name, step, await facebookTab());
	} catch (error) {
		// Facebook did not draw its box behind the others. Once more in a small window of its own, which does not take the keyboard.
		if (error.code !== 'changed' || error.touched) throw error;
		await letGo();
		await fill(text, files, name, step, await facebookTab(true));
	}
	return { ok: true, clicked: true };
}

async function fill(text, files, name, step, tab) {
	step('open');
	const run = async (func, ...args) => {
		const [out] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: 'MAIN', func, args });
		return out?.result;
	};
	const must = (answer = { code: 'changed' }) => { if (!answer?.ok) throw failure(answer?.code || 'changed', answer); };
	let clicked = false;
	let touched = false; // something of ours is in the box
	try {
		await loaded(tab.id);
		const box = await run(openBox, name);
		if (box?.code === 'account') box.who = await readName(tab.id, acting(await personal()) || signedIn(await personal())) || box.who;
		must(box);
		step('fill');
		touched = true;
		for (const [index, f] of files.entries()) for (let i = 0; i < f.bytes.length; i += PIECE) await run(addPiece, { index, type: f.type, name: `photo-${index + 1}.${f.type === 'image/jpeg' ? 'jpg' : 'mp4'}` }, base64(f.bytes.subarray(i, i + PIECE)));
		const full = await run(fillBox, text);
		if (full?.at === 'empty') touched = false;
		must(full);
		step('post');
		clicked = true; // from here on nobody may post it again without looking
		const result = await run(pressPost);
		if (result?.clicked === false) clicked = false;
		must(result);
	} catch (error) {
		// Something of his may be in this tab, so it stays for him to look at. One with nothing in it is closed.
		await chrome.storage.session.set({ facebook: touched ? null : { id: tab.id, done: true } });
		if (!touched && !await near(NEXT_MS)) await letGo();
		throw Object.assign(error, { clicked, touched });
	}
	// Facebook goes on sending after its box closes, a video most of all.
	await sleep(files.some(f => f.type.startsWith('video')) ? 15000 : 5000);
	await chrome.storage.session.set({ facebook: { id: tab.id, done: true } });
	if (!await near(NEXT_MS)) await letGo();
}

/** One Facebook tab for all the posts, behind whatever he is looking at: it never comes in front. A tab he took somewhere else is his. */
async function facebookTab(apart) {
	const url = `${CONFIG.facebook}?view=quiet`; // quiet.js runs at this address only
	const { facebook } = await chrome.storage.session.get('facebook');
	const old = !apart && facebook && await chrome.tabs.get(facebook.id).catch(() => null);
	if (old?.url?.startsWith(CONFIG.facebook) && new URL(old.url).pathname === '/') {
		await inTab(old.id, () => { window.so7bafitOld = true; });
		await chrome.tabs.update(old.id, { url });
		for (let i = 0; i < 60 && await inTab(old.id, () => window.so7bafitOld) !== undefined; i++) await sleep(250); // until the page before is gone
		return old;
	}
	const window = await chrome.windows.getLastFocused({ windowTypes: ['normal'] }).catch(() => null);
	const corner = window?.width > 760 && window.state !== 'minimized' ? { left: window.left + window.width - 720, top: window.top + Math.max(0, window.height - 660) } : {};
	const tab = window && !apart ? await chrome.tabs.create({ windowId: window.id, url, active: false }) : (await chrome.windows.create({ url, type: 'popup', focused: false, width: 700, height: 640, ...corner })).tabs[0];
	await chrome.tabs.update(tab.id, { autoDiscardable: false, muted: true }).catch(() => {});
	return tab;
}

/** Closes the Facebook tab after the last post. One that stopped halfway stays for him to look at. */
async function letGo() {
	const { facebook } = await chrome.storage.session.get('facebook');
	if (!facebook?.done) return;
	await chrome.storage.session.remove('facebook');
	await chrome.tabs.remove(facebook.id).catch(() => {});
}

async function loaded(id) {
	for (let i = 0; i < 120; i++) {
		const tab = await chrome.tabs.get(id);
		if (tab.status === 'complete') return;
		await new Promise(done => setTimeout(done, 500));
	}
	throw failure('slow');
}

function base64(bytes) {
	let text = '';
	for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	return btoa(text);
}

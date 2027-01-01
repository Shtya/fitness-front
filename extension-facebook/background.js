importScripts('config.js', 'facebook.js', 'accounts.js', 'read.js');

const PIECE = 4 * 1024 * 1024;
const MAX_FILES = 10;
const LATE_MS = 6 * 60 * 60_000;
const SOON_MS = 10 * 60_000; // tabs stay open for a post that is this near
const own = url => CONFIG.sites.includes(url ? new URL(url).origin : '');

// ── When a post's time comes ───────────────────────────────────────────────
// Only the ids and times are kept here. At the time the Social page is opened with the id: it knows whether the post
// is still wanted, takes it so that no other computer posts it too, and writes down what happened.

chrome.runtime.onMessage.addListener((message, sender, answer) => {
	if (!own(sender.url)) return;
	if (message.type === 'hello') answer({ version: chrome.runtime.getManifest().version, accounts: true, read: true, feed: true, most: true, tab: true });
	else if (message.type === 'read') readPost(message.url).then(answer, error => answer({ ok: false, code: error.code || 'unread' }));
	else if (message.type === 'feed') (posting ? Promise.resolve({ ok: false, code: 'busy' }) : (reading = readFeed(message.url, sender.tab, message.most, message.words))).then(answer, error => answer({ ok: false, code: error.code || 'unread' }));
	else if (message.type === 'photos') readPhotos(message.ids).then(answer, () => answer({ ok: false }));
	else if (Object.hasOwn(ACCOUNTS, message.type)) (posting && message.type !== 'accounts' ? Promise.resolve({ ok: false, code: 'busy' }) : ACCOUNTS[message.type](message)).then(answer, error => answer({ ok: false, code: error.code || 'changed' }));
	else if (message.type === 'plan') plan(message.posts, message.page, sender.tab.id).then(() => answer({ ok: true }));
	else if (message.type === 'close') { answer({ ok: true }); near().then(yes => yes || chrome.tabs.remove(sender.tab.id).catch(() => {})); }
	return true;
});

async function plan(posts, page, tab) {
	const site = new URL(page);
	if (!own(site.href)) return;
	const { pages = {} } = await chrome.storage.session.get('pages');
	await chrome.storage.session.set({ pages: { ...pages, [site.origin]: tab } });
	// Two sites (the live one and a local one) keep their plans apart.
	const { plans = {} } = await chrome.storage.local.get('plans');
	const next = (posts || []).slice(0, 500).map(p => ({ id: String(p.id), at: Number(p.at) })).filter(p => /^[0-9a-f-]{36}$/.test(p.id) && p.at > 0);
	// The page lists only what is still ahead. One whose time has just come waits for its alarm, which takes it off.
	const due = (plans[site.origin]?.posts || []).filter(p => p.at <= Date.now() && p.at > Date.now() - LATE_MS && !next.some(n => n.id === p.id));
	plans[site.origin] = { page: site.origin + site.pathname, posts: [...next, ...due] };
	await chrome.storage.local.set({ plans });
	await setAlarms(plans);
	// The rest were paused or deleted: the Facebook tab kept for them has nothing to wait for.
	if (!posting && !await near()) await letGo();
}

/** Is another post about to go out? */
async function near() {
	const { plans = {} } = await chrome.storage.local.get('plans');
	return waiting > 0 || Object.values(plans).some(p => p.posts.some(x => x.at > Date.now() - LATE_MS && x.at < Date.now() + SOON_MS));
}

async function setAlarms(plans) {
	await chrome.alarms.clearAll();
	for (const { page, posts } of Object.values(plans)) {
		for (const p of posts) if (p.at > Date.now() - LATE_MS) chrome.alarms.create(`${page}?run=${p.id}`, { when: Math.max(p.at + 1000, Date.now() + 5000) });
	}
}

const again = async () => setAlarms((await chrome.storage.local.get('plans')).plans || {});
chrome.runtime.onStartup.addListener(again);
chrome.runtime.onInstalled.addListener(again);

chrome.alarms.onAlarm.addListener(async ({ name: url }) => {
	const { plans = {} } = await chrome.storage.local.get('plans');
	const [page, id] = url.split('?run=');
	const mine = Object.values(plans).find(p => p.page === page);
	const post = mine?.posts.find(p => p.id === id);
	if (!post || !own(url)) return;
	mine.posts = mine.posts.filter(p => p !== post);
	await chrome.storage.local.set({ plans });
	if (Date.now() - post.at < LATE_MS) { waiting++; turn = turn.then(() => openInTurn(url, id)).catch(() => {}); }
});

/** Posts can be a minute apart and one can take longer than that. A new tab in front would stop the one being filled, so each waits for the one before it. */
async function openInTurn(url, id) {
	const awake = setInterval(() => chrome.runtime.getPlatformInfo(), 20000);
	try {
		await reading.catch(() => {});
		for (let seen; seen !== last; ) { seen = last; await seen; }
		const before = last;
		if (!await callPage(url, id)) await openTab(url);
		for (let i = 0; i < 40 && last === before; i++) await new Promise(done => setTimeout(done, 500)); // until the page hands it over
	} finally { waiting--; clearInterval(awake); }
}

/** The Social page that is already open does it. False when it was closed, sleeps, or shows something else. */
async function callPage(url, id) {
	const { pages = {} } = await chrome.storage.session.get('pages');
	const tab = pages[new URL(url).origin];
	if (!tab) return false;
	return Promise.race([chrome.tabs.sendMessage(tab, { type: 'due', id }).then(answer => Boolean(answer?.taken), () => false), new Promise(done => setTimeout(done, 5000, false))]);
}

/** In front: Facebook draws nothing in a tab nobody can see. */
async function openTab(url) {
	const window = await chrome.windows.getLastFocused({ windowTypes: ['normal'] }).catch(() => null);
	if (!window) return (await chrome.windows.create({ url, focused: true })).tabs[0];
	if (window.state === 'minimized') await chrome.windows.update(window.id, { focused: true });
	return chrome.tabs.create({ windowId: window.id, url, active: true });
}

// ── Posting ────────────────────────────────────────────────────────────────

let last = Promise.resolve(); // one at a time
let turn = Promise.resolve(); // the tabs of posts whose time came
let waiting = 0; // how many of them have not started
let reading = Promise.resolve(); // a list of posts being read in front
let posting = false; // accounts are not switched under a post

chrome.runtime.onConnect.addListener(port => {
	if (port.name !== 'post' || !own(port.sender?.url)) return port.disconnect();
	port.onMessage.addListener(job => {
		const tell = message => { try { port.postMessage(message); } catch { /* the page was closed; the post still goes on */ } };
		last = last.then(() => publish(job, step => tell({ step }), port.sender.tab)).then(result => tell({ result }), error => tell({ result: { ok: false, clicked: Boolean(error.clicked), code: error.clicked ? 'unsure' : error.code || 'lost', detail: String(error.message || error).slice(0, 200) } })).then(() => port.disconnect());
	});
});

const failure = (code, more) => Object.assign(new Error(more?.at || more?.who || code), { code });

async function publish(job, step, from) {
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
		return await go(text, media, account.sure ? '' : job.name || '', step, from);
	} finally {
		await account?.back().catch(() => {});
		posting = false;
		clearInterval(awake);
	}
}

async function go(text, media, name, step, from) {
	step('files');
	const files = [];
	for (const f of media) {
		const r = await fetch(f.url).catch(() => null);
		if (!r?.ok) throw failure('files', { at: String(r?.status || 'network') });
		files.push({ type: f.type, bytes: new Uint8Array(await r.arrayBuffer()) });
	}

	step('open');
	const { tab, before } = await facebookTab(from);
	const run = async (func, ...args) => {
		const [out] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: 'MAIN', func, args });
		return out?.result;
	};
	const must = (answer = { code: 'changed' }) => { if (!answer?.ok) throw failure(answer?.code || 'changed', answer); };
	let clicked = false;
	let touched = false; // something of ours is in the box
	let result;
	try {
		await loaded(tab.id);
		const box = await run(openBox, name);
		if (box?.code === 'account') box.who = await readName(tab.id, acting(await personal()) || signedIn(await personal())) || box.who;
		must(box);
		step('fill');
		touched = true;
		for (const [index, f] of files.entries()) for (let i = 0; i < f.bytes.length; i += PIECE) await run(addPiece, { index, type: f.type, name: `photo-${index + 1}.${f.type === 'image/jpeg' ? 'jpg' : 'mp4'}` }, base64(f.bytes.subarray(i, i + PIECE)));
		must(await run(fillBox, text));
		step('post');
		clicked = true; // from here on nobody may post it again without looking
		result = await run(pressPost);
		if (result?.clicked === false) clicked = false;
		must(result);
	} catch (error) {
		// He may have to finish something in this tab, so it stays; the next post uses it again only if nothing was put in it.
		await chrome.storage.session.set({ facebook: touched ? null : { id: tab.id } });
		throw Object.assign(error, { clicked });
	}
	// Facebook goes on sending after its box closes, a video most of all.
	await new Promise(done => setTimeout(done, files.some(f => f.type.startsWith('video')) ? 15000 : 5000));
	await chrome.storage.session.set({ facebook: { id: tab.id, done: true } });
	if (!await near()) await letGo();
	if (before) await chrome.tabs.update(before, { active: true }).catch(() => {});
	return { ok: true, clicked: true };
}

/** One Facebook tab for all the posts. A tab he took somewhere else is his. `before`: what he was looking at. */
async function facebookTab(from) {
	const { facebook } = await chrome.storage.session.get('facebook');
	const old = facebook && await chrome.tabs.get(facebook.id).catch(() => null);
	const mine = old?.url?.startsWith(CONFIG.facebook) && new URL(old.url).pathname === '/';
	const window = mine ? await chrome.windows.get(old.windowId) : await chrome.windows.getLastFocused({ windowTypes: ['normal'] }).catch(() => null);
	const [seen] = window ? await chrome.tabs.query({ windowId: window.id, active: true }) : [];
	const before = seen && seen.id !== old?.id ? seen.id : from?.id;
	if (!mine) return { tab: await openTab(CONFIG.facebook), before };
	if (window.state === 'minimized') await chrome.windows.update(window.id, { focused: true });
	await inTab(old.id, () => { window.so7bafitOld = true; });
	await chrome.tabs.update(old.id, { url: CONFIG.facebook, active: true });
	for (let i = 0; i < 60 && await inTab(old.id, () => window.so7bafitOld) !== undefined; i++) await new Promise(done => setTimeout(done, 250)); // until the page before is gone
	return { tab: old, before };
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

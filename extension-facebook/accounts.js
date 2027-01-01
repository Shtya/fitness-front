// The owner's own Facebook accounts on this computer: save the open sign-in, put another one in its place.
// Passwords are never seen: he signs in on Facebook's own page, and only the sign-in cookies it leaves are kept.
// They stay in this browser. The Social page gets ids and names, nothing else.

const MAX_ACCOUNTS = 10;
// These name the browser, not the person, so they stay in place for every account, as when switching on Facebook itself.
const BROWSER_COOKIES = ['datr', 'sb', 'dpr', 'wd', 'locale'];
const WAITING_MS = 30 * 60_000; // how long a sign-in page opened from here may take

// ── Kept encrypted ─────────────────────────────────────────────────────────
// The key cannot be read out by code. It keeps the sign-ins out of a copied settings file, not away from someone
// who is using this same Windows user.

function store(mode, work) {
	return new Promise((done, fail) => {
		const open = indexedDB.open('accounts', 1);
		open.onupgradeneeded = () => open.result.createObjectStore('keys');
		open.onerror = () => fail(open.error);
		open.onsuccess = () => {
			const ask = work(open.result.transaction('keys', mode).objectStore('keys'));
			ask.onsuccess = () => { done(ask.result); open.result.close(); };
			ask.onerror = () => fail(ask.error);
		};
	});
}

let theKey;
const key = () => (theKey ||= (async () => {
	const old = await store('readonly', s => s.get('main'));
	if (old) return old;
	const made = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
	await store('readwrite', s => s.put(made, 'main'));
	return made;
})());

async function lock(value) {
	const iv = crypto.getRandomValues(new Uint8Array(12));
	const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(), new TextEncoder().encode(JSON.stringify(value)));
	return { iv: base64(iv), data: base64(new Uint8Array(data)) };
}

async function unlock({ iv, data }) {
	const bytes = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
	return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(iv) }, await key(), bytes(data))));
}

// ── Cookies ────────────────────────────────────────────────────────────────

const personal = async () => (await chrome.cookies.getAll({ domain: CONFIG.cookies })).filter(c => !BROWSER_COOKIES.includes(c.name));
const address = c => `${c.secure ? 'https' : 'http'}://${c.domain.replace(/^\./, '')}${c.path}`;
/** Facebook can also be used as a Page or a second profile of the same account; then this names it. */
const acting = cookies => cookies.find(c => c.name === 'i_user')?.value || null;
const signedIn = cookies => (cookies.some(c => c.name === 'xs') && cookies.find(c => c.name === 'c_user')?.value) || null;

async function wipe() {
	for (const c of await personal()) await chrome.cookies.remove({ url: address(c), name: c.name });
}

async function put(cookies) {
	for (const c of cookies) {
		if (c.expirationDate && c.expirationDate * 1000 < Date.now()) continue;
		await chrome.cookies.set({
			url: address(c), name: c.name, value: c.value, path: c.path, secure: c.secure, httpOnly: c.httpOnly, sameSite: c.sameSite,
			...(c.hostOnly ? {} : { domain: c.domain }), ...(c.session ? {} : { expirationDate: c.expirationDate }),
		});
	}
}

// ── Saved accounts ─────────────────────────────────────────────────────────

let moving = false; // cookies are being changed by us, not by Facebook
let queue = Promise.resolve(); // one change of the saved list at a time
const inTurn = work => { const next = queue.then(work); queue = next.catch(() => {}); return next; };

const saved = async () => (await chrome.storage.local.get('accounts')).accounts || [];
const write = accounts => chrome.storage.local.set({ accounts });

/** Keeps the sign-in that is open now. Facebook renews it as it is used, so this runs again whenever it changes. */
async function keep(name) {
	const cookies = await personal();
	const id = signedIn(cookies);
	if (!id) return null;
	const all = await saved();
	let mine = all.find(a => a.id === id);
	if (!mine) {
		if (all.length >= MAX_ACCOUNTS) return null;
		all.push(mine = { id, name: '' });
	}
	Object.assign(mine, { name: mine.name || name || '', real: name || mine.real || '', locked: await lock(cookies), expired: false });
	await write(all);
	return id;
}

async function listAccounts() {
	const current = signedIn(await personal());
	const all = (await saved()).map(({ id, name, real, expired }) => ({ id, name, real, expired: Boolean(expired), current: id === current }));
	if (current && !all.some(a => a.current)) all.unshift({ id: current, name: '', current: true, unsaved: true });
	return all;
}

/** Puts a saved sign-in in place of the open one. The open one is saved first, so nobody is ever lost. */
async function swap(id) {
	const next = (await saved()).find(a => a.id === id);
	if (!next) return false;
	const cookies = await unlock(next.locked);
	if (await keepOpen() === id) return true; // already open, and newer than the saved copy
	moving = true;
	try { await wipe(); await put(cookies); } finally { moving = false; }
	return true;
}

const facebookTabs = () => chrome.tabs.query({ url: CONFIG.tabs });

/** Shows Facebook: a tab that is already open, or a new one. Other Facebook tabs are read again as the new account. */
async function showFacebook(url) {
	const tabs = await facebookTabs();
	const tab = tabs.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0))[0];
	if (!tab) return openTab(url || CONFIG.facebook);
	for (const other of tabs) if (other !== tab || !url) await chrome.tabs.reload(other.id).catch(() => {});
	await chrome.tabs.update(tab.id, { active: true, ...(url ? { url } : {}) });
	await chrome.windows.update(tab.windowId, { focused: true });
	await new Promise(done => setTimeout(done, 400)); // it still says "complete" for the page before
	return tab;
}

async function switchTo(id) {
	if (!await swap(id)) return { ok: false, code: 'gone' };
	const tab = await showFacebook();
	await loaded(tab.id);
	const asks = await inTab(tab.id, () => Boolean(document.querySelector('input[name=pass]')));
	if (signedIn(await personal()) === id && !asks) { nameIt(tab.id, id); return { ok: true }; } // the name in its own turn, after this one
	// Facebook ended that sign-in. He can sign in on the page in front of him, and it is saved again.
	await write((await saved()).map(a => (a.id === id ? { ...a, expired: true } : a)));
	await chrome.storage.local.set({ adding: Date.now() });
	return { ok: false, code: 'expired' };
}

/** Saves the open account and shows an empty sign-in page. What he signs in to there is saved by itself. */
async function addAccount() {
	if ((await saved()).length >= MAX_ACCOUNTS) return { ok: false, code: 'full' };
	await keepOpen();
	moving = true;
	try { await wipe(); } finally { moving = false; }
	await chrome.storage.local.set({ adding: Date.now() });
	await showFacebook(CONFIG.login);
	return { ok: true };
}

const inTab = async (tabId, func, ...args) => (await chrome.scripting.executeScript({ target: { tabId }, world: 'MAIN', func, args }).catch(() => []))[0]?.result;

/** The account's own name, as Facebook writes it in its page. Empty when it cannot be found: he can write it himself. */
const readName = (tabId, id) => inTab(tabId, mine => {
	for (const s of document.scripts) {
		const hit = s.textContent.includes(mine) && s.textContent.match(/"USER_ID":"(\d+)","NAME":("(?:[^"\\]|\\.)*")/);
		if (hit && hit[1] === mine) return JSON.parse(hit[2]);
	}
	return '';
}, id);

/** Saves the open account before another takes its place, with its name when a Facebook tab shows it. */
async function keepOpen() {
	const id = signedIn(await personal());
	if (!id) return null;
	if ((await saved()).find(a => a.id === id)?.real) return keep();
	for (const tab of await facebookTabs()) {
		const name = await readName(tab.id, id);
		if (name) return keep(name);
	}
	return keep();
}

async function nameIt(tabId, id) {
	const mine = (await saved()).find(a => a.id === id);
	if (!mine || mine.real) return;
	const name = await readName(tabId, id);
	// His own word for it stays; Facebook's name is kept beside it.
	if (name) await inTurn(async () => write((await saved()).map(a => (a.id === id ? { ...a, name: a.name || name, real: name } : a))));
}

async function rename(id, name) {
	await write((await saved()).map(a => (a.id === id ? { ...a, name: String(name).trim().slice(0, 80) } : a)));
}

let soon;
chrome.cookies.onChanged.addListener(({ cookie }) => {
	if (moving || !['c_user', 'xs'].includes(cookie.name) || !cookie.domain.endsWith(CONFIG.cookies)) return;
	clearTimeout(soon);
	soon = setTimeout(() => inTurn(async () => {
		const id = signedIn(await personal());
		if (!id) return;
		const { adding = 0 } = await chrome.storage.local.get('adding');
		const wanted = Date.now() - adding < WAITING_MS;
		if (!wanted && !(await saved()).some(a => a.id === id)) return; // he signed in by himself: not ours to keep
		await keep();
		if (wanted) await chrome.storage.local.remove('adding');
	}), 1000);
});

// The name is on the page only after it has loaded.
chrome.tabs.onUpdated.addListener(async (tabId, change, tab) => {
	if (change.status !== 'complete' || !tab.url?.startsWith(CONFIG.facebook)) return;
	await new Promise(done => setTimeout(done, 1500));
	const id = signedIn(await personal());
	if (id) await nameIt(tabId, id);
});

const flatName = text => String(text || '').normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();

/** For a post that belongs to another saved account: opens that one. Answers how to go back, and if the right account is surely open. */
const borrow = (name, id) => inTurn(async () => {
	const all = await listAccounts();
	const now = all.find(a => a.current);
	const mine = id ? all.find(a => a.id === id) : all.find(a => !a.unsaved && [a.real, a.name].some(n => n && flatName(n) === flatName(name)));
	const moved = Boolean(mine) && !mine.current && await swap(mine.id);
	const cookies = await personal();
	const sure = Boolean(mine) && signedIn(cookies) === mine.id && !acting(cookies);
	return { sure, back: () => inTurn(async () => { if (moved && now) await swap(now.id); }) };
});

const ACCOUNTS = {
	accounts: async () => ({ list: await listAccounts() }),
	add: () => inTurn(addAccount),
	save: () => inTurn(async () => {
		return { ok: Boolean(await keepOpen()) };
	}),
	switch: ({ account }) => inTurn(() => switchTo(String(account))),
	rename: ({ account, name }) => inTurn(async () => { await rename(String(account), name); return { ok: true }; }),
	forget: ({ account }) => inTurn(async () => { await write((await saved()).filter(a => a.id !== String(account))); return { ok: true }; }),
};

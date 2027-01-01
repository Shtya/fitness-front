// These run inside the Facebook tab, one after the other. Each must stand on its own: Chrome copies only its text.
// They fill Facebook's own post box and press its own button; nothing on the page is read except the name on that box.

/** Opens the post box. Answers { ok } or { code }. `name`: who the box must belong to, empty when that is already known. */
async function openBox(name) {
	const wait = ms => new Promise(done => setTimeout(done, ms));
	const until = async (look, ms) => { for (const end = Date.now() + ms; Date.now() < end; await wait(250)) { const found = look(); if (found) return found; } return null; };
	const box = () => document.querySelector('[role=dialog] [contenteditable=true][role=textbox]');
	const flat = text => String(text || '').normalize('NFKC').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

	const start = await until(() => {
		if (document.querySelector('input[name=pass]')) return 'login';
		// The card at the top: a link to your timeline, the "What's on your mind" button and the photo input.
		let card = document.querySelector('[role=main] input[type=file]');
		while (card && !card.querySelector('a[aria-label]')) card = card.parentElement;
		return card && [...card.querySelectorAll('[role=button]')].find(b => !b.getAttribute('aria-label') && b.innerText.trim());
	}, 45000);
	if (start === 'login') return { code: 'login' };
	if (!start) return { code: 'changed', at: 'card' };
	if (!box()) start.click();
	const words = await until(box, 20000);
	if (!words) return { code: 'changed', at: 'box' };
	await wait(800);
	const dialog = words.closest('[role=dialog]');
	const who = dialog.querySelector('a[aria-label]')?.getAttribute('aria-label') || '';
	if (name && !flat(who).includes(flat(name)) && !flat(dialog.innerText).includes(flat(name))) return { code: 'account', who };
	if (words.innerText.trim() || dialog.querySelector('img[src^="blob:"]')) return { code: 'draft' };
	return { ok: true };
}

/** Collects the files piece by piece: one message to a tab may not carry a whole video. */
function addPiece(file, piece) {
	const all = (window.__so7bafitFiles ||= []);
	(all[file.index] ||= { ...file, pieces: [] }).pieces.push(Uint8Array.from(atob(piece), c => c.charCodeAt(0)));
}

/** Puts the words and files in the box and waits until Facebook is ready to post. */
async function fillBox(text) {
	const wait = ms => new Promise(done => setTimeout(done, ms));
	const bare = value => value.normalize('NFC').replace(/[\s\u200b\ufeff]+/g, '');
	const words = document.querySelector('[role=dialog] [contenteditable=true][role=textbox]');
	const dialog = words?.closest('[role=dialog]');
	if (!dialog) return { code: 'changed', at: 'box' };
	if (text) {
		// A tab behind the others gets the cursor but is not told so.
		let told = false;
		words.addEventListener('focus', () => { told = true; }, { once: true });
		words.focus();
		if (!told) { words.dispatchEvent(new FocusEvent('focus')); words.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); }
		if (!words.contains(getSelection().anchorNode)) { getSelection().selectAllChildren(words); getSelection().collapseToEnd(); }
		document.dispatchEvent(new Event('selectionchange'));
		await wait(200);
		const data = new DataTransfer();
		data.setData('text/plain', text);
		words.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
		await wait(1200);
		if (bare(words.innerText) !== bare(text)) return { code: 'changed', at: bare(words.innerText) ? 'text' : 'empty' };
	}
	const files = window.__so7bafitFiles || [];
	delete window.__so7bafitFiles;
	if (files.length) {
		const input = dialog.querySelector('input[type=file]');
		if (!input) return { code: 'changed', at: 'files' };
		const data = new DataTransfer();
		for (const f of files) data.items.add(new File(f.pieces, f.name, { type: f.type }));
		input.files = data.files;
		input.dispatchEvent(new Event('change', { bubbles: true }));
		await wait(1500);
	}
	// Ready means the button at the bottom has stayed on for a while: it goes off while files are being taken in.
	const names = ['post', 'نشر', 'next', 'التالي'];
	const button = () => [...dialog.querySelectorAll('[role=button]')].reverse().find(b => names.includes((b.innerText || b.getAttribute('aria-label') || '').trim().toLowerCase()));
	let steady = 0;
	for (const end = Date.now() + (files.some(f => f.type.startsWith('video')) ? 600000 : 120000); Date.now() < end; await wait(500)) {
		const b = button();
		const ready = b && b.getAttribute('aria-disabled') !== 'true' && !dialog.querySelector('[role=progressbar]') && (!files.length || dialog.querySelector('img[src^="blob:"], video'));
		steady = ready ? steady + 1 : 0;
		if (steady >= 4) return { ok: true };
	}
	return { code: 'changed', at: button() ? 'wait' : 'button' };
}

/** Presses Post and waits for the box to go away. Answers clicked: false only if Post was never pressed. */
async function pressPost() {
	const wait = ms => new Promise(done => setTimeout(done, ms));
	const words = () => document.querySelector('[role=dialog] [contenteditable=true][role=textbox]');
	const find = list => [...document.querySelectorAll('[role=dialog] [role=button]')].reverse().find(b => list.includes((b.innerText || b.getAttribute('aria-label') || '').trim().toLowerCase()) && b.getAttribute('aria-disabled') !== 'true');
	if (!find(['post', 'نشر'])) {
		find(['next', 'التالي'])?.click();
		for (let i = 0; i < 40 && !find(['post', 'نشر']); i++) await wait(500);
	}
	const post = find(['post', 'نشر']);
	if (!post) return { clicked: false, code: 'changed', at: 'button' };
	post.click();
	for (const end = Date.now() + 180000; Date.now() < end; await wait(500)) if (!words() && !post.isConnected) return { clicked: true, ok: true };
	return { clicked: true, code: 'unsure' };
}

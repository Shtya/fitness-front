'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { fileUrl, social } from './social-lib';
import { accountOf } from './queue';

// The browser extension in /extension-facebook: it puts an approved post on the owner's own profile, in his own browser.
// Without it (a phone, another browser) everything here stays quiet and he posts by hand from the ready screen.

let count = 0;
function ask(type, more = {}, { onStep, timeout = 0 } = {}) {
	return new Promise(resolve => {
		const id = `${Date.now()}-${++count}`;
		let timer;
		const end = value => { clearTimeout(timer); window.removeEventListener('message', hear); resolve(value); };
		const hear = event => {
			if (event.source !== window || event.data?.so7bafitPoster !== 'answer' || event.data.id !== id) return;
			if (event.data.step) onStep?.(event.data.step);
			else end(event.data.result);
		};
		window.addEventListener('message', hear);
		if (timeout) timer = setTimeout(() => end(null), timeout);
		window.postMessage({ so7bafitPoster: 'ask', id, type, ...more }, window.location.origin);
	});
}

// What the extension says → what the server keeps. Once Post was pressed only his eyes can tell.
const PROBLEM = { login: 'login', account: 'account', draft: 'draft_open', changed: 'changed' };
const problemOf = result => (result?.clicked || result?.code === 'lost' ? 'unsure' : PROBLEM[result?.code] || 'busy');

/** { version, running: { id, step } | null, run(post, channel), plan(posts), close() }. version: undefined while asking, null without it. */
export function usePoster(onDue) {
	const [version, setVersion] = useState(undefined);
	const [can, setCan] = useState({}); // an older copy of the extension cannot do everything
	const [running, setRunning] = useState(null);
	const busy = useRef(false);

	useEffect(() => {
		let on = true;
		ask('hello', {}, { timeout: 1500 }).then(found => { if (!on) return; setCan({ accounts: Boolean(found?.accounts), read: Boolean(found?.read), feed: Boolean(found?.feed), most: Boolean(found?.most), tab: Boolean(found?.tab) }); setVersion(found?.version || null); });
		return () => { on = false; };
	}, []);

	// The extension says that a post's time came, and hears back that this page does it.
	const due = useRef(onDue);
	due.current = onDue;
	useEffect(() => {
		const hear = event => {
			if (event.source !== window || event.data?.so7bafitPoster !== 'due') return;
			window.postMessage({ so7bafitPoster: 'taken', id: event.data.id }, window.location.origin);
			due.current(event.data.id);
		};
		window.addEventListener('message', hear);
		return () => window.removeEventListener('message', hear);
	}, []);

	const run = useCallback(async (post, channel) => {
		if (busy.current) return { busy: true };
		busy.current = true;
		setRunning({ id: post.id, step: 'files' });
		try {
			const mine = await social.take(post.id); // the latest words, and no other computer posts it now
			const job = {
				name: channel.name,
				account: accountOf(channel),
				text: [mine.text, mine.link].filter(Boolean).join('\n\n'),
				files: mine.media.map(m => ({ url: fileUrl(m.file), type: m.kind === 'image' ? 'image/jpeg' : 'video/mp4' })),
			};
			const result = await ask('post', { job }, { onStep: step => setRunning({ id: post.id, step }) });
			if (result?.ok) { await social.done(post.id, null); return { ok: true }; }
			const problem = problemOf(result);
			await social.notOut(post.id, problem, result?.detail);
			return { problem };
		} finally {
			busy.current = false;
			setRunning(null);
		}
	}, []);

	const plan = useCallback(posts => ask('plan', { posts, page: window.location.origin + window.location.pathname }, { timeout: 3000 }), []);
	const close = useCallback(() => ask('close', {}, { timeout: 1000 }), []);
	/** read: one post by its link. feed: the posts of a page or a search. photos: some photos by their numbers. The saved Facebook accounts: accounts, add, save, switch, rename, forget. These wait for Facebook to load. */
	const call = useCallback((type, more, timeout = 75000) => ask(type, more, { timeout }), []);
	return { version, ...can, running, run, plan, close, call };
}

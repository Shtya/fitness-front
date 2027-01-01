'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import toast from 'react-hot-toast';
import { ArrowLeftRight, CalendarDays, Layers, Library as Books, LoaderCircle, MessageCircle, Pause, Plus, RefreshCw, UserRound } from 'lucide-react';
import { COPY } from './copy';
import { format, social, tellMenu, wrong } from './social-lib';
import { Btn, Empty, Face, Words } from './parts';
import Accounts from './Accounts';
import Composer from './Composer';
import { Inbox, PostView } from './Comments';
import Handoff, { TurnOnReminder } from './Handoff';
import Install, { canInstall } from './Install';
import Library from './Library';
import Links, { useLoginReturn } from './Links';
import Logins from './Logins';
import Many from './Many';
import Posts from './Posts';
import Paused from './Paused';
import { usePoster } from './poster';
import { addressOf, goOn, pause, pausedIds, sameName, stuck } from './queue';
import { noSource } from './words';
import './social.css';

const ICONS = { posts: CalendarDays, library: Books, comments: MessageCircle, accounts: ArrowLeftRight, links: UserRound };
const TABS = Object.keys(ICONS);
const LOOK_AGAIN_MS = 60000;
const SENDING_MS = 4000;
const OFFERED = 'social:extension-offered';

export default function SocialPage() {
	const locale = useLocale();
	const rtl = locale === 'ar';
	const t = rtl ? COPY.ar : COPY.en;
	const words = useMemo(() => ({ t, f: format(locale, t), locale, rtl }), [t, locale, rtl]);
	const { f } = words;
	const [data, setData] = useState(null);
	const [all, setAll] = useState(null);
	const [failed, setFailed] = useState('');
	const [tab, setTab] = useState('posts');
	const [view, setView] = useState(null); // { write: post | null, day, seed }, { many: true, seed }, { open: id } or { post: id }
	const [busy, setBusy] = useState(false);
	const [stamp, setStamp] = useState(0); // grows when there may be news, so that open lists read again
	const top = useRef(null);
	const poster = usePoster(id => inLine(() => runDue(id)));
	const line = useRef(Promise.resolve()); // posts whose time came, one after the other
	const inLine = work => { line.current = line.current.then(work).catch(() => {}); };
	const byItself = useRef(false); // the extension opened this tab, so it closes again
	const now = useRef({});
	const [install, setInstall] = useState(false);
	const [lined, setLined] = useState([]); // ids whose time came and that wait for the one before them
	const [asked, setAsked] = useState(''); // a post whose time came: the extension opened this tab for it

	const loadPosts = useCallback(() => social.posts().then(next => setAll(old => {
		// Older posts he already asked for stay on the page.
		const last = next.published.at(-1);
		const older = old && last ? old.published.filter(p => new Date(p.publishedAt) < new Date(last.publishedAt)) : [];
		return { ...next, published: [...next.published, ...older], more: older.length ? old.more : next.more };
	})), []);

	// Paused ones are drafts on the server; here they keep their place.
	const posts = useMemo(() => { const ids = pausedIds(); return all && { ...all, open: all.open.map(p => ({ ...p, text: noSource(p.text), held: p.status === 'draft' && Boolean(p.scheduledAt) && ids.includes(p.id), queued: p.status === 'ready' && !p.problem && lined.includes(p.id) })) }; }, [all, lined]);

	const load = useCallback(async () => {
		try {
			const [overview] = await Promise.all([social.overview(), loadPosts()]);
			setData(overview);
			setFailed('');
			setStamp(n => n + 1);
			tellMenu();
			return overview;
		} catch (e) {
			setFailed(e?.response?.status === 404 ? 'old' : 'network');
			return null;
		}
	}, [loadPosts]);

	const refresh = useCallback(async quiet => {
		setBusy(true);
		try { setData(await social.refresh()); await load(); } catch (e) { if (!quiet) toast.error(wrong(e, t)); }
		setBusy(false);
	}, [load, t]);

	useEffect(() => {
		const query = new URLSearchParams(window.location.search);
		if (TABS.includes(query.get('tab'))) setTab(query.get('tab'));
		if (query.get('run')) { setAsked(query.get('run')); window.history.replaceState(null, '', window.location.pathname); }
		const called = query.get('post'); // he came from the reminder
		if (called) { setView({ post: called }); window.history.replaceState(null, '', window.location.pathname); }
		load().then(overview => overview?.channels.some(c => c.active && !c.manual) && refresh(true));
	}, []); // once, when the page opens

	useEffect(() => {
		const id = setInterval(() => document.visibilityState === 'visible' && load(), LOOK_AGAIN_MS);
		return () => clearInterval(id);
	}, [load]);

	now.current = { data, poster, view };
	const send = async (post, quiet) => {
		const channel = now.current.data.channels.find(c => c.id === post.channelId);
		let end;
		try { end = await poster.run(post, channel); } catch (e) { if (!quiet) toast.error(wrong(e, t)); }
		// The same thing would stop every post after it, each with its own error.
		const account = ['account', 'login'].includes(end?.problem);
		if (account) await pause().catch(() => {});
		await load();
		if (end?.ok) { if (!quiet) toast.success(t.isOut); } else if (end?.problem && !(account && !now.current.view)) toast.error(t.problems[end.problem], { duration: 10000 }); // the page itself asks about the account
		return end;
	};
	const runPost = post => inLine(() => send(post));

	const runDue = async id => {
		let end;
		try {
			if (!now.current.data) await load();
			const post = (await social.posts()).open.find(p => p.id === id && ['scheduled', 'ready'].includes(p.status));
			end = post && await send(post, true);
		} finally { poster.over(id); }
		if (byItself.current && !end?.problem) poster.close(); // stays while the next one is near
	};

	const stop = async () => {
		const left = await pause().catch(() => -1);
		await load();
		if (left) toast.error(t.queue.notAll); else toast.success(now.current.poster.running ? t.queue.afterThis : t.queue.done);
	};
	const start = async () => {
		const left = await goOn().catch(() => -1);
		await load();
		if (left) toast.error(t.queue.notAll); else toast.success(t.queue.going);
	};
	/** The account the posts go out from. `id` when the extension knows it. */
	const postFrom = async (name, id) => {
		try { setData(await social.saveProfile(name, addressOf(id))); toast.success(t.queue.nowFrom(name)); return true; } catch (e) { toast.error(wrong(e, t)); return false; }
	};
	const postFromOpen = async name => {
		const open = (await poster.call('accounts'))?.list?.find(a => a.current);
		if (await postFrom(name, open && sameName(open.real || open.name, name) ? open.id : null)) { await new Promise(done => setTimeout(done)); await start(); }
	};

	useEffect(() => {
		if (!asked || !data || !posts || !poster.version) return;
		setAsked('');
		byItself.current = true;
		inLine(() => runDue(asked));
	}, [asked, data, posts, poster.version]); // once: `asked` is cleared as it starts

	// The extension keeps the times, so posts go out while this page is closed.
	const { version: extension, plan } = poster;
	const outdated = Boolean(extension) && !(poster.accounts && poster.read && poster.feed && poster.most && poster.tab && poster.clips);
	const missing = extension === null && Boolean(data?.channels.some(c => c.manual && c.active));

	// Offered once per visit, and again whenever he presses Post without it.
	useEffect(() => {
		if (missing && canInstall() && !sessionStorage.getItem(OFFERED)) setInstall(true);
	}, [missing]);
	const offer = () => { if (missing && canInstall()) setInstall(true); };
	useEffect(() => {
		if (!extension || !data || !all) return;
		const mine = new Set(data.channels.filter(c => c.manual && c.active).map(c => c.id));
		plan(all.open.filter(p => p.status === 'scheduled' && mine.has(p.channelId) && new Date(p.scheduledAt) > new Date()).map(p => ({ id: p.id, at: +new Date(p.scheduledAt) }))).then(got => {
			// The extension was updated under this page and hears it no more until it is opened again.
			if (got?.gone && !now.current.view && !now.current.poster.running) window.location.reload();
			setLined(old => { const next = got?.ids || []; return old.join() === next.join() ? old : next; });
		});
	}, [extension, plan, data, all]);

	const sending = posts?.open.some(p => p.status === 'publishing');
	useEffect(() => {
		if (!sending) return undefined;
		const id = setInterval(() => loadPosts().catch(() => {}), SENDING_MS);
		return () => clearInterval(id);
	}, [sending, loadPosts]);

	const changed = useCallback(() => { load(); }, [load]);
	useLoginReturn(changed, t);

	const go = next => { setTab(next); setView(null); window.history.replaceState(null, '', `?tab=${next}`); };
	const show = next => { setView(next); requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'start' })); };

	const channels = data?.channels.filter(c => c.active) || [];
	const body = () => {
		if (!data || !posts) return failed ? <Empty title={failed === 'old' ? t.oldServer : t.loadFailed}><Btn onClick={load}>{t.retry}</Btn></Empty> : <div className="so-bones" role="status" aria-label={t.loading}><i /><i /><i /></div>;
		if (view && 'write' in view) return <Composer key={view.write?.id || 'new'} post={view.write} seed={view.seed} day={view.day} channels={view.write && !channels.some(c => c.id === view.write.channelId) ? data.channels : channels} auto={Boolean(extension)} poster={poster} onInstall={() => setInstall(true)} onClose={() => setView(null)} onSaved={saved => { go(tab === 'library' && !saved ? 'library' : 'posts'); if (saved && extension) runPost(saved); else { if (saved) { show({ post: saved.id }); offer(); } load(); } }} />;
		if (view?.many) return <Many channels={channels} seed={view.seed} auto={Boolean(extension)} poster={poster} onInstall={() => setInstall(true)} onClose={() => setView(null)} onNow={saved => extension && load().then(() => runPost(saved))} onSaved={async saved => {
			go('posts');
			await load(); // the extension learns the times of the rest before the first one goes out
			if (saved && extension) runPost(saved);
			else if (saved) { show({ post: saved.id }); offer(); }
		}} />;
		const due = view?.post && posts.open.find(p => p.id === view.post);
		if (due && due.status !== 'publishing') return <Handoff key={due.id} post={due} channel={data.channels.find(c => c.id === due.channelId)} onRun={extension ? () => { go('posts'); runPost(due); } : null} onClose={() => setView(null)} onEdit={() => show({ write: due })} onDone={() => { go('posts'); load(); }} />;
		if (view?.open) return <PostView id={view.open} stamp={stamp} onClose={() => { setView(null); load(); }} onCount={changed} />;
		const none = !channels.length;
		if (none && !data.links.length && !posts.open.length && !posts.published.length) return <><h1 className="so-title">{t.title}</h1><Links data={data} extension={extension} onChange={(next, linked) => { setData(next); linked && refresh(true); }} /></>;
		const first = channels[0] || data.channels[0];
		const pages = channels.filter(c => !c.manual);
		const lead = pages[0] || first;
		const openPublished = p => { const manual = data.channels.find(c => c.id === p.channelId)?.manual; if (!manual) show({ open: p.id }); else if (p.permalink) window.open(p.permalink, '_blank', 'noopener'); };
		const mine = data.channels.find(c => c.manual && c.active);
		const held = posts.open.filter(p => p.held);
		const coming = posts.open.filter(p => p.status === 'scheduled' || p.queued).length;
		const trouble = data.channels.find(c => c.syncProblem && c.active) || (none && { syncProblem: 'unlinked' });
		return (
			<>
				<div className="so-head">
				<header className="so-top">
					<div className="so-top__who">
						{first && <Face name={first.name} src={first.pictureUrl} size={56} />}
						<div><h1 dir="auto">{channels.length > 1 ? t.title : first?.name || t.title}</h1>{lead?.manual ? <p>{t.profileTag}</p> : <p>{lead?.syncedAt ? t.checked(f.ago(lead.syncedAt)) : t.neverChecked}<button type="button" className="so-icon" aria-label={t.refresh} title={t.refresh} disabled={busy || none} onClick={() => refresh()}><RefreshCw className={busy ? 'so-spin' : ''} /></button></p>}</div>
					</div>
					<div className="so-top__acts"><Btn icon={Layers} disabled={none} onClick={() => show({ many: true })}>{t.many.open}</Btn><Btn kind="main" icon={Plus} disabled={none} onClick={() => show({ write: null })}>{t.newPost}</Btn></div>
				</header>
				<nav className="so-tabs" role="tablist" aria-label={t.title}>
					{TABS.map(key => { const Icon = ICONS[key]; return <button type="button" role="tab" key={key} aria-selected={tab === key} onClick={() => go(key)}><Icon aria-hidden /><span>{t.tabs[key]}</span>{key === 'comments' && data.waiting > 0 && <b>{f.number(data.waiting)}</b>}</button>; })}
				</nav>
				</div>
				{trouble && tab !== 'links' && <div className="so-note" role="status"><p>{t.problems[trouble.syncProblem] || t.problems.other}</p>{['unlinked', 'token', 'permission'].includes(trouble.syncProblem) && <Btn onClick={() => go('links')}>{t.tabs.links}</Btn>}</div>}
				{poster.running && <div className="so-note is-going" role="status"><LoaderCircle className="so-spin" aria-hidden /><p>{t.step[poster.running.step]}{coming > 0 && <span>{t.queue.left(coming, f.number(coming))}</span>}</p>{coming > 0 && <Btn icon={Pause} onClick={stop}>{t.queue.pause}</Btn>}</div>}
				<Paused held={held} stopped={posts.open.filter(stuck)} channel={mine} onGoOn={start} onPostFrom={postFromOpen} />
				{!['links', 'accounts', 'library'].includes(tab) && !extension && channels.some(c => c.manual) && <TurnOnReminder />}
				{outdated && canInstall() && <div className="so-note is-computer"><p>{t.acc.old}</p><Btn kind="main" onClick={() => setInstall(true)}>{t.acc.update}</Btn></div>}
				{tab === 'posts' && missing && <div className="so-note is-computer"><p>{t.extMissing}</p><Btn onClick={() => setInstall(true)}>{t.extHow}</Btn></div>}
				<div className="so-panel" role="tabpanel">
					{tab === 'posts' && <Posts data={posts} running={poster.running?.id} channels={data.channels} reload={load} onOpen={openPublished} onPause={poster.running ? null : stop} onPost={p => { show({ post: p.id }); offer(); }} onEdit={p => show({ write: p })} onAdd={day => !none && show({ write: null, day })} onMore={async () => { const next = await social.posts(posts.published.at(-1).publishedAt); setAll(old => ({ ...old, published: [...old.published, ...next.published], more: next.more })); }} />}
					{tab === 'library' && <Library data={posts} reload={load} onAdd={() => !none && show({ write: null })} onReuse={list => { if (none) return; if (list.length === 1) show({ write: null, seed: list[0] }); else show({ many: true, seed: list }); }} />}
					{tab === 'comments' && !pages.length && <Empty icon={MessageCircle} title={t.profileComments}><p>{t.profileCommentsText}</p><a className="so-btn" href="https://www.facebook.com/notifications" target="_blank" rel="noreferrer">{t.openNotifications}</a></Empty>}
					{tab === 'comments' && pages.length > 0 && <Inbox stamp={stamp} onOpenPost={p => show({ open: p.id })} onCount={() => social.overview().then(setData, () => {}).then(tellMenu)} />}
					{tab === 'accounts' && <><Accounts poster={poster} channel={mine} onPostFrom={postFrom} onInstall={canInstall() ? () => setInstall(true) : null} /><Logins /></>}
					{tab === 'links' && <Links data={data} extension={extension} onChange={(next, linked) => { setData(next); linked ? refresh(true) : load(); }} />}
				</div>
			</>
		);
	};
	return <Words.Provider value={words}><div ref={top} className="so" dir={rtl ? 'rtl' : 'ltr'}>{body()}</div>{install && (!extension || outdated) && <Install update={outdated} onClose={() => { sessionStorage.setItem(OFFERED, '1'); setInstall(false); }} />}</Words.Provider>;
}

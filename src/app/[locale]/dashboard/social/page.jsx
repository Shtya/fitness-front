'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import toast from 'react-hot-toast';
import { ArrowLeftRight, CalendarDays, Layers, LoaderCircle, MessageCircle, Plus, RefreshCw, UserRound } from 'lucide-react';
import { COPY } from './copy';
import { format, social, tellMenu, wrong } from './social-lib';
import { Btn, Empty, Face, Words } from './parts';
import Accounts from './Accounts';
import Composer from './Composer';
import { Inbox, PostView } from './Comments';
import Handoff, { TurnOnReminder } from './Handoff';
import Install, { canInstall } from './Install';
import Links, { useLoginReturn } from './Links';
import Logins from './Logins';
import Many from './Many';
import Posts from './Posts';
import { usePoster } from './poster';
import './social.css';

const ICONS = { posts: CalendarDays, comments: MessageCircle, accounts: ArrowLeftRight, links: UserRound };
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
	const [posts, setPosts] = useState(null);
	const [failed, setFailed] = useState('');
	const [tab, setTab] = useState('posts');
	const [view, setView] = useState(null); // { write: post | null, day }, { open: id } or { post: id }
	const [busy, setBusy] = useState(false);
	const [stamp, setStamp] = useState(0); // grows when there may be news, so that open lists read again
	const top = useRef(null);
	const poster = usePoster();
	const [install, setInstall] = useState(false);
	const [asked, setAsked] = useState(''); // a post whose time came: the extension opened this tab for it

	const loadPosts = useCallback(() => social.posts().then(next => setPosts(old => {
		// Older posts he already asked for stay on the page.
		const last = next.published.at(-1);
		const older = old && last ? old.published.filter(p => new Date(p.publishedAt) < new Date(last.publishedAt)) : [];
		return { ...next, published: [...next.published, ...older], more: older.length ? old.more : next.more };
	})), []);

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

	const runPost = async (post, byItself) => {
		const channel = data.channels.find(c => c.id === post.channelId);
		let end;
		try { end = await poster.run(post, channel); } catch (e) { if (!byItself) toast.error(wrong(e, t)); }
		await load();
		if (end?.ok) { if (byItself) poster.close(); else toast.success(t.isOut); } else if (end?.problem) toast.error(t.problems[end.problem], { duration: 10000 });
	};

	useEffect(() => {
		if (!asked || !data || !posts || !poster.version) return;
		const post = posts.open.find(p => p.id === asked && ['scheduled', 'ready'].includes(p.status));
		setAsked('');
		if (post && data.channels.some(c => c.id === post.channelId && c.manual && c.active)) runPost(post, true);
	}, [asked, data, posts, poster.version]); // once: `asked` is cleared as it starts

	// The extension keeps the times, so posts go out while this page is closed.
	const { version: extension, plan } = poster;
	const outdated = Boolean(extension) && !(poster.accounts && poster.read && poster.feed && poster.most);
	const missing = extension === null && Boolean(data?.channels.some(c => c.manual && c.active));

	// Offered once per visit, and again whenever he presses Post without it.
	useEffect(() => {
		if (missing && canInstall() && !sessionStorage.getItem(OFFERED)) setInstall(true);
	}, [missing]);
	const offer = () => { if (missing && canInstall()) setInstall(true); };
	useEffect(() => {
		if (!extension || !data || !posts) return;
		const mine = new Set(data.channels.filter(c => c.manual && c.active).map(c => c.id));
		plan(posts.open.filter(p => p.status === 'scheduled' && mine.has(p.channelId) && new Date(p.scheduledAt) > new Date()).map(p => ({ id: p.id, at: +new Date(p.scheduledAt) })));
	}, [extension, plan, data, posts]);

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
		if (view && 'write' in view) return <Composer key={view.write?.id || 'new'} post={view.write} day={view.day} channels={view.write && !channels.some(c => c.id === view.write.channelId) ? data.channels : channels} auto={Boolean(extension)} poster={poster} onInstall={() => setInstall(true)} onClose={() => setView(null)} onSaved={saved => { go('posts'); if (saved && extension) runPost(saved); else { if (saved) { show({ post: saved.id }); offer(); } load(); } }} />;
		if (view?.many) return <Many channels={channels} auto={Boolean(extension)} poster={poster} onInstall={() => setInstall(true)} onClose={() => setView(null)} onNow={saved => extension && load().then(() => runPost(saved))} onSaved={async saved => {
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
				{poster.running && <div className="so-note is-going" role="status"><LoaderCircle className="so-spin" aria-hidden /><p>{t.step[poster.running.step]}</p></div>}
				{!['links', 'accounts'].includes(tab) && !extension && channels.some(c => c.manual) && <TurnOnReminder />}
				{tab === 'posts' && missing && <div className="so-note is-computer"><p>{t.extMissing}</p><Btn onClick={() => setInstall(true)}>{t.extHow}</Btn></div>}
				<div className="so-panel" role="tabpanel">
					{tab === 'posts' && <Posts data={posts} channels={data.channels} reload={load} onOpen={openPublished} onPost={p => { show({ post: p.id }); offer(); }} onEdit={p => show({ write: p })} onAdd={day => !none && show({ write: null, day })} onMore={async () => { const next = await social.posts(posts.published.at(-1).publishedAt); setPosts(old => ({ ...old, published: [...old.published, ...next.published], more: next.more })); }} />}
					{tab === 'comments' && !pages.length && <Empty icon={MessageCircle} title={t.profileComments}><p>{t.profileCommentsText}</p><a className="so-btn" href="https://www.facebook.com/notifications" target="_blank" rel="noreferrer">{t.openNotifications}</a></Empty>}
					{tab === 'comments' && pages.length > 0 && <Inbox stamp={stamp} onOpenPost={p => show({ open: p.id })} onCount={() => social.overview().then(setData, () => {}).then(tellMenu)} />}
					{tab === 'accounts' && <><Accounts poster={poster} onInstall={canInstall() ? () => setInstall(true) : null} /><Logins /></>}
					{tab === 'links' && <Links data={data} extension={extension} onChange={(next, linked) => { setData(next); linked ? refresh(true) : load(); }} />}
				</div>
			</>
		);
	};
	return <Words.Provider value={words}><div ref={top} className="so" dir={rtl ? 'rtl' : 'ltr'}>{body()}</div>{install && (!extension || outdated) && <Install update={outdated} onClose={() => { sessionStorage.setItem(OFFERED, '1'); setInstall(false); }} />}</Words.Provider>;
}

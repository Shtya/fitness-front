'use client';

import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Check, CircleCheck, Clock, ExternalLink, FileText, Library as Books, Plus, Repeat2, Search, Trash2 } from 'lucide-react';
import { fileUrl, pictureOf, social } from './social-lib';
import { Btn, Empty, Sure, Thumb, useWords } from './parts';

const HIDDEN = 'social:library-hidden'; // { key: when }: published posts he took off this tab, in this browser
const STEP = 40; // cards drawn at once
const SHOW = ['all', 'out', 'waiting', 'draft'];
const KINDS = ['any', 'photo', 'video', 'text'];

const hidden = () => { try { return JSON.parse(localStorage.getItem(HIDDEN)) || {}; } catch { return {}; } };
const timeOf = p => +new Date(p.publishedAt || p.scheduledAt || p.createdAt || 0);
const kindOf = p => (p.media?.some(m => m.kind === 'video') ? 'video' : p.media?.length || p.imageUrl ? 'photo' : 'text');
/** The same words with the same files are one post, however many times it went out. */
const keyOf = p => JSON.stringify([(p.text || '').trim(), (p.media || []).map(m => m.file), p.link || '', p.media?.length ? '' : p.imageUrl || '']);

/** Posts of the same content as one card. */
function grouped(posts) {
	const gone = hidden();
	const all = new Map();
	for (const p of posts) {
		const key = keyOf(p);
		if (p.status === 'published' && timeOf(p) <= (gone[key] || 0)) continue;
		if (!all.has(key)) all.set(key, { key, posts: [] });
		all.get(key).posts.push(p);
	}
	return [...all.values()].map(g => {
		g.posts.sort((a, b) => timeOf(b) - timeOf(a));
		const out = g.posts.filter(p => p.status === 'published');
		const draft = g.posts.filter(p => p.status === 'draft' && !p.held);
		return { ...g, post: out[0] || g.posts[0], out, draft, waiting: g.posts.length - out.length - draft.length, at: timeOf(g.posts[0]) };
	}).sort((a, b) => Boolean(b.out.length || b.draft.length) - Boolean(a.out.length || a.draft.length) || b.at - a.at); // what only waits comes last
}

function Card({ item, picked, busy, onPick, onReuse, onRemove }) {
	const { t, f } = useWords();
	const l = t.library;
	const { post, out, waiting } = item;
	const film = post.media?.find(m => m.kind === 'video');
	const press = e => { if (!e.target.closest('button, a') && !window.getSelection()?.toString()) onPick(); };
	return (
		<li className={`so-post so-lib__card ${picked ? 'is-picked' : ''}`} onClick={press}>
			<button type="button" className="so-post__open" aria-pressed={picked} onClick={onPick}>
				{pictureOf(post) || film ? <><Thumb src={pictureOf(post)} video={film && fileUrl(film.file)} /><span className="so-says" dir="auto">{post.text || t.noText}</span></> : <span className="so-post__words"><span className="so-says" dir="auto">{post.text || t.noText}</span></span>}
				<span className="so-pick__n" aria-hidden><Check /></span>
			</button>
			<p className="so-lib__state">
				{out.length > 0 && <span className="so-out"><CircleCheck aria-hidden />{l.times(out.length, f.number(out.length))}</span>}
				{waiting > 0 && <span><Clock aria-hidden />{l.show.waiting}</span>}
				{!out.length && !waiting && <span><FileText aria-hidden />{t.status.draft}</span>}
				{out.length > 0 && <small>{f.ago(out[0].publishedAt)}</small>}
				{post.permalink && <a className="so-icon" href={post.permalink} target="_blank" rel="noreferrer" aria-label={t.openOnFb} title={t.openOnFb}><ExternalLink /></a>}
			</p>
			<div className="so-lib__acts">
				<Btn kind="soft" icon={Repeat2} onClick={onReuse}>{out.length ? l.again : l.use}</Btn>
				<Sure label={t.remove} icon={Trash2} yes={t.sureRemove} note={waiting ? l.cancels : out.length ? l.stays : ''} busy={busy} onYes={onRemove} />
			</div>
		</li>
	);
}

/** Every post that is or was on this page, to find one and send it out again. */
export default function Library({ data, reload, onAdd, onReuse }) {
	const { t, f, rtl } = useWords();
	const l = t.library;
	const [older, setOlder] = useState([]); // published ones past the first page of them
	const [loading, setLoading] = useState(data.more);
	const [failed, setFailed] = useState(false);
	const [show, setShow] = useState('all');
	const [kind, setKind] = useState('any');
	const [word, setWord] = useState('');
	const [most, setMost] = useState(STEP);
	const [picks, setPicks] = useState([]);
	const [busy, setBusy] = useState('');
	const [stamp, setStamp] = useState(0);

	const loadAll = async on => {
		setFailed(false);
		try {
			for (let more = data.more, last = data.published.at(-1); more && on(); ) {
				const next = await social.posts(last.publishedAt);
				if (!next.published.length) break;
				({ more } = next);
				last = next.published.at(-1);
				if (on()) setOlder(old => [...old, ...next.published]);
			}
		} catch { if (on()) setFailed(true); }
		if (on()) setLoading(false);
	};
	useEffect(() => { let here = true; loadAll(() => here); return () => { here = false; }; }, []); // once: new posts come with `data`

	const items = useMemo(() => grouped([...new Map([...older, ...data.published, ...data.open].map(p => [p.id, p])).values()]), [older, data, stamp]);
	const found = useMemo(() => {
		const words = word.trim().toLowerCase();
		return items.filter(i => (show === 'all' || (show === 'out' ? i.out.length : show === 'waiting' ? i.waiting : i.draft.length)) && (kind === 'any' || kindOf(i.post) === kind) && (!words || (i.post.text || '').toLowerCase().includes(words)));
	}, [items, show, kind, word]);
	const chosen = picks.map(key => items.find(i => i.key === key)).filter(Boolean);
	const all = found.length > 0 && found.every(i => picks.includes(i.key));

	const remove = async list => {
		setBusy(list.length > 1 ? 'many' : list[0].key);
		let left = 0;
		const gone = hidden();
		for (const item of list) {
			let kept = false;
			for (const p of item.posts) if (p.status !== 'published') await social.remove(p.id).catch(() => { kept = true; });
			if (kept) left++; else if (item.out.length) gone[item.key] = Date.now();
		}
		try { localStorage.setItem(HIDDEN, JSON.stringify(gone)); } catch { left = list.length; }
		setPicks(old => old.filter(key => !list.some(i => i.key === key)));
		setStamp(n => n + 1);
		await reload();
		setBusy('');
		if (left) toast.error(l.notRemoved); else toast.success(t.removed);
	};

	return (
		<section className="so-lib">
			<header>
				<div><h2>{l.title}</h2><p role="status">{failed ? l.failed : loading ? l.loading : l.count(items.length, f.number(items.length))}</p></div>
				<Btn icon={Plus} onClick={onAdd}>{l.add}</Btn>
			</header>
			<div className="so-lib__find">
				<label className="so-lib__word"><Search aria-hidden /><input type="search" dir={word ? 'auto' : rtl ? 'rtl' : 'ltr'} aria-label={l.search} placeholder={l.search} value={word} onChange={e => { setWord(e.target.value); setMost(STEP); }} /></label>
				<div className="so-switch">{SHOW.map(key => <label key={key}><input type="radio" name="show" checked={show === key} onChange={() => { setShow(key); setMost(STEP); }} /><span>{l.show[key]}</span></label>)}</div>
				<select aria-label={l.kind} value={kind} onChange={e => { setKind(e.target.value); setMost(STEP); }}>{KINDS.map(key => <option key={key} value={key}>{l.kinds[key]}</option>)}</select>
				{found.length > 0 && <Btn kind="quiet" onClick={() => setPicks(all ? [] : found.map(i => i.key))}>{all ? t.many.none : t.many.all}</Btn>}
			</div>
			{found.length ? <ul className="so-cards">{found.slice(0, most).map(i => <Card key={i.key} item={i} picked={picks.includes(i.key)} busy={busy === i.key} onPick={() => setPicks(old => (old.includes(i.key) ? old.filter(k => k !== i.key) : [...old, i.key]))} onReuse={() => onReuse([i.post])} onRemove={() => remove([i])} />)}</ul>
				: !loading && <Empty icon={Books} title={items.length ? l.none : l.empty} />}
			{found.length > most && <Btn className="so-more" onClick={() => setMost(n => n + STEP)}>{l.more(f.number(found.length - most))}</Btn>}
			{chosen.length > 0 && (
				<div className="so-write__acts">
					<p role="status">{l.picked(chosen.length, f.number(chosen.length))}</p>
					<Btn kind="quiet" onClick={() => setPicks([])}>{t.many.none}</Btn>
					<Sure label={t.remove} icon={Trash2} yes={t.sureRemove} note={chosen.some(i => i.waiting) ? l.cancels : chosen.some(i => i.out.length) ? l.stays : ''} busy={busy === 'many'} onYes={() => remove(chosen)} />
					<Btn kind="main" icon={Repeat2} disabled={Boolean(busy)} onClick={() => onReuse(chosen.map(i => i.post))}>{l.send}</Btn>
				</div>
			)}
		</section>
	);
}

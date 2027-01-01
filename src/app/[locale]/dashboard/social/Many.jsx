'use client';

import { useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, CalendarClock, Check, Download, ImageIcon, Link2, Pencil, Sparkles, ThumbsUp, Video } from 'lucide-react';
import { addDays, dayKey, fromKeys, goodTime, hourKey, social, weekDays, wrong } from './social-lib';
import { canInstall } from './Install';
import { Btn, useWords } from './parts';

const COUNTS = [3, 5, 7, 10];
const EVERY = [['hour', 12], ['day', 1], ['day', 2], ['day', 7]];
const PAGES = 'social:pages';
const KEEP_PAGES = 5;

const savedPages = () => { try { return JSON.parse(localStorage.getItem(PAGES)) || []; } catch { return []; } };
const keepPage = page => { const next = [page, ...savedPages().filter(p => p !== page)].slice(0, KEEP_PAGES); try { localStorage.setItem(PAGES, JSON.stringify(next)); } catch { /* private window */ } return next; };
/** The n-th time after the first. Days keep the same hour when the clocks change. */
const nth = (start, every, n) => (every.unit === 'day' ? addDays(start, every.n * n) : new Date(+start + every.n * n * 3600000));
const short = page => page.replace(/^https?:\/\/(www\.|m\.|web\.)?/i, '').replace(/[/?].*?$/, m => (m.length > 32 ? `${m.slice(0, 32)}…` : m)).replace(/\/$/, '');

function Card({ item, order, when, credit, onPick, onText, locked }) {
	const { t, f } = useWords();
	const [editing, setEditing] = useState(false);
	const picked = order > 0;
	return (
		<li className={`so-pick ${picked ? 'is-picked' : ''}`}>
			<button type="button" className="so-pick__open" aria-pressed={picked} disabled={locked} onClick={onPick}>
				<span className="so-pick__n" aria-hidden>{picked ? f.number(order) : <Check />}</span>
				{item.small?.length > 0 && <span className={`so-pick__pics is-${Math.min(item.small.length, 3)}`}>{item.small.slice(0, 3).map(src => <img key={src} src={src} alt="" loading="lazy" referrerPolicy="no-referrer" />)}</span>}
				{!editing && <span className="so-says" dir="auto">{item.text || t.noText}</span>}
				{picked && <span className="sr-only">{t.many.picked(f.number(order))}</span>}
			</button>
			{editing && <textarea className="so-says" dir="auto" rows={5} autoFocus maxLength={20000} aria-label={t.text} value={item.text} disabled={locked} onChange={e => onText(e.target.value)} />}
			{(item.video || item.total > 0 || item.reactions != null || item.link) && (
				<p className="so-pick__facts">
					{item.reactions != null && <span><ThumbsUp aria-hidden />{f.number(item.reactions)}<i className="sr-only">{t.reactions}</i></span>}
					{item.total > 0 && <span><ImageIcon aria-hidden />{f.number(item.total)}<i className="sr-only">{t.many.photos}</i></span>}
					{item.link && <span><Link2 aria-hidden />{t.link}</span>}
					{item.at && <span>{f.ago(new Date(item.at * 1000))}</span>}
					{item.by && credit && <span dir="auto">{item.by}</span>}
				</p>
			)}
			{item.video && <p className="so-pick__note"><Video aria-hidden />{t.many.video}</p>}
			{item.failed && <p className="so-error" role="alert">{item.failed}</p>}
			<footer><b>{picked && when ? f.when(when) : ''}</b><button type="button" className="so-text" disabled={locked} onClick={() => setEditing(e => !e)}>{editing ? <Check aria-hidden /> : <Pencil aria-hidden />}{editing ? t.many.editDone : t.edit}</button></footer>
		</li>
	);
}

/** Many posts in one go: written by AI or brought from Facebook, picked by him, and spread over the coming days. */
export default function Many({ channels, auto, poster, onInstall, onClose, onSaved }) {
	const { t, f, rtl } = useWords();
	const m = t.many;
	const [kind, setKind] = useState('ai');
	const [idea, setIdea] = useState('');
	const [count, setCount] = useState(7);
	const [page, setPage] = useState('');
	const [pages, setPages] = useState(savedPages);
	const [items, setItems] = useState([]);
	const [picks, setPicks] = useState([]); // ids, in the order they go out
	const [sort, setSort] = useState('new');
	const [credit, setCredit] = useState(true);
	const [channelId, setChannelId] = useState(channels[0]?.id);
	const first = useMemo(() => goodTime(addDays(new Date(), 1)), []);
	const [day, setDay] = useState(dayKey(first));
	const [hour, setHour] = useState(hourKey(first));
	const [every, setEvery] = useState({ unit: 'day', n: 1 });
	const [own, setOwn] = useState(false); // he types the gap himself
	const [busy, setBusy] = useState(''); // find, schedule or draft
	const [done, setDone] = useState(0);
	const [error, setError] = useState('');
	const [leaving, setLeaving] = useState(false);
	const list = useRef(null);
	const channel = channels.find(c => c.id === channelId);
	const alone = channel?.manual && auto;
	const start = fromKeys(day, hour);
	const gap = Number.isInteger(every.n) && every.n >= 1 && every.n <= (every.unit === 'day' ? 60 : 720);
	const ready = start && start > new Date() && gap;
	const Back = rtl ? ArrowRight : ArrowLeft;
	const canRead = poster.version || (poster.version === null && canInstall());
	const shown = useMemo(() => (sort === 'top' ? [...items].sort((a, b) => (b.reactions ?? -1) - (a.reactions ?? -1)) : items), [items, sort]);
	const fromFacebook = items.some(i => i.url);

	const show = found => {
		// What he already picked stays; the rest makes room for the new ones.
		setItems(old => { const kept = old.filter(i => picks.includes(i.id)); return [...kept, ...found.filter(i => !kept.some(k => k.id === i.id))]; });
		requestAnimationFrame(() => list.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
	};
	const find = async e => {
		e.preventDefault();
		if (kind === 'facebook' && !poster.feed) return onInstall();
		setError('');
		setBusy('find');
		if (kind === 'ai') {
			try { const { posts } = await social.writePosts(idea.trim(), count); show(posts.map(text => ({ id: crypto.randomUUID(), text }))); } catch (e2) { setError(wrong(e2, t)); }
		} else {
			const got = await poster.call('feed', { url: page.trim() });
			if (got?.ok) { setPages(keepPage(page.trim())); show(got.posts); } else setError(m.problems[got?.code] || m.problems.unread);
		}
		setBusy('');
	};
	const pick = id => setPicks(old => (old.includes(id) ? old.filter(p => p !== id) : [...old, id]));
	const change = (id, patch) => setItems(old => old.map(i => (i.id === id ? { ...i, ...patch } : i)));
	const fit = i => i.text.trim() || i.total > 0 || i.link; // a video alone has nothing to bring
	const all = shown.filter(fit);

	const photosOf = async item => {
		if (item.media) return item.media;
		if (!item.ids?.length) return [];
		const got = await poster.call('photos', { ids: item.ids });
		if (!got?.photos?.length) throw new Error('photos');
		const media = [];
		for (const [i, p] of got.photos.entries()) media.push(await social.upload(new File([Uint8Array.from(atob(p.data), c => c.charCodeAt(0))], `photo-${i + 1}.${p.type.split('/')[1]}`, { type: p.type }), () => {}));
		change(item.id, { media }); // a second try does not bring them again
		return media;
	};

	const save = async when => {
		setError('');
		if (when === 'schedule' && !ready) return setError(gap ? t.problems.past : m.badGap);
		setBusy(when);
		setDone(0);
		const failed = [];
		for (const [n, id] of picks.entries()) {
			const item = items.find(i => i.id === id);
			const source = credit && item.url ? t.bring.credit(item.by, item.url) : '';
			try {
				const media = await photosOf(item);
				const words = item.text.trim();
				await social.save(null, { channelId, text: [words, source && !words.includes(source) ? source : ''].filter(Boolean).join('\n\n'), link: (!media.length && item.link) || null, media: media.map(x => ({ file: x.file })), when, scheduledAt: when === 'schedule' ? nth(start, every, n).toISOString() : undefined });
				setDone(x => x + 1);
			} catch (e) {
				failed.push(id);
				change(id, { failed: e.message === 'photos' ? m.noPhotos : wrong(e, t) });
			}
		}
		const good = picks.length - failed.length;
		if (good) toast.success(when === 'draft' ? m.drafted(f.number(good)) : m.scheduled(f.number(good)));
		if (!failed.length) return onSaved();
		// The ones that were saved leave the list, so that pressing again does not repeat them.
		setItems(old => old.filter(i => !picks.includes(i.id) || failed.includes(i.id)));
		if (when === 'schedule' && good) { const next = nth(start, every, good); setDay(dayKey(next)); setHour(hourKey(next)); }
		setPicks(failed);
		setBusy('');
		setError(m.someFailed(f.number(failed.length)));
	};

	const saving = busy === 'schedule' || busy === 'draft';
	const last = picks.length && ready ? nth(start, every, picks.length - 1) : null;
	return (
		<div className="so-write so-many">
			<header className="so-sub">
				<button type="button" className="so-icon" aria-label={t.back} disabled={Boolean(busy)} onClick={() => (items.length ? setLeaving(true) : onClose())}><Back /></button>
				<h1>{m.title}</h1>
			</header>
			{leaving && <div className="so-note" role="alert"><p>{m.leave}</p><Btn kind="main" onClick={onClose}>{t.discard}</Btn><Btn kind="quiet" onClick={() => setLeaving(false)}>{t.no}</Btn></div>}

			<form className="so-sheet so-find" onSubmit={find}>
				<div className="so-kinds" role="radiogroup" aria-label={m.from}>
					{[['ai', Sparkles], ['facebook', Download]].map(([key, Icon]) => (
						<label key={key}><input type="radio" name="source" checked={kind === key} disabled={Boolean(busy)} onChange={() => { setKind(key); setError(''); }} /><Icon aria-hidden /><span><b>{m.kinds[key][0]}</b>{m.kinds[key][1]}</span></label>
					))}
				</div>
				{kind === 'ai' ? (
					<>
						<label className="so-field"><span>{m.idea}</span><textarea name="idea" rows={3} dir="auto" maxLength={2000} placeholder={m.ideaPh} value={idea} onChange={e => setIdea(e.target.value)} /></label>
						<div className="so-find__end">
							<fieldset className="so-chips"><legend>{m.howMany}</legend>{COUNTS.map(n => <button type="button" key={n} aria-pressed={count === n} onClick={() => setCount(n)}>{f.number(n)}</button>)}</fieldset>
							<Btn type="submit" kind={items.length ? 'soft' : 'main'} icon={Sparkles} busy={busy === 'find'} disabled={!idea.trim() || Boolean(busy)}>{busy === 'find' ? t.aiBusy : m.write(f.number(count))}</Btn>
						</div>
					</>
				) : !canRead ? <p>{t.acc.computer}</p> : (
					<>
						<div className="so-find__page">
							<label className="so-field"><span>{m.page}</span><input name="page" type="text" dir={page ? 'auto' : rtl ? 'rtl' : 'ltr'} maxLength={1000} placeholder={m.pagePh} value={page} onChange={e => setPage(e.target.value)} /></label>
							<Btn type="submit" kind={items.length ? 'soft' : 'main'} icon={Download} busy={busy === 'find'} disabled={!page.trim() || Boolean(busy)}>{busy === 'find' ? m.reading : m.bring}</Btn>
						</div>
						{pages.length > 0 && <div className="so-chips">{pages.map(p => <button type="button" key={p} dir="auto" aria-pressed={page === p} onClick={() => setPage(p)}>{short(p)}</button>)}</div>}
						<p className="so-hint">{m.opens}</p>
					</>
				)}
				{error && !items.length && <p className="so-error" role="alert">{error}</p>}
			</form>

			{items.length > 0 && (
				<>
					<section ref={list} className="so-many__list">
						<header>
							<h2>{m.choose}</h2>
							{fromFacebook && <div className="so-switch">{['new', 'top'].map(key => <label key={key}><input type="radio" name="sort" checked={sort === key} onChange={() => setSort(key)} /><span>{m.sort[key]}</span></label>)}</div>}
							<Btn disabled={saving} onClick={() => setPicks(picks.length ? [] : all.map(i => i.id))}>{picks.length ? m.none : m.all}</Btn>
						</header>
						<ul>{shown.map(item => { const n = picks.indexOf(item.id); return <Card key={item.id} item={item} order={n + 1} when={n >= 0 && ready ? nth(start, every, n) : null} credit={fromFacebook} locked={saving || !fit(item)} onPick={() => pick(item.id)} onText={text => change(item.id, { text, failed: '' })} />; })}</ul>
					</section>

					<section className="so-sheet so-when" role="group" aria-labelledby="so-many-when">
						<div className="so-when__top"><h2 id="so-many-when">{m.when}</h2>{channels.length > 1 && <select className="so-many__channel" aria-label={t.page} value={channelId} onChange={e => setChannelId(e.target.value)}>{channels.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}</div>
						<h3>{m.start}</h3>
						<div className="so-days">{weekDays(0).map((d, i) => <button type="button" key={dayKey(d)} aria-pressed={day === dayKey(d)} onClick={() => setDay(dayKey(d))}><span>{i === 0 ? t.today : new Intl.DateTimeFormat(rtl ? 'ar-EG' : 'en-GB', { weekday: rtl ? 'long' : 'short' }).format(d)}</span><b>{f.number(d.getDate())}</b></button>)}</div>
						<div className="so-exact">
							<label><span>{t.time}</span><input type="time" value={hour} onChange={e => setHour(e.target.value)} /></label>
							<label><span>{t.otherDay}</span><input type="date" min={dayKey(new Date())} value={day} onChange={e => setDay(e.target.value)} /></label>
						</div>
						<h3>{m.every}</h3>
						<div className="so-chips">
							{EVERY.map(([unit, n]) => <button type="button" key={unit + n} aria-pressed={!own && every.unit === unit && every.n === n} onClick={() => { setOwn(false); setEvery({ unit, n }); }}>{m.gaps[unit + n]}</button>)}
							<button type="button" aria-pressed={own} onClick={() => setOwn(true)}>{m.gaps.own}</button>
						</div>
						{own && (
							<div className="so-gap">
								<label><span>{m.each}</span><input type="number" name="gap" min={1} max={every.unit === 'day' ? 60 : 720} inputMode="numeric" value={Number.isNaN(every.n) ? '' : every.n} onChange={e => setEvery(o => ({ ...o, n: e.target.valueAsNumber }))} /></label>
								<div className="so-switch">{['hour', 'day'].map(unit => <label key={unit}><input type="radio" name="unit" checked={every.unit === unit} onChange={() => setEvery(o => ({ ...o, unit }))} /><span>{m.units[unit]}</span></label>)}</div>
							</div>
						)}
						{fromFacebook && <label className="so-check"><input type="checkbox" checked={credit} onChange={e => setCredit(e.target.checked)} /><span><b>{t.bring.addCredit}</b>{t.bring.rights}</span></label>}
					</section>

					<div className="so-write__acts">
						{error ? <p className="so-error" role="alert">{error}</p> : <p role="status">{saving ? m.saving(f.number(done), f.number(picks.length)) : !picks.length ? m.pickSome : !ready ? (gap ? t.problems.past : m.badGap) : picks.length === 1 ? m.sumOne(f.when(start)) : m.sum(f.number(picks.length), f.when(start), f.when(last))}</p>}
						<Btn busy={busy === 'draft'} disabled={!picks.length || Boolean(busy)} onClick={() => save('draft')}>{m.drafts}</Btn>
						<Btn kind="main" icon={CalendarClock} busy={busy === 'schedule'} disabled={!picks.length || !ready || Boolean(busy)} onClick={() => save('schedule')}>{alone ? t.approveAt : channel?.manual ? t.remindMe : t.schedule}</Btn>
					</div>
				</>
			)}
		</div>
	);
}

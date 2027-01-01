'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, CalendarClock, Clock, Download, Search, Send, Sparkles, X } from 'lucide-react';
import { addDays, dayKey, fileUrl, fromKeys, goodTime, hourKey, social, wrong } from './social-lib';
import { forgetFound, foundPages, keepFound, keyOf, markUsed } from './found';
import { canInstall } from './Install';
import { Btn, Face, useWords } from './parts';
import Pick from './Pick';
import { copied, linkOf } from './words';
import When, { gapWords, goodGap, isTight, nth } from './When';

const COUNTS = [3, 5, 7, 10];
const BRING = [5, 10, 30, 100];
const MOST = 200;
const FEED_WAIT_MS = 290000;
const OLD_MOST = 30; // what a copy of the extension before 1.4 brings, whatever it is asked
const short = page => page.replace(/^https?:\/\/(www\.|m\.|web\.)?/i, '').replace(/\/$/, '');

/** His own posts, to go out once more. */
const fromOwn = posts => posts.map(p => {
	const pics = p.media.filter(x => x.kind === 'image').map(x => fileUrl(x.file));
	const film = p.media.find(x => x.kind === 'video');
	return { id: p.id, text: p.text || '', link: p.link || '', media: p.media, small: pics, total: pics.length, film: film && fileUrl(film.file) };
});

/** Many posts in one go: written by AI, brought from Facebook or his own again (`seed`), picked by him, and spread over the coming days. */
export default function Many({ channels, seed, auto, poster, onInstall, onClose, onNow, onSaved }) {
	const { t, f, rtl } = useWords();
	const m = t.many;
	const [kind, setKind] = useState('ai');
	const [idea, setIdea] = useState('');
	const [count, setCount] = useState(7);
	const [page, setPage] = useState('');
	const [most, setMost] = useState(30);
	const [pages, setPages] = useState([]); // where he brought posts from before, with what was found
	const [from, setFrom] = useState(null); // the one on the screen
	const [fewer, setFewer] = useState(null); // asked for more than there was
	const [items, setItems] = useState(() => (seed ? fromOwn(seed) : []));
	const [picks, setPicks] = useState(() => (seed ? seed.map(p => p.id) : [])); // ids, in the order they go out
	const [sort, setSort] = useState('new');
	const [channelId, setChannelId] = useState(channels[0]?.id);
	const first = useMemo(() => goodTime(addDays(new Date(), 1)), []);
	const [plan, setPlan] = useState({ begin: 'at', day: dayKey(first), hour: hourKey(first), every: { unit: 'day', n: 1 } });
	const [clock, setClock] = useState(() => new Date()); // what "now" is on the screen
	const [busy, setBusy] = useState(''); // find, schedule or draft
	const [done, setDone] = useState({ step: 'photos', n: 0 });
	const [error, setError] = useState('');
	const [leaving, setLeaving] = useState(false);
	const list = useRef(null);
	const timing = useRef(null);
	useEffect(() => { foundPages().then(setPages); }, []);
	useEffect(() => { const id = setInterval(() => setClock(new Date()), 20000); return () => clearInterval(id); }, []);
	const channel = channels.find(c => c.id === channelId);
	const alone = channel?.manual && auto;
	const now = plan.begin === 'now';
	const { every } = plan;
	const start = now ? clock : fromKeys(plan.day, plan.hour);
	const gap = goodGap(every);
	const ready = gap && start && (now || start > new Date());
	const goodMost = Number.isInteger(most) && most >= 1 && most <= MOST;
	const Back = rtl ? ArrowRight : ArrowLeft;
	const canRead = poster.version || (poster.version === null && canInstall());
	const shown = useMemo(() => (sort === 'top' ? [...items].sort((a, b) => (b.reactions ?? -1) - (a.reactions ?? -1)) : items), [items, sort]);
	const fromFacebook = items.some(i => i.url);

	const show = found => {
		// What he already picked stays; the rest makes room for the new ones.
		setItems(old => { const kept = old.filter(i => picks.includes(i.id)); return [...kept, ...found.filter(i => !kept.some(k => k.id === i.id))]; });
		requestAnimationFrame(() => list.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
	};
	const marked = (posts, entry) => posts.map(p => ({ ...p, text: copied(p.text), link: linkOf(p), used: Boolean(entry?.used.includes(p.id)) }));
	const reopen = entry => {
		setPage(entry.page);
		setError('');
		setFewer(null);
		if (!entry.posts.length) return;
		setFrom(entry);
		show(marked(entry.posts, entry));
	};
	const forget = async key => { await forgetFound(key); setPages(await foundPages()); };
	const find = async e => {
		e.preventDefault();
		if (kind === 'facebook' && (!poster.feed || (most > OLD_MOST && !poster.most))) return onInstall();
		setError('');
		setFewer(null);
		setBusy('find');
		if (kind === 'ai') {
			try { const { posts } = await social.writePosts(idea.trim(), count); setFrom(null); show(posts.map(text => ({ id: crypto.randomUUID(), text }))); } catch (e2) { setError(wrong(e2, t)); }
		} else {
			const got = await poster.call('feed', { url: page.trim(), most, words: m.onFacebook }, FEED_WAIT_MS);
			if (got?.ok) {
				const posts = got.posts.slice(0, most);
				const next = await keepFound(page, posts);
				const entry = next.find(p => p.key === keyOf(page));
				setPages(next);
				setFrom(entry || null);
				if (posts.length < most) setFewer([most, posts.length]);
				show(marked(posts, entry));
			} else setError(m.problems[got?.code] || m.problems.unread);
		}
		setBusy('');
	};
	const pick = id => setPicks(old => (old.includes(id) ? old.filter(p => p !== id) : [...old, id]));
	const change = (id, patch) => setItems(old => old.map(i => (i.id === id ? { ...i, ...patch } : i)));
	const fit = i => i.text.trim() || i.total > 0 || i.link || i.clip || i.film;
	const all = shown.filter(i => fit(i) && !i.used);

	const photosOf = async item => {
		if (item.media) return item.media;
		if (!item.ids?.length) {
			if (!item.clip) return [];
			const media = [await social.upload(await poster.clip(item.clip), () => {})];
			change(item.id, { media });
			return media;
		}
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
		const failed = [];
		const fail = (id, words) => { failed.push(id); change(id, { failed: words }); };
		// The photos of all of them first: they take the longest, and "now" starts when everything is ready to go.
		const packed = [];
		for (const [n, id] of picks.entries()) {
			setDone({ step: 'photos', n: n + 1 });
			const item = items.find(i => i.id === id);
			try { packed.push({ id, item, media: await photosOf(item) }); } catch (e) { fail(id, ({ photos: m.noPhotos, unread: m.noVideo, big: m.bigVideo })[e.message] || wrong(e, t)); }
		}
		const begin = now ? new Date() : start;
		const good = [];
		let first = null; // the one that goes out at once
		for (const { id, item, media } of packed) {
			setDone({ step: 'save', n: good.length + 1 });
			const atOnce = when === 'schedule' && now && !good.length;
			const at = new Date(Math.max(+nth(begin, every, good.length), Date.now()));
			try {
				const saved = await social.save(null, { channelId, text: item.text.trim(), link: (!media.length && item.link) || null, media: media.map(x => ({ file: x.file })), when: atOnce ? 'now' : when, scheduledAt: when === 'schedule' && !atOnce ? at.toISOString() : undefined });
				if (atOnce && saved.status === 'ready') first = saved;
				good.push(id);
			} catch (e) { fail(id, wrong(e, t)); }
		}
		await markUsed(good);
		if (good.length) toast.success(when === 'draft' ? m.drafted(f.number(good.length)) : m.scheduled(f.number(good.length)));
		if (!failed.length) return onSaved(first);
		if (first) onNow(first);
		// The ones that were saved leave the list, so that pressing again does not repeat them.
		setItems(old => old.filter(i => !good.includes(i.id)));
		if (when === 'schedule' && good.length && every.unit !== 'second') { const next = nth(begin, every, good.length); setPlan(p => ({ ...p, begin: 'at', day: dayKey(next), hour: hourKey(next) })); }
		setPicks(failed);
		setBusy('');
		setError(m.someFailed(f.number(failed.length)));
	};

	const saving = busy === 'schedule' || busy === 'draft';
	const last = picks.length && ready ? nth(start, every, picks.length - 1) : null;
	const firstAt = now ? t.now : start && f.when(start);
	const picked = picks.map(id => items.find(i => i.id === id)).filter(Boolean);
	const minutes = Math.min(4, Math.ceil((45 + Math.max(0, (most || 0) - 30) * 2.8) / 60)); // as long as the extension reads
	return (
		<div className="so-write so-many">
			<header className="so-sub">
				<button type="button" className="so-icon" aria-label={t.back} disabled={Boolean(busy)} onClick={() => (picks.length || items.some(i => !i.url) ? setLeaving(true) : onClose())}><Back /></button>
				<h1>{seed ? t.library.sendTitle : m.title}</h1>
			</header>
			{leaving && <div className="so-note" role="alert"><p>{m.leave}</p><Btn kind="main" onClick={onClose}>{t.discard}</Btn><Btn kind="quiet" onClick={() => setLeaving(false)}>{t.no}</Btn></div>}

			{!seed && <form className="so-sheet so-find" onSubmit={find}>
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
						<label className="so-field"><span>{m.page}</span><input name="page" type="text" dir={page ? 'auto' : rtl ? 'rtl' : 'ltr'} maxLength={1000} placeholder={m.pagePh} value={page} onChange={e => setPage(e.target.value)} /></label>
						<div className="so-find__end">
							<fieldset className="so-chips">
								<legend>{m.bringMany}</legend>
								{BRING.map(n => <button type="button" key={n} aria-pressed={most === n} onClick={() => setMost(n)}>{f.number(n)}</button>)}
								<input type="number" name="most" min={1} max={MOST} inputMode="numeric" aria-label={m.otherMany} aria-invalid={!goodMost} value={Number.isNaN(most) ? '' : most} onChange={e => setMost(e.target.valueAsNumber)} />
							</fieldset>
							<Btn type="submit" kind={items.length ? 'soft' : 'main'} icon={Download} busy={busy === 'find'} disabled={!page.trim() || !goodMost || Boolean(busy)}>{busy === 'find' ? m.reading : goodMost ? m.bring(f.number(most)) : m.bringAny}</Btn>
						</div>
						<p className="so-hint">{goodMost ? m.opens(minutes) : m.badMost(f.number(MOST))}</p>
						{pages.length > 0 && (
							<div className="so-saved">
								<h3>{m.saved}</h3>
								<ul>{pages.map(p => (
									<li key={p.key} className={from?.key === p.key ? 'is-on' : ''}>
										<button type="button" disabled={Boolean(busy)} aria-pressed={from?.key === p.key} onClick={() => reopen(p)}>
											{p.name ? <Face name={p.name} size={36} /> : <i aria-hidden><Search /></i>}
											<span><b dir="auto">{p.name || short(p.page)}</b><small>{p.posts.length ? m.savedFacts(f.number(p.posts.length), f.ago(new Date(p.at))) : m.savedEmpty}</small></span>
										</button>
										<button type="button" className="so-icon" disabled={Boolean(busy)} aria-label={m.forget(p.name || short(p.page))} title={m.forget(p.name || short(p.page))} onClick={() => forget(p.key)}><X /></button>
									</li>
								))}</ul>
							</div>
						)}
					</>
				)}
				{error && !items.length && <p className="so-error" role="alert">{error}</p>}
			</form>}

			{items.length > 0 && (
				<>
					<section ref={list} className="so-many__list">
						<header>
							<div className="so-many__title"><h2>{m.choose}</h2><p>{fewer ? m.fewer(f.number(fewer[0]), f.number(fewer[1])) : m.total(f.number(items.length))}</p></div>
							{fromFacebook && <div className="so-switch">{['new', 'top'].map(key => <label key={key}><input type="radio" name="sort" checked={sort === key} onChange={() => setSort(key)} /><span>{m.sort[key]}</span></label>)}</div>}
							<Btn disabled={saving} onClick={() => setPicks(picks.length ? [] : all.map(i => i.id))}>{picks.length ? m.none : m.all}</Btn>
						</header>
						<ul>{shown.map((item, i) => { const n = picks.indexOf(item.id); return <Pick key={item.id} item={item} title={m.nth(f.number(i + 1))} order={n + 1} when={n >= 0 && ready && !(n && isTight(every)) ? nth(start, every, n) : null} locked={saving || !fit(item)} onPick={() => pick(item.id)} onText={text => change(item.id, { text, failed: '' })} />; })}</ul>
					</section>

					<section ref={timing} className="so-sheet so-when" role="group" aria-labelledby="so-many-when">
						<div className="so-when__top"><h2 id="so-many-when">{m.when}</h2>{channels.length > 1 && <select className="so-many__channel" aria-label={t.page} value={channelId} onChange={e => setChannelId(e.target.value)}>{channels.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}</div>
						<When value={plan} onChange={setPlan} start={start} picked={picked} ready={ready}>
							{fromFacebook && <p className="so-hint">{t.bring.rights}</p>}
						</When>
					</section>

					<div className="so-write__acts">
						{error ? <p className="so-error" role="alert">{error}</p> : <p role="status">{saving ? m.saving[done.step](f.number(done.n), f.number(picks.length)) : !picks.length ? m.pickSome : !ready ? (gap ? t.problems.past : m.badGap) : picks.length === 1 ? m.sumOne(firstAt) : isTight(every) ? m.sumTight(f.number(picks.length), firstAt) : m.sum(f.number(picks.length), firstAt, f.when(last))}</p>}
						<Btn kind="soft" icon={Clock} disabled={Boolean(busy)} onClick={() => timing.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })}>{gap ? gapWords(every, m, f) : m.when}</Btn>
						<Btn busy={busy === 'draft'} disabled={!picks.length || Boolean(busy)} onClick={() => save('draft')}>{m.drafts}</Btn>
						<Btn kind="main" icon={now ? Send : CalendarClock} busy={busy === 'schedule'} disabled={!picks.length || !ready || Boolean(busy)} onClick={() => save('schedule')}>{now ? m.startNow : alone ? t.approveAt : channel?.manual ? t.remindMe : t.schedule}</Btn>
					</div>
				</>
			)}
		</div>
	);
}

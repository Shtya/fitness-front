'use client';

import { useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, CalendarClock, Download, Earth, ImagePlus, Link2, MessageCircle, Send, Share2, Sparkles, ThumbsUp, X } from 'lucide-react';
import { addDays, dayKey, fileUrl, fromKeys, goodTime, hourKey, social, startOfDay, weekDays, wrong } from './social-lib';
import { canInstall } from './Install';
import { Btn, Face, useWords } from './parts';
import { copied, linkOf } from './words';

const MAX = 48 * 1024 * 1024;
const HOURS = [9, 13, 19, 21];

export function Preview({ channel, text, link, media, at }) {
	const { t, f } = useWords();
	const shown = media.slice(0, 4);
	return (
		<aside className="so-preview" aria-label={t.preview}>
			<h2>{t.preview}</h2>
			<article>
				<header><Face name={channel?.name} src={channel?.pictureUrl} /><div><b dir="auto">{channel?.name}</b><span>{at ? f.when(at) : t.previewNow}<Earth aria-hidden /></span></div></header>
				<p dir="auto" className={`so-says ${text ? '' : 'is-blank'}`}>{text || t.textPh}</p>
				{shown.length > 0 && (
					<div className={`so-preview__media is-${shown.length}`}>
						{shown.map((m, i) => (
							<span key={m.file}>
								{m.kind === 'video' ? <video src={fileUrl(m.file)} controls preload="metadata" /> : <img src={fileUrl(m.file)} alt="" />}
								{i === 3 && media.length > 4 && <b>+{media.length - 4}</b>}
							</span>
						))}
					</div>
				)}
				{!media.length && link && <p className="so-preview__link" dir="ltr">{link.replace(/^https?:\/\//, '')}</p>}
				<footer aria-hidden><span><ThumbsUp />{t.fb.like}</span><span><MessageCircle />{t.fb.comment}</span><span><Share2 />{t.fb.share}</span></footer>
			</article>
		</aside>
	);
}

export default function Composer({ post, seed, day, channels, auto, poster, onInstall, onClose, onSaved }) {
	const { t, f, rtl } = useWords();
	const start = useMemo(() => {
		const time = post?.scheduledAt && new Date(post.scheduledAt) > new Date() ? new Date(post.scheduledAt) : goodTime(day || new Date());
		const old = post || seed; // `seed`: one of his posts that goes out again as a new one
		return { channelId: channels.find(c => c.id === old?.channelId)?.id || channels[0]?.id, text: old?.text || '', link: old?.link || '', media: old?.media || [], day: dayKey(time), hour: hourKey(time), when: 'schedule' };
	}, [post, seed, day, channels]);
	const [v, setV] = useState(start);
	const set = patch => setV(old => ({ ...old, ...patch }));
	const [busy, setBusy] = useState('');
	const [up, setUp] = useState(null);
	const [leaving, setLeaving] = useState(false);
	const [idea, setIdea] = useState(null);
	const [from, setFrom] = useState(null); // the link of a post he likes, while the box for it is open
	const [source, setSource] = useState(null);
	const [error, setError] = useState('');
	const [linking, setLinking] = useState(false);
	const [over, setOver] = useState(false); // files are being dragged over the post
	const files = useRef(null);
	const channel = channels.find(c => c.id === v.channelId);
	const manual = channel?.manual;
	const alone = manual && auto; // the extension posts it, so this button is his approval
	const at = fromKeys(v.day, v.hour);
	const dirty = ['channelId', 'text', 'link', 'day', 'hour'].some(k => v[k] !== start[k]) || v.media.map(m => m.file).join() !== start.media.map(m => m.file).join();
	const Back = rtl ? ArrowRight : ArrowLeft;

	const add = async list => {
		setError('');
		let media = v.media;
		for (const file of list) {
			if (file.size > MAX) { setError(t.problems.big); continue; }
			const video = file.type.startsWith('video/');
			if (media.length >= 10 || (media.length && (video || media[0].kind === 'video'))) { setError(media.length >= 10 ? t.mediaHint : t.problems.one_video); break; }
			setUp(0);
			try { media = [...media, await social.upload(file, setUp)]; set({ media }); } catch (e) { setError(wrong(e, t)); }
		}
		setUp(null);
	};

	const save = async when => {
		setError('');
		if (when === 'schedule' && (!at || at < new Date())) return setError(t.problems.past);
		if (when !== 'draft' && !v.text.trim() && !v.media.length && !v.link.trim()) return setError(t.problems.empty);
		setBusy(when);
		try {
			const saved = await social.save(post?.id, { channelId: v.channelId, text: v.text, link: v.link.trim() || null, media: v.media.map(m => ({ file: m.file })), when, scheduledAt: at?.toISOString() });
			if (when === 'draft') toast.success(t.savedDraft);
			else if (when === 'schedule') toast.success((alone ? t.willPost : manual ? t.willRemind : t.scheduled)(f.when(saved.scheduledAt)));
			else if (saved.status === 'ready') return onSaved(saved);
			else if (saved.status === 'published') toast.success(t.isOut);
			else if (saved.status === 'publishing') toast(t.sending);
			else toast.error(t.problems[saved.problem] || t.status[saved.status]);
			onSaved();
		} catch (e) {
			setError(wrong(e, t));
			setBusy('');
		}
	};

	const writeIt = async () => {
		setBusy('ai');
		setError('');
		try { set({ text: (await social.writePost(idea)).text }); setIdea(null); } catch (e) { setError(wrong(e, t)); }
		setBusy('');
	};

	/** Brings the words and photos of a post he likes into this one. He reads it before it goes anywhere. */
	const bring = async () => {
		if (!poster.read) return onInstall();
		setBusy('read');
		setError('');
		const got = await poster.call('read', { url: from.trim() });
		if (got?.ok) {
			setV(old => ({ ...old, text: [old.text.trim(), copied(got.text)].filter(Boolean).join('\n\n'), link: old.link || linkOf(got) }));
			setFrom(null);
			const film = !got.photos.length && got.clip ? await poster.clip(got.clip).catch(e => e.message) : null;
			setSource({ by: got.by, video: got.video && !got.photos.length && !(film instanceof File), big: film === 'big', missed: got.missed });
			if (film instanceof File) await add([film]);
			if (got.photos.length) await add(got.photos.map((p, i) => new File([Uint8Array.from(atob(p.data), c => c.charCodeAt(0))], `photo-${i + 1}.${p.type.split('/')[1]}`, { type: p.type })));
		} else setError(t.bring.problems[got?.code] || t.bring.problems.unread);
		setBusy('');
	};

	const now = new Date();
	const days = weekDays(0, now);
	const atHour = (day, hour) => fromKeys(day, `${String(hour).padStart(2, '0')}:00`);
	// A day keeps the hour he chose, unless that hour is already gone today.
	const pickDay = d => { const key = dayKey(d); set({ day: key, ...(fromKeys(key, v.hour) > now ? {} : { hour: hourKey(goodTime(d, now)) }) }); };
	const shortDay = d => new Intl.DateTimeFormat(rtl ? 'ar-EG' : 'en-GB', { weekday: rtl ? 'long' : 'short' }).format(d);
	const full = v.media.length >= 10 || v.media[0]?.kind === 'video';	const editing = post?.status === 'scheduled';

	return (
		<div className="so-write">
			<header className="so-sub">
				<button type="button" className="so-icon" aria-label={t.back} onClick={() => (dirty ? setLeaving(true) : onClose())}><Back /></button>
				<h1>{post ? t.write.edit : t.write.new}</h1>
			</header>
			{leaving && (
				<div className="so-note" role="alert"><p>{t.leave}</p><Btn kind="main" busy={busy === 'draft'} onClick={() => save(editing ? 'schedule' : 'draft')}>{editing ? t.saveChanges : t.saveDraft}</Btn><Btn kind="quiet" onClick={onClose}>{t.discard}</Btn></div>
			)}
			<div className="so-write__cols">
				<form className={over ? 'is-over' : ''} onSubmit={e => { e.preventDefault(); save(v.when); }} onDragOver={e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }} onDragLeave={e => !e.currentTarget.contains(e.relatedTarget) && setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); add([...e.dataTransfer.files]); }}>
					<section className="so-sheet">
						<div className="so-sheet__who">
							<Face name={channel?.name} src={channel?.pictureUrl} size={44} />
							<div>
								{channels.length > 1 ? <select aria-label={t.page} value={v.channelId} onChange={e => set({ channelId: e.target.value })}>{channels.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select> : <b dir="auto">{channel?.name}</b>}
								<span>{manual ? t.profileTag : t.pageTag}</span>
							</div>
						</div>
						{source && (
							<div className="so-from" role="status">
								<Link2 aria-hidden />
								<div>
									<p>{t.bring.done(source.by)}</p>
									{source.video && <p>{source.big ? t.many.bigVideo : t.bring.video}</p>}
									{source.missed > 0 && <p>{t.bring.missed(f.number(source.missed))}</p>}
									<p className="so-hint">{t.bring.rights}</p>
									</div>
								<button type="button" className="so-icon" aria-label={t.close} onClick={() => setSource(null)}><X /></button>
							</div>
						)}
						<label htmlFor="so-text" className="sr-only">{t.text}</label>
						<textarea id="so-text" className="so-words so-says" dir={v.text ? 'auto' : rtl ? 'rtl' : 'ltr'} rows={6} maxLength={20000} placeholder={t.textPh} value={v.text} onChange={e => set({ text: e.target.value })} onPaste={e => { const pasted = [...e.clipboardData.files].filter(x => /^(image|video)\//.test(x.type)); if (pasted.length) { e.preventDefault(); add(pasted); } }} />
						{(v.media.length > 0 || up !== null) && (
							<div className="so-media">
								{v.media.map(m => (
									<span key={m.file}>{m.kind === 'video' ? <video src={fileUrl(m.file)} preload="metadata" muted /> : <img src={fileUrl(m.file)} alt="" />}<button type="button" aria-label={t.removeMedia} onClick={() => set({ media: v.media.filter(x => x !== m) })}><X /></button></span>
								))}
								{(up !== null || !full) && <button type="button" disabled={up !== null} onClick={() => files.current.click()}><ImagePlus aria-hidden />{up === null ? t.addMore : t.uploading(up)}</button>}
							</div>
						)}
						{from !== null && (
							<div className="so-idea">
								<label><span>{t.bring.label}</span><input type="url" dir="ltr" autoFocus placeholder="https://www.facebook.com/…" value={from} onChange={e => setFrom(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (from.trim() && !busy) bring(); } }} /></label>
								<div><Btn kind="main" busy={busy === 'read'} disabled={!from.trim() || Boolean(busy)} onClick={bring}>{busy === 'read' ? t.bring.busy : t.bring.go}</Btn><Btn kind="quiet" disabled={busy === 'read'} onClick={() => setFrom(null)}>{t.no}</Btn></div>
							</div>
						)}
						{idea !== null && (
							<div className="so-idea">
								<label><span>{t.aiIdea}</span><textarea rows={2} autoFocus dir="auto" maxLength={2000} placeholder={t.aiIdeaPh} value={idea} onChange={e => setIdea(e.target.value)} /></label>
								<div><Btn kind="main" busy={busy === 'ai'} disabled={!idea.trim() || Boolean(busy)} onClick={writeIt}>{busy === 'ai' ? t.aiBusy : t.aiGo}</Btn><Btn kind="quiet" onClick={() => setIdea(null)}>{t.no}</Btn></div>
							</div>
						)}
						{!v.media.length && (linking || v.link) && <label className="so-idea"><span>{t.link}</span><input type="url" dir="ltr" autoFocus={linking} placeholder={t.linkPh} value={v.link} onChange={e => set({ link: e.target.value })} /></label>}
						<div className="so-tools">
							<button type="button" disabled={full || up !== null} title={t.mediaHint} onClick={() => files.current.click()}><ImagePlus aria-hidden />{t.addMedia}</button>
							{!v.media.length && <button type="button" aria-pressed={linking || Boolean(v.link)} onClick={() => { setLinking(!linking); if (linking) set({ link: '' }); }}><Link2 aria-hidden />{t.addLink}</button>}
							{(poster.version || (poster.version === null && canInstall())) && <button type="button" aria-pressed={from !== null} disabled={Boolean(busy)} onClick={() => { setFrom(from === null ? '' : null); setIdea(null); }}><Download aria-hidden />{t.bring.open}</button>}
							<button type="button" aria-pressed={idea !== null} disabled={Boolean(busy)} onClick={() => { setIdea(idea === null ? '' : null); setFrom(null); }}><Sparkles aria-hidden />{t.ai}</button>
							<input ref={files} type="file" hidden multiple accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime" onChange={e => { add([...e.target.files]); e.target.value = ''; }} />
						</div>
					</section>
					<section className="so-sheet so-when" role="group" aria-labelledby="so-when">
						<div className="so-when__top">
							<h2 id="so-when">{t.when}</h2>
							<div className="so-switch">
								{['schedule', 'now'].map(key => <label key={key}><input type="radio" name="when" checked={v.when === key} onChange={() => set({ when: key })} /><span>{key === 'now' ? t.now : t.at}</span></label>)}
							</div>
						</div>
						{v.when === 'schedule' && (
							<>
								<div className="so-days">
									{days.map((d, i) => <button type="button" key={dayKey(d)} aria-pressed={v.day === dayKey(d)} onClick={() => pickDay(d)}><span>{i === 0 ? t.today : shortDay(d)}</span><b>{f.number(d.getDate())}</b></button>)}
								</div>
								<div className="so-hours">
									{HOURS.map(h => { const d = atHour(v.day, h); return <button type="button" key={h} disabled={!d || d <= now} aria-pressed={v.hour === hourKey(d || now)} onClick={() => set({ hour: hourKey(d) })}>{f.hour(d || now)}</button>; })}
								</div>
								<div className="so-exact">
									<label><span>{t.time}</span><input type="time" value={v.hour} onChange={e => set({ hour: e.target.value })} /></label>
									<label><span>{t.otherDay}</span><input type="date" min={dayKey(now)} value={v.day} onChange={e => set({ day: e.target.value })} /></label>
								</div>
							</>
						)}
					</section>
					<div className="so-write__acts">
						{error ? <p className="so-error" role="alert">{error}</p> : <p>{v.when === 'now' ? (manual && !alone ? t.sumHand : t.sumNow) : at && at > now ? t.sumAt(f.when(at)) : t.problems.past}</p>}
						<Btn busy={busy === 'draft'} disabled={up !== null || Boolean(busy)} onClick={() => save('draft')}>{t.saveDraft}</Btn>
						<Btn type="submit" kind="main" icon={v.when === 'now' ? Send : CalendarClock} busy={busy === v.when} disabled={up !== null || Boolean(busy)}>{v.when === 'now' ? (alone ? t.approveNow : manual ? t.readyNow : t.publishNow) : editing ? t.saveChanges : alone ? t.approveAt : manual ? t.remindMe : t.schedule}</Btn>
					</div>
				</form>
				<Preview channel={channel} text={v.text} link={v.link} media={v.media} at={v.when === 'schedule' ? at : null} />
			</div>
		</div>
	);
}

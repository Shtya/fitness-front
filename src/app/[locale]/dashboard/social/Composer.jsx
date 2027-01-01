'use client';

import { useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, CalendarClock, ImagePlus, MessageCircle, Send, Link2, Share2, Sparkles, ThumbsUp, X } from 'lucide-react';
import { addDays, dayKey, fileUrl, fromKeys, goodTime, hourKey, social, startOfDay, wrong } from './social-lib';
import { canInstall } from './Install';
import { Btn, Face, useWords } from './parts';

const MAX = 48 * 1024 * 1024;

export function Preview({ channel, text, link, media, at }) {
	const { t, f } = useWords();
	const shown = media.slice(0, 4);
	return (
		<aside className="so-preview" aria-label={t.preview}>
			<h2>{t.preview}</h2>
			<article>
				<header><Face name={channel?.name} src={channel?.pictureUrl} /><div><b dir="auto">{channel?.name}</b><span>{at ? f.when(at) : t.previewNow}</span></div></header>
				<p dir="auto" className={text ? '' : 'is-blank'}>{text || t.textPh}</p>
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
				<footer aria-hidden><ThumbsUp /><MessageCircle /><Share2 /></footer>
			</article>
		</aside>
	);
}

export default function Composer({ post, day, channels, auto, poster, onInstall, onClose, onSaved }) {
	const { t, f, rtl } = useWords();
	const start = useMemo(() => {
		const time = post?.scheduledAt && new Date(post.scheduledAt) > new Date() ? new Date(post.scheduledAt) : goodTime(day || new Date());
		return { channelId: post?.channelId || channels[0]?.id, text: post?.text || '', link: post?.link || '', media: post?.media || [], day: dayKey(time), hour: hourKey(time), when: 'schedule' };
	}, [post, day, channels]);
	const [v, setV] = useState(start);
	const set = patch => setV(old => ({ ...old, ...patch }));
	const [busy, setBusy] = useState('');
	const [up, setUp] = useState(null);
	const [leaving, setLeaving] = useState(false);
	const [idea, setIdea] = useState(null);
	const [from, setFrom] = useState(null); // the link of a post he likes, while the box for it is open
	const [source, setSource] = useState(null);
	const [error, setError] = useState('');
	const files = useRef(null);
	const manual = channels.find(c => c.id === v.channelId)?.manual;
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
			setV(old => ({ ...old, text: [old.text.trim(), got.text].filter(Boolean).join('\n\n'), link: old.link || got.link || '' }));
			setSource({ by: got.by, url: got.url, video: got.video, missed: got.missed });
			setFrom(null);
			if (got.photos.length) await add(got.photos.map((p, i) => new File([Uint8Array.from(atob(p.data), c => c.charCodeAt(0))], `photo-${i + 1}.${p.type.split('/')[1]}`, { type: p.type })));
		} else setError(t.bring.problems[got?.code] || t.bring.problems.unread);
		setBusy('');
	};
	const credit = source && t.bring.credit(source.by, source.url);

	const now = new Date();
	const quick = [['today19', startOfDay(now), 19], ['tomorrow9', addDays(startOfDay(now), 1), 9], ['tomorrow19', addDays(startOfDay(now), 1), 19]].map(([key, d, h]) => { const x = new Date(d); x.setHours(h); return [key, x]; }).filter(([, d]) => d > now);
	const editing = post?.status === 'scheduled';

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
				<form onSubmit={e => { e.preventDefault(); save(v.when); }}>
					{channels.length > 1 && (
						<label className="so-field"><span>{t.page}</span><select value={v.channelId} onChange={e => set({ channelId: e.target.value })}>{channels.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
					)}
					<div className="so-field">
						<div className="so-field__top"><label htmlFor="so-text">{t.text}</label><div className="so-field__tools">{from === null && (poster.version || (poster.version === null && canInstall())) && <button type="button" className="so-text" disabled={Boolean(busy)} onClick={() => setFrom('')}><Link2 aria-hidden />{t.bring.open}</button>}{idea === null && <button type="button" className="so-text" onClick={() => setIdea('')}><Sparkles aria-hidden />{t.ai}</button>}</div></div>
						{from !== null && (
							<div className="so-idea">
								<label><span>{t.bring.label}</span><input type="url" dir="ltr" autoFocus placeholder="https://www.facebook.com/…" value={from} onChange={e => setFrom(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (from.trim() && !busy) bring(); } }} /></label>
								<div><Btn kind="soft" icon={Link2} busy={busy === 'read'} disabled={!from.trim() || Boolean(busy)} onClick={bring}>{busy === 'read' ? t.bring.busy : t.bring.go}</Btn><Btn kind="quiet" disabled={busy === 'read'} onClick={() => setFrom(null)}>{t.no}</Btn></div>
							</div>
						)}
						{source && (
							<div className="so-from" role="status">
								<p>{t.bring.done(source.by)}</p>
								{source.video && <p>{t.bring.video}</p>}
								{source.missed > 0 && <p>{t.bring.missed(f.number(source.missed))}</p>}
								<p className="so-hint">{t.bring.rights}</p>
								{!v.text.includes(credit) && <Btn onClick={() => set({ text: `${v.text.trim()}\n\n${credit}`.trim() })}>{t.bring.addCredit}</Btn>}
							</div>
						)}
						{idea !== null && (
							<div className="so-idea">
								<label><span>{t.aiIdea}</span><textarea rows={2} autoFocus dir="auto" maxLength={2000} placeholder={t.aiIdeaPh} value={idea} onChange={e => setIdea(e.target.value)} /></label>
								<div><Btn kind="soft" icon={Sparkles} busy={busy === 'ai'} disabled={!idea.trim()} onClick={writeIt}>{busy === 'ai' ? t.aiBusy : t.aiGo}</Btn><Btn kind="quiet" onClick={() => setIdea(null)}>{t.no}</Btn></div>
							</div>
						)}
						<textarea id="so-text" className="so-words" dir="auto" rows={9} maxLength={20000} placeholder={t.textPh} value={v.text} onChange={e => set({ text: e.target.value })} />
					</div>
					<div className="so-field">
						<div className="so-media" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); add([...e.dataTransfer.files]); }}>
							{v.media.map(m => (
								<span key={m.file}>{m.kind === 'video' ? <video src={fileUrl(m.file)} preload="metadata" muted /> : <img src={fileUrl(m.file)} alt="" />}<button type="button" aria-label={t.removeMedia} onClick={() => set({ media: v.media.filter(x => x !== m) })}><X /></button></span>
							))}
							{v.media[0]?.kind !== 'video' && v.media.length < 10 && <button type="button" disabled={up !== null} onClick={() => files.current.click()}><ImagePlus aria-hidden />{up === null ? t.addMedia : t.uploading(up)}</button>}
							<input ref={files} type="file" hidden multiple accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime" onChange={e => { add([...e.target.files]); e.target.value = ''; }} />
						</div>
						<small>{t.mediaHint}</small>
					</div>
					{!v.media.length && <label className="so-field"><span>{t.link}</span><input type="url" dir="ltr" placeholder={t.linkPh} value={v.link} onChange={e => set({ link: e.target.value })} /></label>}
					<fieldset className="so-when">
						<legend>{t.when}</legend>
						<div className="so-switch">
							{['schedule', 'now'].map(key => <label key={key}><input type="radio" name="when" checked={v.when === key} onChange={() => set({ when: key })} /><span>{key === 'now' ? t.now : t.at}</span></label>)}
						</div>
						{v.when === 'schedule' && (
							<>
								<div className="so-quick">{quick.map(([key, d]) => <button type="button" key={key} aria-pressed={at && +at === +d} onClick={() => set({ day: dayKey(d), hour: hourKey(d) })}>{t.quick[key]}</button>)}</div>
								<div className="so-pair">
									<label className="so-field"><span>{t.day}</span><input type="date" min={dayKey(now)} value={v.day} onChange={e => set({ day: e.target.value })} /></label>
									<label className="so-field"><span>{t.time}</span><input type="time" value={v.hour} onChange={e => set({ hour: e.target.value })} /></label>
								</div>
							</>
						)}
					</fieldset>
					{error && <p className="so-error" role="alert">{error}</p>}
					<div className="so-write__acts">
						<Btn type="submit" kind="main" icon={v.when === 'now' ? Send : CalendarClock} busy={busy === v.when} disabled={up !== null || Boolean(busy)}>{v.when === 'now' ? (alone ? t.approveNow : manual ? t.readyNow : t.publishNow) : editing ? t.saveChanges : alone ? t.approveAt : manual ? t.remindMe : t.schedule}</Btn>
						<Btn busy={busy === 'draft'} disabled={up !== null || Boolean(busy)} onClick={() => save('draft')}>{t.saveDraft}</Btn>
					</div>
				</form>
				<Preview channel={channels.find(c => c.id === v.channelId)} text={v.text} link={v.link} media={v.media} at={v.when === 'schedule' ? at : null} />
			</div>
		</div>
	);
}

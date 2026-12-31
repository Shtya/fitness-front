'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowLeft, ArrowRight, BellRing, Check, Copy, Download, Pencil, Send } from 'lucide-react';
import { enableWebPush, webPushState } from '@/lib/web-push';
import { fileUrl, social, wrong } from './social-lib';
import { Btn, useWords } from './parts';
import { Preview } from './Composer';

const HOME = 'https://www.facebook.com/';
const sharer = link => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`;

/** Without this nothing can call him when it is time. Shows nothing once it is on. */
export function TurnOnReminder() {
	const { t } = useWords();
	const [state, setState] = useState(null);
	const [busy, setBusy] = useState(false);
	useEffect(() => {
		let on = true;
		webPushState().then(s => on && setState(s), () => {});
		return () => { on = false; };
	}, []);
	const iphone = state === 'unsupported' && /iPhone|iPad/.test(navigator.userAgent);
	if (state !== 'off' && state !== 'blocked' && !iphone) return null;
	const turnOn = async () => {
		setBusy(true);
		try { const next = await enableWebPush(); setState(next); if (next === 'on') toast.success(t.remindOn); } catch { toast.error(t.remindFailed); }
		setBusy(false);
	};
	return <div className="so-note" role="status"><BellRing aria-hidden /><p>{iphone ? t.remindIphone : state === 'blocked' ? t.remindBlocked : t.remindOff}</p>{state === 'off' && <Btn kind="main" busy={busy} onClick={turnOn}>{t.remindDo}</Btn>}</div>;
}

/** A post for a personal profile, one tap from Facebook. Facebook lets only the person press "Post" there. */
export default function Handoff({ post, channel, onRun, onClose, onEdit, onDone }) {
	const { t, rtl } = useWords();
	const [files, setFiles] = useState(null); // ready before the tap: the share window opens only straight from one
	const [gone, setGone] = useState(false);
	const [link, setLink] = useState('');
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const Back = rtl ? ArrowRight : ArrowLeft;
	const media = post.media;
	const which = media.map(m => m.file).join();
	const words = [post.text, media.length ? post.link : ''].filter(Boolean).join('\n\n');

	useEffect(() => {
		let on = true;
		if (!media.length) return undefined;
		Promise.all(media.map(async (m, i) => { const r = await fetch(fileUrl(m.file)); if (!r.ok) throw new Error(); const b = await r.blob(); return new File([b], `post-${i + 1}.${m.file.split('.').pop()}`, { type: b.type }); })).then(list => on && setFiles(list), () => on && setFiles([]));
		return () => { on = false; };
	}, [which]); // by name: the list is read again every minute

	const canShare = Boolean(files?.length && navigator.canShare?.({ files }) && matchMedia('(pointer: coarse)').matches);
	// Not awaited: waiting would lose the tap, and the share window or the new tab would be refused.
	const copy = () => words && navigator.clipboard?.writeText(words).then(() => toast.success(t.textCopied), () => toast.error(t.copyFailed));
	const share = () => { copy(); navigator.share({ files }).then(() => setGone(true), e => e?.name !== 'AbortError' && toast.error(t.shareFailed)); };
	const open = () => { copy(); window.open(!media.length && post.link ? sharer(post.link) : HOME, '_blank', 'noopener'); setGone(true); };
	const save = () => { for (const file of files) { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); } };
	const done = async e => {
		e.preventDefault();
		setBusy(true);
		setError('');
		try { await social.done(post.id, link.trim() || null); toast.success(t.isOut); onDone(); } catch (e2) { setError(e2?.response?.status === 400 ? t.badLink : wrong(e2, t)); setBusy(false); }
	};

	return (
		<div className="so-write">
			<header className="so-sub">
				<button type="button" className="so-icon" aria-label={t.back} onClick={onClose}><Back /></button>
				<h1>{t.readyTitle}</h1>
				<Btn icon={Pencil} onClick={onEdit}>{t.edit}</Btn>
			</header>
			{post.problem && <div className="so-note" role="alert"><p>{t.problems[post.problem] || t.problems.other}</p></div>}
			<div className="so-write__cols">
				<div className="so-hand">
					{onRun && <section><h2>{t.stepPost}</h2><p>{t.howAuto}</p><div className="so-hand__acts"><Btn kind="main" icon={Send} onClick={onRun}>{t.approveNow}</Btn></div></section>}
					<section>
						<h2>{onRun ? t.byHand : t.stepPost}</h2>
						<p>{canShare ? t.howShare : media.length ? t.howFiles : t.howText}</p>
						<div className="so-hand__acts">
							{canShare ? <Btn kind={onRun ? '' : 'main'} icon={Send} onClick={share}>{t.toFacebook}</Btn> : (
								<>
									{media.length > 0 && <Btn icon={Download} busy={files === null} disabled={!files?.length} onClick={save}>{t.saveFiles}</Btn>}
									<Btn kind={onRun ? '' : 'main'} icon={Send} onClick={open}>{words ? t.copyOpen : t.openFb}</Btn>
								</>
							)}
							{words && <Btn kind="quiet" icon={Copy} onClick={copy}>{t.copyText}</Btn>}
						</div>
					</section>
					<form onSubmit={done} className={gone ? 'is-next' : ''}>
						<h2>{t.stepDone}</h2>
						<label className="so-field"><span>{t.postLink}</span><input type="text" inputMode="url" dir="ltr" placeholder="https://www.facebook.com/..." value={link} onChange={e => setLink(e.target.value)} /></label>
						{error && <p className="so-error" role="alert">{error}</p>}
						<Btn type="submit" kind={gone ? 'main' : ''} icon={Check} busy={busy}>{t.itIsOut}</Btn>
					</form>
				</div>
				<Preview channel={channel} text={post.text} link={post.link} media={media} at={null} />
			</div>
		</div>
	);
}

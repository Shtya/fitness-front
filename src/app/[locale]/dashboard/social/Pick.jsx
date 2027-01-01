'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ExternalLink, ImageIcon, Link2, Pencil, Play, ThumbsUp, Video } from 'lucide-react';
import { Face, useWords } from './parts';

const SHORT = 90; // letters: a line or two reads better large

/** Facebook's small pictures stop opening after some days; the full ones still come when the post is saved. */
function Pic({ src, more, film }) {
	const [bad, setBad] = useState(false);
	return <span>{src && !bad ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)} /> : <ImageIcon aria-hidden />}{film && <i className="so-pick__play" aria-hidden><Play /></i>}{more && <b>{more}</b>}</span>;
}

/** One post to choose. Pressing anywhere on it picks it; long words open in their place. */
export default function Pick({ item, title, order, when, onPick, onText, locked }) {
	const { t, f } = useWords();
	const m = t.many;
	const [editing, setEditing] = useState(false);
	const [open, setOpen] = useState(false);
	const [long, setLong] = useState(false);
	const words = useRef(null);
	const picked = order > 0;
	const pics = item.small?.slice(0, 3) || [];
	const film = item.clip || item.film;

	useEffect(() => {
		const box = words.current;
		if (!box || open) return undefined;
		const look = () => setLong(box.scrollHeight > box.clientHeight + 2);
		const watch = new ResizeObserver(look);
		watch.observe(box);
		look();
		return () => watch.disconnect();
	}, [open, editing, item.text]);

	const press = e => { if (!locked && !editing && !e.target.closest('button, a, textarea') && !window.getSelection()?.toString()) onPick(); };
	return (
		<li className={`so-pick ${picked ? 'is-picked' : ''} ${pics.length ? 'has-pics' : ''} ${locked ? 'is-locked' : ''}`} onClick={press}>
			<button type="button" className="so-pick__open" aria-pressed={picked} disabled={locked} onClick={onPick}>
				{item.by && <Face name={item.by} size={38} />}
				<span className="so-pick__who"><b dir="auto">{item.by || title}</b>{item.at && <small>{f.ago(new Date(item.at * 1000))}</small>}</span>
				{item.used && !picked && <em>{m.used}</em>}
				<span className="so-pick__n" aria-hidden>{picked ? f.number(order) : <Check />}</span>
				{picked && <span className="sr-only">{m.picked(f.number(order))}</span>}
			</button>
			{editing ? <textarea className="so-says" dir="auto" rows={6} autoFocus maxLength={20000} aria-label={t.text} value={item.text} disabled={locked} onChange={e => onText(e.target.value)} />
				: item.text && <p ref={words} className={`so-says ${open ? 'is-open' : ''} ${!pics.length && item.text.length <= SHORT ? 'is-short' : ''}`} dir="auto">{item.text}</p>}
			{!editing && (long || open) && <button type="button" className="so-pick__more" aria-expanded={open} onClick={() => setOpen(o => !o)}>{open ? m.less : m.more}</button>}
			{pics.length > 0 && <div className={`so-pick__pics is-${pics.length}`}>{pics.map((src, i) => <Pic key={src || i} src={src} film={film} more={i === 2 && item.total > 3 ? `+${f.number(item.total - 3)}` : ''} />)}</div>}
			{!pics.length && item.film && <video className="so-pick__film" src={item.film} preload="metadata" muted />}
			{(film || item.video) && <p className="so-pick__note"><Video aria-hidden />{film ? m.hasVideo : m.video}</p>}
			{item.link && <p className="so-pick__note"><Link2 aria-hidden />{t.link}</p>}
			{item.failed && <p className="so-error" role="alert">{item.failed}</p>}
			<footer>
				{item.reactions != null && <span><ThumbsUp aria-hidden />{f.number(item.reactions)}<i className="sr-only">{t.reactions}</i></span>}
				{item.total > 0 && !pics.length && <span><ImageIcon aria-hidden />{f.number(item.total)}<i className="sr-only">{m.photos}</i></span>}
				{item.url && <a className="so-icon" href={item.url} target="_blank" rel="noreferrer" aria-label={t.openOnFb} title={t.openOnFb}><ExternalLink /></a>}
				<button type="button" className="so-text" disabled={locked} onClick={() => setEditing(e => !e)}>{editing ? <Check aria-hidden /> : <Pencil aria-hidden />}{editing ? m.editDone : t.edit}</button>
			</footer>
			{picked && when && <p className="so-pick__when">{m.goes(f.when(when))}</p>}
		</li>
	);
}

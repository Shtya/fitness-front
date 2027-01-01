'use client';

import { createContext, useContext, useState } from 'react';
import { ImageIcon, LoaderCircle } from 'lucide-react';

/** { t, f, locale, rtl } for every piece of the page. */
export const Words = createContext(null);
export const useWords = () => useContext(Words);

export function Btn({ kind = '', busy, icon: Icon, children, className = '', ...rest }) {
	return (
		<button type="button" {...rest} disabled={busy || rest.disabled} className={`so-btn ${kind && `is-${kind}`} ${className}`}>
			{busy ? <LoaderCircle className="so-spin" aria-hidden /> : Icon && <Icon aria-hidden />}
			{children}
		</button>
	);
}

/** A button that asks once, in its own place. */
export function Sure({ label, icon: Icon, yes, note, onYes, busy }) {
	const { t } = useWords();
	const [ask, setAsk] = useState(false);
	if (!ask) return <Btn kind="quiet" icon={Icon} busy={busy} onClick={() => setAsk(true)}>{label}</Btn>;
	return (
		<span className="so-sure" role="group">
			{note && <span>{note}</span>}
			<Btn kind="danger" autoFocus onClick={() => { setAsk(false); onYes(); }}>{yes}</Btn>
			<Btn kind="quiet" onClick={() => setAsk(false)}>{t.no}</Btn>
		</span>
	);
}

export function Face({ name, src, size = 40 }) {
	const [bad, setBad] = useState(false);
	return (
		<span className="so-face" style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden>
			{src && !bad ? <img src={src} alt="" onError={() => setBad(true)} /> : [...(name || '?').trim()][0]}
		</span>
	);
}

export function Thumb({ src, video }) {
	const [bad, setBad] = useState(false);
	return <span className="so-thumb" aria-hidden>{src && !bad ? <img src={src} alt="" loading="lazy" onError={() => setBad(true)} /> : video ? <video src={video} preload="metadata" muted /> : <ImageIcon />}</span>;
}

export function Empty({ title, icon: Icon, children }) {
	return <div className="so-empty">{Icon && <i aria-hidden><Icon /></i>}<p>{title}</p>{children && <div>{children}</div>}</div>;
}

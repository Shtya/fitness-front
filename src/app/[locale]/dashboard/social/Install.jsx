'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, RefreshCw, X } from 'lucide-react';
import { Btn, useWords } from './parts';

const FILE = '/extensions/so7bafit-facebook.zip';
const EXTENSIONS = 'chrome://extensions';
const TRIED = 'social:extension-tried';

/** Chrome, Edge or Brave on a computer: the only places the extension can be installed. */
export const canInstall = () => /Chrome\//.test(navigator.userAgent) && !/Android|Mobile/.test(navigator.userAgent) && !matchMedia('(pointer: coarse)').matches;

function Copyable({ text }) {
	const { t } = useWords();
	const [said, setSaid] = useState(''); // here and not a toast: a toast sits behind the open dialog
	const copy = () => navigator.clipboard.writeText(text).then(() => setSaid(t.copied), () => setSaid(t.copyFailed));
	useEffect(() => { if (!said) return; const id = setTimeout(() => setSaid(''), 2000); return () => clearTimeout(id); }, [said]);
	return <span className="so-copy"><code dir="ltr">{text}</code><button type="button" className="so-icon" aria-label={`${t.copy}: ${text}`} title={t.copy} onClick={copy}>{said === t.copied ? <Check /> : <Copy />}</button><small role="status">{said}</small></span>;
}

/** After "Extract all" the folder sits in Downloads under the file's own name. */
export function InstallSteps({ update }) {
	const { t } = useWords();
	const [folder, setFolder] = useState('');
	useEffect(() => setFolder(/Windows/.test(navigator.userAgent) ? '%USERPROFILE%\\Downloads\\so7bafit-facebook' : '~/Downloads/so7bafit-facebook'), []);
	const recheck = () => { sessionStorage.setItem(TRIED, '1'); window.location.reload(); };
	return (
		<>
			<ol className="so-steps">
				<li><b>{t.ext1}</b><a className="so-btn is-main" href={FILE} download><Download aria-hidden />{t.extGet}</a></li>
				<li><b>{t.ext2}</b><p>{update ? t.extUpFiles : t.ext2b}</p></li>
				<li><b>{t.ext3}</b><Copyable text={EXTENSIONS} /><p>{t.ext3b}</p></li>
				{update ? <li><b>{t.extUp}</b><p>{t.extUpText}</p></li> : <li><b>{t.ext4}</b><p>{t.ext4b}</p><Copyable text={folder} /></li>}
			</ol>
			<Btn kind="main" icon={RefreshCw} onClick={recheck}>{t.extDone}</Btn>
		</>
	);
}

export default function Install({ update, onClose }) {
	const { t, rtl } = useWords();
	const box = useRef(null);
	const [tried, setTried] = useState(false);
	useEffect(() => {
		box.current.showModal();
		setTried(sessionStorage.getItem(TRIED) === '1');
		sessionStorage.removeItem(TRIED);
	}, []);
	return (
		<dialog ref={box} className="so so-dialog" dir={rtl ? 'rtl' : 'ltr'} aria-labelledby="so-install" onClose={onClose} onClick={e => e.target === box.current && box.current.close()}>
			<div>
				<header><h2 id="so-install">{update ? t.acc.old : t.extAsk}</h2><button type="button" className="so-icon" aria-label={t.close} onClick={() => box.current.close()}><X /></button></header>
				{tried ? <p className="so-error" role="alert">{update ? t.extOldYet : t.extNotYet}</p> : <p>{update ? t.acc.oldText : t.extText}</p>}
				<InstallSteps update={update} />
				<Btn kind="quiet" onClick={() => box.current.close()}>{update ? t.close : t.extLater}</Btn>
			</div>
		</dialog>
	);
}

'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Copy, Eye, EyeOff, KeyRound, Pencil, Plus, Trash2 } from 'lucide-react';
import { social, wrong } from './social-lib';
import { Btn, Empty, Face, Sure, useWords } from './parts';

const SHOWN_MS = 30000;

function Secret({ id, onProblem }) {
	const { t } = useWords();
	const [text, setText] = useState('');
	const [busy, setBusy] = useState(false);
	useEffect(() => {
		if (!text) return undefined;
		const timer = setTimeout(() => setText(''), SHOWN_MS);
		return () => clearTimeout(timer);
	}, [text]);
	const ask = async then => {
		setBusy(true);
		try { await then(text || (await social.loginPassword(id)).password); } catch (e) { onProblem(e); }
		setBusy(false);
	};
	return (
		<p className="so-key__line">
			{text ? <code dir="ltr">{text}</code> : <span aria-label={t.keys.hidden}>••••••••</span>}
			<button type="button" className="so-icon" disabled={busy} aria-pressed={Boolean(text)} aria-label={text ? t.keys.hide : t.keys.show} title={text ? t.keys.hide : t.keys.show} onClick={() => (text ? setText('') : ask(setText))}>{text ? <EyeOff /> : <Eye />}</button>
			<button type="button" className="so-icon" disabled={busy} aria-label={t.keys.copyPassword} title={t.keys.copyPassword} onClick={() => ask(async value => { await navigator.clipboard.writeText(value); toast.success(t.copied); })}><Copy /></button>
		</p>
	);
}

function KeyForm({ entry, onSave, onCancel }) {
	const { t } = useWords();
	const [v, setV] = useState({ name: entry?.name || '', login: entry?.login || '', password: '' });
	const [seen, setSeen] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const needed = !entry || !entry.login; // one that no longer opens has no old password to keep
	const set = key => e => setV(o => ({ ...o, [key]: e.target.value }));
	const submit = async e => {
		e.preventDefault();
		setBusy(true);
		setError('');
		try { await onSave({ name: v.name.trim(), login: v.login.trim(), password: v.password || undefined }); } catch (e2) { setError(t.keys.problems[e2?.response?.data?.code] || wrong(e2, t)); setBusy(false); }
	};
	// Named so that the browser does not offer to keep them for this site.
	return (
		<form className="so-key__form" autoComplete="off" onSubmit={submit}>
			<label className="so-field"><span>{t.keys.name}</span><input type="text" name="key-label" dir="auto" maxLength={120} autoFocus autoComplete="off" placeholder={t.keys.namePh} value={v.name} onChange={set('name')} /></label>
			<label className="so-field"><span>{t.keys.login}</span><input type="text" name="key-login" dir="ltr" maxLength={200} autoComplete="off" spellCheck={false} autoCapitalize="none" value={v.login} onChange={set('login')} /></label>
			<div className="so-field">
				<label htmlFor="so-key-password">{t.keys.password}</label>
				<div className="so-key__password"><input id="so-key-password" name="key-secret" type={seen ? 'text' : 'password'} dir="ltr" maxLength={500} autoComplete="new-password" spellCheck={false} autoCapitalize="none" placeholder={needed ? '' : t.keys.keep} value={v.password} onChange={set('password')} /><button type="button" className="so-icon" aria-pressed={seen} aria-label={seen ? t.keys.hide : t.keys.show} onClick={() => setSeen(s => !s)}>{seen ? <EyeOff /> : <Eye />}</button></div>
			</div>
			{error && <p className="so-error" role="alert">{error}</p>}
			<div className="so-key__acts"><Btn type="submit" kind="main" busy={busy} disabled={!v.login.trim() || (needed && !v.password)}>{t.keys.save}</Btn><Btn kind="quiet" onClick={onCancel}>{t.keys.cancel}</Btn></div>
		</form>
	);
}

/** Emails and passwords he wants to remember, locked in his own account on the server. */
export default function Logins() {
	const { t } = useWords();
	const [list, setList] = useState(null);
	const [failed, setFailed] = useState('');
	const [editing, setEditing] = useState(null); // 'new' or an id
	const [busy, setBusy] = useState('');
	const load = useCallback(() => social.logins().then(got => { setList(got); setFailed(''); }, e => setFailed(e?.response?.status === 404 ? t.keys.oldServer : wrong(e, t))), [t]);
	useEffect(() => { load(); }, [load]);
	const problem = e => toast.error(t.keys.problems[e?.response?.data?.code] || wrong(e, t));
	const save = id => async body => { setList(await (id ? social.changeLogin(id, body) : social.addLogin(body))); setEditing(null); toast.success(t.keys.saved); };
	const remove = async id => {
		setBusy(id);
		try { setList(await social.removeLogin(id)); } catch (e) { problem(e); }
		setBusy('');
	};
	const add = editing !== 'new' && list && <Btn kind={list.length ? '' : 'main'} icon={Plus} onClick={() => setEditing('new')}>{t.keys.add}</Btn>;
	return (
		<section className="so-keys">
			<div className="so-keys__top"><div><h2>{t.keys.title}</h2><p>{t.keys.text}</p></div>{list?.length > 0 && add}</div>
			{failed ? <Empty icon={KeyRound} title={failed}><Btn onClick={load}>{t.retry}</Btn></Empty> : !list ? <div className="so-bones" aria-hidden><i /></div> : (
				<>
					{editing === 'new' && <div className="so-key is-new"><KeyForm onSave={save()} onCancel={() => setEditing(null)} /></div>}
					{list.length > 0 && (
						<ul className="so-list">
							{list.map(k => (
								<li key={k.id} className="so-key">
									{editing === k.id ? <KeyForm entry={k} onSave={save(k.id)} onCancel={() => setEditing(null)} /> : (
										<>
											<Face name={k.name || k.login || '?'} size={48} />
											<div className="so-key__main">
												{k.name && <p className="so-key__name" dir="auto">{k.name}</p>}
												{k.login ? <p className="so-key__line"><span dir="ltr">{k.login}</span><button type="button" className="so-icon" aria-label={t.keys.copyLogin} title={t.keys.copyLogin} onClick={() => navigator.clipboard.writeText(k.login).then(() => toast.success(t.copied), () => {})}><Copy /></button></p> : <p className="so-row__why">{t.keys.problems.unreadable}</p>}
											</div>
											{k.login && <Secret id={k.id} onProblem={problem} />}
											<div className="so-key__acts"><Btn kind="quiet" icon={Pencil} onClick={() => setEditing(k.id)}>{t.edit}</Btn><Sure label={t.remove} icon={Trash2} yes={t.sureRemove} busy={busy === k.id} onYes={() => remove(k.id)} /></div>
										</>
									)}
								</li>
							))}
						</ul>
					)}
					{!list.length && editing !== 'new' && <Empty icon={KeyRound} title={t.keys.empty}>{add}</Empty>}
					<p className="so-hint">{t.keys.hint}</p>
				</>
			)}
		</section>
	);
}

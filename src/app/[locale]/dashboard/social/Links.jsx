'use client';

import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { CircleCheck, Copy, Download, ExternalLink, Unplug } from 'lucide-react';
import { FaFacebook, FaInstagram } from 'react-icons/fa';
import { fbEngagementApi } from '@/lib/facebook-engagement/fb-engagement-api';
import { social, wrong } from './social-lib';
import { Btn, Face, Sure, useWords } from './parts';

const SYSTEM_USERS = 'https://business.facebook.com/settings/system-users';
const CHANNEL = 'fb-engagement-oauth';

/** After Facebook Login the small window lands here with a one-time claim: use it, tell the big window, close. */
export function useLoginReturn(onDone, t) {
	const used = useRef(false);
	useEffect(() => {
		const url = new URL(window.location.href);
		const status = url.searchParams.get('facebook');
		const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL);
		if (channel) channel.onmessage = e => { e.data?.type === 'connected' ? (toast.success(t.connectDone), onDone()) : e.data?.type === 'error' && toast.error(t.problems.connect); };
		if (status && !used.current) {
			used.current = true;
			const claim = new URLSearchParams(url.hash.slice(1)).get('fbclaim');
			const small = url.searchParams.get('popup') === '1';
			window.history.replaceState(null, '', url.pathname);
			const finish = message => { if (small) { channel?.postMessage(message); window.close(); } else message.type === 'connected' ? (toast.success(t.connectDone), onDone()) : toast.error(t.problems.connect); };
			if (claim) fbEngagementApi.completeOAuth(claim).then(c => finish({ type: 'connected', pages: c.accounts?.length ?? 0 }), () => finish({ type: 'error' }));
			else finish({ type: 'error' });
		}
		return () => channel?.close();
	}, [onDone, t]);
}

function Connect({ data, onChange }) {
	const { t } = useWords();
	const [token, setToken] = useState('');
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const connect = async e => {
		e.preventDefault();
		setBusy(true);
		setError('');
		try {
			const next = await social.connect(token.trim());
			setToken('');
			if (!next.channels.some(c => c.active && !c.manual)) setError(t.problems.noPages);
			else toast.success(t.connectDone);
			onChange(next, true);
		} catch (e2) {
			const said = e2?.response?.data?.message;
			setError(e2?.response ? `${t.problems.connect} ${typeof said === 'string' ? said : ''}` : wrong(e2, t));
		}
		setBusy(false);
	};
	const login = async () => {
		const small = window.open('', '_blank', 'popup=yes,width=620,height=760');
		try { const { url } = await social.loginUrl(); if (small) small.location.href = url; else window.location.href = url; } catch (e) { small?.close(); toast.error(wrong(e, t)); }
	};
	return (
		<>
			{data.login && <Btn kind="main" icon={FaFacebook} onClick={login}>{t.login}</Btn>}
			<div className="so-how">
				<h3>{t.howTitle}</h3>
				<ol>
					<li><a href={SYSTEM_USERS} target="_blank" rel="noreferrer">{t.how1}<ExternalLink aria-hidden /></a> {t.how1b}</li>
					<li>
						{t.how2}
						<ul dir="ltr">{data.scopes.map(s => <li key={s}><code>{s}</code></li>)}</ul>
						<Btn kind="quiet" icon={Copy} onClick={() => navigator.clipboard.writeText(data.scopes.join('\n')).then(() => toast.success(t.copied), () => {})}>{t.copy}</Btn>
					</li>
					<li>
						{t.how3}
						<form onSubmit={connect}>
							<label className="so-field"><span>{t.token}</span><input type="password" dir="ltr" autoComplete="off" spellCheck={false} value={token} onChange={e => setToken(e.target.value)} /></label>
							<Btn type="submit" kind="main" busy={busy} disabled={token.trim().length < 20}>{busy ? t.connecting : t.connect}</Btn>
						</form>
						{error && <p className="so-error" role="alert" dir="auto">{error}</p>}
					</li>
				</ol>
				<p className="so-hint">{t.onlyPages}</p>
			</div>
		</>
	);
}

function ProfileForm({ profile, onChange }) {
	const { t } = useWords();
	const [name, setName] = useState(profile?.name || '');
	const [url, setUrl] = useState(profile?.url || '');
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const save = async e => {
		e.preventDefault();
		setBusy(true);
		setError('');
		try { const next = await social.saveProfile(name.trim(), url.trim() || null); toast.success(t.profileSaved); onChange(next); } catch (e2) { setError(e2?.response?.status === 400 ? t.badLink : wrong(e2, t)); }
		setBusy(false);
	};
	return (
		<form className="so-profile" onSubmit={save}>
			<label className="so-field"><span>{t.profileName}</span><input type="text" dir="auto" maxLength={120} value={name} onChange={e => setName(e.target.value)} /></label>
			<label className="so-field"><span>{t.profileUrl}</span><input type="text" inputMode="url" dir="ltr" placeholder="https://www.facebook.com/..." value={url} onChange={e => setUrl(e.target.value)} /></label>
			{error && <p className="so-error" role="alert">{error}</p>}
			<Btn type="submit" kind="main" busy={busy} disabled={!name.trim()}>{t.profileSave}</Btn>
			<p className="so-hint">{t.profileWhy}</p>
		</form>
	);
}

/** A personal profile or a Page: they work in different ways, so he says which first. */
function AddAccount({ data, onChange }) {
	const { t } = useWords();
	const [kind, setKind] = useState('profile');
	return (
		<div className="so-add">
			<fieldset>
				<legend>{t.pickKind}</legend>
				<div className="so-switch">{['profile', 'pageKind'].map(key => <label key={key}><input type="radio" name="kind" checked={kind === key} onChange={() => setKind(key)} /><span>{t[key]}</span></label>)}</div>
			</fieldset>
			<div><h3>{kind === 'profile' ? t.profileHello : t.welcome}</h3><p>{kind === 'profile' ? t.profileHelloText : t.welcomeText}</p></div>
			{kind === 'profile' ? <ProfileForm profile={data.channels.find(c => c.manual)} onChange={onChange} /> : <Connect data={data} onChange={onChange} />}
		</div>
	);
}

const EXTENSIONS = 'chrome://extensions';

/** The extension works in a computer's Chrome only, so a phone is not told about it. */
function Extension({ version }) {
	const { t } = useWords();
	const [phone, setPhone] = useState(true);
	useEffect(() => setPhone(matchMedia('(pointer: coarse)').matches), []);
	if (version === undefined || (phone && !version)) return null;
	return (
		<section className="so-how so-ext">
			<h2>{t.extTitle}</h2>
			{version ? <p className="so-ext__on"><CircleCheck aria-hidden />{t.extOn}</p> : (
				<>
					<p>{t.extText}</p>
					<ol>
						<li>{t.ext1}<a className="so-btn is-main" href="/extensions/so7bafit-facebook.zip" download><Download aria-hidden />{t.extGet}</a></li>
						<li>{t.ext2} <code dir="ltr">{EXTENSIONS}</code> <Btn kind="quiet" icon={Copy} onClick={() => navigator.clipboard.writeText(EXTENSIONS).then(() => toast.success(t.copied), () => {})}>{t.copy}</Btn></li>
						<li>{t.ext3}</li>
						<li>{t.ext4}</li>
					</ol>
				</>
			)}
			<p className="so-hint">{t.extNeeds}</p>
			<p className="so-hint">{t.extRisk}</p>
		</section>
	);
}

export default function Links({ data, extension, onChange }) {
	const { t, f } = useWords();
	const profile = data.channels.find(c => c.manual && c.active);
	const [busy, setBusy] = useState('');
	const none = !data.channels.some(c => c.active) && !data.links.length;
	const drop = async id => {
		setBusy(id);
		try { onChange(await social.disconnect(id)); toast.success(t.disconnected); } catch (e) { toast.error(wrong(e, t)); }
		setBusy('');
	};
	return (
		<div className="so-links">
			{!none && (
				<section>
					<h2>{t.linksTitle}</h2>
					<ul className="so-list">
						{profile && (
							<li className="so-link">
								<Face name={profile.name} />
								<div className="so-row__main"><p className="so-row__text" dir="auto">{profile.name}</p><p className="so-row__meta"><span>{t.profileTag}</span></p></div>
								<Sure label={t.removeProfile} icon={Unplug} yes={t.sureRemoveProfile} note={t.removeProfileHint} busy={busy === 'profile'} onYes={async () => { setBusy('profile'); try { onChange(await social.removeProfile()); } catch (e) { toast.error(wrong(e, t)); } setBusy(''); }} />
							</li>
						)}
						{data.links.map(link => (
							<li key={link.id} className="so-link">
								<Face name={link.pages[0] || link.name} src={data.channels.find(c => c.name === link.pages[0])?.pictureUrl} />
								<div className="so-row__main">
									<p className="so-row__text" dir="auto">{link.pages.join(rtlJoin(t)) || link.name}</p>
									<p className="so-row__meta"><b className={link.status === 'connected' ? 'is-ok' : 'is-bad'}>{link.status === 'connected' ? t.connected : t.stopped}</b>{link.expiresAt && <span>{t.expires(f.date(link.expiresAt))}</span>}</p>
									{link.missing.length > 0 && <div className="so-row__why">{t.missing}<ul>{link.missing.map(s => <li key={s}>{t.scopeFor[s]} <code dir="ltr">{s}</code></li>)}</ul></div>}
								</div>
								<Sure label={t.disconnect} icon={Unplug} yes={t.sureDisconnect} note={t.disconnectHint} busy={busy === link.id} onYes={() => drop(link.id)} />
							</li>
						))}
					</ul>
				</section>
			)}
			{profile && <Extension version={extension} />}
			{none ? <AddAccount data={data} onChange={onChange} /> : <details className="so-more-link" open={!data.channels.some(c => c.active)}><summary>{t.addAccount}</summary>{profile ? <Connect data={data} onChange={onChange} /> : <AddAccount data={data} onChange={onChange} />}</details>}
			<section className="so-soon"><FaInstagram aria-hidden /><p><b>{t.instagram}</b> {t.instagramSoon}</p></section>
		</div>
	);
}

const rtlJoin = t => (t.title === 'Social' ? ', ' : '، ');

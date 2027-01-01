'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { ArrowLeftRight, CircleCheck, LockKeyhole, LogIn, LogOut, Pencil, Plus, Save, Send, Trash2 } from 'lucide-react';
import { postsFrom } from './queue';
import { Btn, Empty, Face, Sure, useWords } from './parts';

const NAME_TRIES = 12; // a new account's name is known once its page has loaded

/** His own Facebook accounts, kept by the extension in this browser. Posts go out from the one he switched to; the server hears only its name and number. */
export default function Accounts({ poster, channel, onPostFrom, onInstall }) {
	const { t } = useWords();
	const { version, accounts: able, call } = poster;
	const [list, setList] = useState(null);
	const [busy, setBusy] = useState('');
	const [naming, setNaming] = useState('');
	const working = useRef(false);

	const load = useCallback(() => call('accounts').then(got => got?.list && setList(got.list)), [call]);
	useEffect(() => {
		if (!able) return undefined;
		load();
		// He signs in on the Facebook tab and comes back here.
		const look = () => document.visibilityState === 'visible' && !working.current && load();
		const id = setInterval(look, 3000);
		document.addEventListener('visibilitychange', look);
		return () => { clearInterval(id); document.removeEventListener('visibilitychange', look); };
	}, [able, load]);

	const act = async (type, account, more) => {
		working.current = true;
		setBusy(type + (account || ''));
		const end = await call(type, { account, ...more });
		if (!end?.ok) toast.error(t.acc.problems[end?.code] || t.acc.problems.changed, { duration: 8000 });
		await load();
		working.current = false;
		setBusy('');
		return end?.ok;
	};

	const useFor = async account => {
		setBusy(`from${account.id}`);
		await onPostFrom(account.real || account.name, account.id);
		setBusy('');
	};
	const change = async id => {
		if (!await act('switch', id) || !channel) return;
		for (let i = 0; i < NAME_TRIES; i++) {
			const open = (await call('accounts'))?.list?.find(a => a.id === id);
			if (open?.real || open?.name) { if (!postsFrom(channel, open)) await useFor(open); return; }
			await new Promise(done => setTimeout(done, 1000));
		}
	};

	if (version === undefined) return null;
	if (!version) return <Empty icon={ArrowLeftRight} title={t.acc.needs}>{onInstall ? <Btn kind="main" onClick={onInstall}>{t.extHow}</Btn> : <p>{t.acc.computer}</p>}</Empty>;
	if (!able) return <Empty icon={ArrowLeftRight} title={t.acc.old}><p>{t.acc.oldText}</p><Btn kind="main" onClick={onInstall}>{t.acc.update}</Btn></Empty>;
	if (!list) return null;
	const add = <Btn className="so-accs__add" icon={Plus} busy={busy === 'add'} disabled={Boolean(busy)} onClick={() => act('add')}>{t.acc.add}</Btn>;
	return (
		<section className="so-accs">
			<div className="so-accs__top"><div><h2>{t.acc.title}</h2><p>{t.acc.text}</p></div></div>
				<ul className="so-accs__list">
					{list.map(a => {
						const name = a.name || t.acc.noName(a.id.slice(-4));
						return (
							<li key={a.id} className={a.current ? 'is-open' : ''}>
								<Face name={name} size={72} />
								{naming === a.id ? (
									<form className="so-accs__name" onSubmit={async e => { e.preventDefault(); const value = new FormData(e.currentTarget).get('name').trim(); if (value && await act('rename', a.id, { name: value })) setNaming(''); }}>
										<input name="name" dir="auto" defaultValue={a.name} maxLength={80} autoFocus aria-label={t.acc.name} onKeyDown={e => e.key === 'Escape' && setNaming('')} />
										<Btn type="submit" kind="main">{t.acc.saveName}</Btn>
									</form>
								) : (
									<div className="so-row__main">
										<p className="so-row__text"><span dir="auto">{name}</span>{!a.unsaved && <button type="button" className="so-icon" aria-label={`${t.acc.name}: ${name}`} title={t.acc.name} onClick={() => setNaming(a.id)}><Pencil /></button>}</p>
										{a.current ? <p className="so-accs__on"><CircleCheck aria-hidden />{a.unsaved ? t.acc.openUnsaved : t.acc.open}</p> : a.expired && <p className="so-row__meta"><span>{t.acc.expired}</span></p>}
									</div>
								)}
								{naming !== a.id && (
									<div className="so-accs__acts">
										{a.unsaved && <Btn kind="main" icon={Save} busy={busy === 'save'} disabled={Boolean(busy)} onClick={() => act('save')}>{t.acc.save}</Btn>}
										{!a.current && <Btn kind="main" icon={a.expired ? LogIn : ArrowLeftRight} busy={busy === `switch${a.id}`} disabled={Boolean(busy)} onClick={() => change(a.id)}>{a.expired ? t.acc.again : t.acc.switch}</Btn>}
										{a.current && channel && (a.real || a.name) && (postsFrom(channel, a) ? <p className="so-accs__from"><Send aria-hidden />{t.queue.fromHere}</p> : <Btn kind="main" icon={Send} busy={busy === `from${a.id}`} disabled={Boolean(busy)} onClick={() => useFor(a)}>{t.queue.useThis}</Btn>)}
										{!a.unsaved && <Sure label={t.acc.forget} icon={Trash2} yes={t.acc.forgetYes} busy={busy === `forget${a.id}`} onYes={() => act('forget', a.id)} />}
									</div>
								)}
							</li>
						);
					})}
					<li className="is-add">{add}</li>
				</ul>
			<div className="so-accs__know"><p><LogOut aria-hidden />{t.acc.logout}</p><p><LockKeyhole aria-hidden />{t.acc.hint}</p></div>
		</section>
	);
}

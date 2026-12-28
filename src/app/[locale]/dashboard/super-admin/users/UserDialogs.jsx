import { useEffect, useState } from 'react';
import { LoaderCircle, Wand2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import api from '@/utils/axios';
import { UserPageAccessFields, useUserPageAccess } from '@/components/page-access/UserPageAccessEditor';
import { buildAutoLoginUrl, buildWelcomeMessage, resolveShareLandingPath } from '@/lib/auto-login';
import { CopyButton, Dialog } from './Dialog';
import { errorText, goodPassword, loadTeam, strongPassword } from './users-lib';

/** Runs one request: `busy` while it goes, `error` in plain words when it fails. */
function useRequest(fallback, t) {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const run = async work => {
		setBusy(true);
		setError('');
		try {
			await work();
		} catch (err) {
			setError(t && err?.response?.status === 409 ? t.emailTaken : errorText(err, fallback));
		} finally {
			setBusy(false);
		}
	};
	return { busy, error, setError, run };
}

function Field({ label, note, children }) {
	return <label className="us-field"><span>{label}{note ? <small>{note}</small> : null}</span>{children}</label>;
}

function Foot({ t, onClose, busy, disabled, label, danger, cancel }) {
	return (
		<>
			<button type="button" className="us-btn" onClick={onClose}>{cancel || t.cancel}</button>
			<button type="submit" className={`us-btn ${danger ? 'is-danger' : 'is-main'}`} disabled={busy || disabled}>{busy ? <LoaderCircle className="animate-spin" /> : null}{label}</button>
		</>
	);
}

const Problem = ({ text }) => (text ? <p className="us-problem" role="alert">{text}</p> : null);

function PasswordInput({ value, onChange, t, ...rest }) {
	return (
		<div className="us-pass">
			<input className="us-input" dir="ltr" type="text" autoComplete="off" spellCheck={false} value={value} onChange={e => onChange(e.target.value)} {...rest} />
			<button type="button" className="us-text" onClick={() => onChange(strongPassword())}><Wand2 />{t.generate}</button>
		</div>
	);
}

/** What to send to the account's owner. */
function Login({ user, password, landing, t, locale }) {
	const link = buildAutoLoginUrl({ locale, email: user.email, password, next: landing });
	const message = buildWelcomeMessage({ locale, name: user.name, email: user.email, password, role: t.role[user.role], loginUrl: `${window.location.origin}/${locale}/auth`, autoLoginUrl: link, next: landing });
	return (
		<>
			<ul className="us-contact">
				<li><bdi>{user.email}</bdi><CopyButton value={user.email} t={t} /></li>
				<li><code dir="ltr">{password}</code><CopyButton value={password} t={t} /></li>
			</ul>
			<CopyButton value={message} label={t.copyMessage} t={t} />
			<CopyButton value={link} label={t.copyLink} t={t} />
			<p className="us-hint">{t.linkWarn}</p>
		</>
	);
}

export function EditDialog({ user, onClose, onDone, t, rtl }) {
	const [form, setForm] = useState({ name: user.name || '', email: user.email || '', phone: user.phone || '' });
	const { busy, error, setError, run } = useRequest(t.saveFailed, t);
	const set = key => event => setForm({ ...form, [key]: event.target.value });
	const save = () => {
		const body = { name: form.name.trim(), email: form.email.trim(), phone: form.phone.trim() };
		if (!body.name || !body.email) return setError(t.needNameEmail);
		return run(async () => {
			await api.put(`/auth/user/${user.id}`, body);
			onDone(t.saved);
		});
	};
	return (
		<Dialog title={t.editTitle} sub={user.name} onClose={onClose} onSubmit={save} t={t} rtl={rtl} foot={<Foot t={t} onClose={onClose} busy={busy} label={t.save} />}>
			<Field label={t.name}><input data-focus className="us-input" dir="auto" value={form.name} onChange={set('name')} /></Field>
			<Field label={t.email}><input className="us-input" dir="ltr" type="email" value={form.email} onChange={set('email')} /></Field>
			<Field label={t.phone} note={t.optional}><input className="us-input" dir="ltr" type="tel" value={form.phone} onChange={set('phone')} /></Field>
			<Problem text={error} />
		</Dialog>
	);
}

export function PasswordDialog({ user, onClose, t, rtl }) {
	const [password, setPassword] = useState('');
	const [saved, setSaved] = useState(false);
	const { busy, error, run } = useRequest(t.saveFailed);
	const save = () => run(async () => {
		await api.put(`/auth/super-admin/users/${user.id}/password`, { newPassword: password });
		setSaved(true);
	});
	if (saved) {
		return (
			<Dialog title={t.passwordTitle} sub={user.name} onClose={onClose} t={t} rtl={rtl} foot={<button type="button" className="us-btn is-main" onClick={onClose}>{t.done}</button>}>
				<p className="us-good" role="status">{t.passwordSaved}</p>
				<ul className="us-contact"><li><code dir="ltr">{password}</code><CopyButton value={password} t={t} /></li></ul>
			</Dialog>
		);
	}
	return (
		<Dialog title={t.passwordTitle} sub={user.name} onClose={onClose} onSubmit={save} t={t} rtl={rtl} foot={<Foot t={t} onClose={onClose} busy={busy} disabled={!goodPassword(password)} label={t.save} />}>
			<PasswordInput value={password} onChange={setPassword} t={t} aria-label={t.password} data-focus />
			<p className="us-hint">{password && !goodPassword(password) ? t.passwordShort : t.passwordHint}</p>
			<Problem text={error} />
		</Dialog>
	);
}

/** Making the details resets the password, so it is said before it happens. */
export function ShareDialog({ user, onClose, t, locale, rtl }) {
	const [made, setMade] = useState(null);
	const { busy, error, run } = useRequest(t.shareFailed);
	const make = () => run(async () => setMade((await api.post(`/auth/admin/users/${user.id}/credentials`)).data));
	if (made) {
		return (
			<Dialog title={t.shareTitle} sub={user.name} onClose={onClose} t={t} rtl={rtl} foot={<button type="button" className="us-btn is-main" onClick={onClose}>{t.done}</button>}>
				<Login user={{ ...user, email: made.email || user.email }} password={made.tempPassword} landing={resolveShareLandingPath(user)} t={t} locale={locale} />
			</Dialog>
		);
	}
	return (
		<Dialog title={t.shareTitle} sub={user.name} onClose={onClose} onSubmit={make} t={t} rtl={rtl} foot={<Foot t={t} onClose={onClose} busy={busy} label={t.shareMake} />}>
			<p>{t.shareAsk}</p>
			<Problem text={error} />
		</Dialog>
	);
}

export function PagesDialog({ user, onClose, onDone, t, rtl }) {
	const tAccess = useTranslations('pageAccess');
	const editor = useUserPageAccess(user.id, user.role);
	const { error, run } = useRequest(tAccess('saveFailed'));
	const save = () => run(async () => {
		await editor.save();
		onDone(t.saved);
	});
	return (
		<Dialog title={t.pagesTitle} sub={user.name} onClose={onClose} onSubmit={save} t={t} rtl={rtl} foot={<Foot t={t} onClose={onClose} busy={editor.saving} disabled={editor.status !== 'ready'} label={t.save} />}>
			<UserPageAccessFields editor={editor} />
			<Problem text={error} />
		</Dialog>
	);
}

export function DeleteDialog({ user, onClose, onDone, t, rtl }) {
	const { busy, error, run } = useRequest(t.deleteFailed);
	const team = user.counts?.clients ?? user.clients?.length ?? 0;
	const remove = () => run(async () => {
		await api.delete(`/auth/user/${user.id}`);
		onDone(t.deleted);
	});
	return (
		<Dialog title={t.deleteTitle(user.name)} sub={user.email} onClose={onClose} onSubmit={remove} t={t} rtl={rtl} foot={<Foot t={t} onClose={onClose} busy={busy} label={t.do.remove} danger />}>
			<p>{t.deleteHint}</p>
			{user.role === 'admin' && team + (user.counts?.coaches || 0) > 0 ? <p className="us-warn">{t.deleteTeam(user.counts?.coaches || 0, team)}</p> : null}
			{user.role === 'coach' && team > 0 ? <p className="us-warn">{t.deleteCoach(team)}</p> : null}
			<Problem text={error} />
		</Dialog>
	);
}

/** Details, then the pages they see, then what to send them. `start` is { role, adminId, coachId }. */
export function CreateDialog({ start, admins, onClose, onCreated, t, locale, rtl }) {
	const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', role: 'admin', adminId: '', coachId: '', ...start });
	const [step, setStep] = useState(0);
	const [made, setMade] = useState(null);
	const [coaches, setCoaches] = useState([]);
	const access = useUserPageAccess(made?.id, made?.role);
	const { busy, error, setError, run } = useRequest(t.createFailed, t);
	const set = key => event => setForm({ ...form, [key]: event.target.value });
	const isClient = form.role === 'client';

	useEffect(() => {
		setCoaches([]);
		if (!isClient || !form.adminId) return undefined;
		let gone = false;
		loadTeam(form.adminId).then(team => !gone && setCoaches(team.coaches)).catch(() => null);
		return () => {
			gone = true;
		};
	}, [isClient, form.adminId]);

	const create = () => {
		const name = form.name.trim();
		const email = form.email.trim();
		if (!name || !email) return setError(t.needNameEmail);
		if (form.password && !goodPassword(form.password)) return setError(t.passwordShort);
		return run(async () => {
			const { data } = await api.post('/auth/admin/users', {
				name,
				email,
				phone: form.phone.trim() || undefined,
				role: form.role,
				...(form.password ? { password: form.password } : {}),
				...(form.role !== 'admin' && form.adminId ? { adminId: form.adminId } : {}),
				...(isClient && form.coachId ? { coachId: form.coachId } : {}),
			});
			setMade({ id: data.user.id, name, email, role: form.role, password: data.tempPassword });
			setStep(1);
			onCreated();
		});
	};
	const savePages = () => run(async () => {
		await access.save();
		setStep(2);
	});

	const foot = [
		<Foot key="0" t={t} onClose={onClose} busy={busy} label={t.create} />,
		<Foot key="1" t={t} onClose={() => setStep(2)} cancel={t.skip} busy={access.saving} disabled={access.status !== 'ready'} label={t.saveNext} />,
		<button key="2" type="button" className="us-btn is-main" onClick={onClose}>{t.done}</button>,
	][step];

	return (
		<Dialog title={made ? t.created(made.name) : t.createTitle[form.role]} onClose={onClose} onSubmit={[create, savePages, onClose][step]} t={t} rtl={rtl} foot={foot}>
			<ol className="us-steps">{t.steps.map((label, i) => <li key={label} aria-current={i === step ? 'step' : undefined}>{label}</li>)}</ol>
			{step === 0 ? (
				<>
					{start?.role ? null : (
						<div className="us-roles" role="radiogroup" aria-label={t.title}>
							{['admin', 'coach', 'client'].map(role => (
								<button key={role} type="button" role="radio" aria-checked={form.role === role} onClick={() => setForm({ ...form, role, coachId: '' })}>{t.role[role]}</button>
							))}
						</div>
					)}
					<Field label={t.name}><input data-focus className="us-input" dir="auto" autoComplete="off" value={form.name} onChange={set('name')} /></Field>
					<Field label={t.email}><input className="us-input" dir="ltr" type="email" autoComplete="off" value={form.email} onChange={set('email')} /></Field>
					<Field label={t.phone} note={t.optional}><input className="us-input" dir="ltr" type="tel" autoComplete="off" value={form.phone} onChange={set('phone')} /></Field>
					{form.role !== 'admin' ? (
						<Field label={t.facts.admin}>
							<select className="us-input" value={form.adminId} onChange={e => setForm({ ...form, adminId: e.target.value, coachId: '' })}>
								<option value="">{t.noAdminOption}</option>
								{admins.map(admin => <option key={admin.id} value={admin.id}>{admin.name}</option>)}
							</select>
						</Field>
					) : null}
					{isClient && form.adminId ? (
						<Field label={t.facts.coach}>
							<select className="us-input" value={form.coachId} onChange={set('coachId')}>
								<option value="">{t.noCoachOption}</option>
								{coaches.map(coach => <option key={coach.id} value={coach.id}>{coach.name}</option>)}
							</select>
						</Field>
					) : null}
					<div className="us-field"><span>{t.password}<small>{t.optional}</small></span><PasswordInput value={form.password} onChange={password => setForm({ ...form, password })} t={t} aria-label={t.password} placeholder={t.passwordEmpty} /></div>
				</>
			) : null}
			{step === 1 ? <UserPageAccessFields editor={access} compact /> : null}
			{step === 2 ? (
				<Login user={made} password={made.password} landing={resolveShareLandingPath({ role: made.role, loginLandingPage: access.landingPageId, pageAccess: { locked: access.lockedIds } })} t={t} locale={locale} />
			) : null}
			<Problem text={error} />
		</Dialog>
	);
}

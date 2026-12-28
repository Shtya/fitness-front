import { useEffect, useState } from 'react';
import { ArrowUpLeft, ArrowUpRight, LogIn, X } from 'lucide-react';
import api from '@/utils/axios';
import { Avatar, actionsFor, Flags } from './UserRows';
import { CopyButton, Layer } from './Dialog';
import { ageOf, ago, fullDate, loadTeam } from './users-lib';

/** Everything about one person, and everything that can be done to them. */
export default function PersonPanel({ user: row, admins, onClose, onMoved, ctx }) {
	const { t, locale, does, me } = ctx;
	const [more, setMore] = useState(null);
	const [coaches, setCoaches] = useState(null);
	const [moving, setMoving] = useState(false);
	const [error, setError] = useState('');
	const user = { ...row, ...more };
	const admin = admins.find(a => a.id === user.adminId);
	const isClient = user.role === 'client';

	useEffect(() => {
		let gone = false;
		api.get(`/auth/profile/${row.id}`)
			.then(({ data }) => {
				if (!gone) setMore({ phone: data.phone, gender: data.gender, membership: data.membership, caloriesTarget: data.caloriesTarget, proteinPerDay: data.proteinPerDay, subscriptionEnd: data.subscriptionEnd, coach: data.coach, workoutPlan: data.activePlan, mealPlan: data.activeMealPlan });
			})
			.catch(() => null);
		if (row.role === 'client' && row.adminId) {
			loadTeam(row.adminId).then(team => !gone && setCoaches(team.coaches)).catch(() => null);
		}
		return () => {
			gone = true;
		};
	}, [row.id, row.role, row.adminId]);

	async function move(coachId) {
		setMoving(true);
		setError('');
		try {
			await api.post('/auth/coach/assign', { userId: user.id, coachId });
			setMore(prev => ({ ...prev, coach: coachId === admin?.id ? admin : coaches.find(c => c.id === coachId) }));
			onMoved();
		} catch {
			setError(t.moveFailed);
		} finally {
			setMoving(false);
		}
	}

	const join = parts => parts.filter(Boolean).join(locale === 'ar' ? '، ' : ', ');
	const gender = { male: t.male, female: t.female }[String(user.gender || '').toLowerCase()];
	const age = ageOf(user.birthDate);
	const facts = [
		[t.facts.joined, fullDate(user.created_at, locale)],
		[t.facts.login, user.lastLogin ? `${fullDate(user.lastLogin, locale)} (${ago(user.lastLogin, locale)})` : t.neverIn],
		[t.facts.sub, fullDate(user.subscriptionEnd, locale)],
		isClient && [t.facts.workout, user.workoutPlan?.name || (more && t.noPlan)],
		isClient && [t.facts.meals, user.mealPlan?.name || (more && t.noPlan)],
		isClient && [t.facts.targets, join([user.caloriesTarget && t.kcal(user.caloriesTarget), user.proteinPerDay && t.protein(user.proteinPerDay)])],
		[t.facts.about, join([gender, age && t.age(age)])],
		[t.facts.membership, user.membership === '-' ? '' : user.membership],
		[t.facts.pages, user.customPages ? t.customPages(user.customPages) : ''],
	].filter(fact => fact && fact[1]);
	const actions = actionsFor(user, does, t, me).filter(action => !['details', 'open'].includes(action.key));
	const Out = locale === 'ar' ? ArrowUpLeft : ArrowUpRight;

	return (
		<Layer onClose={onClose} label={user.name} className="us-panel" rtl={locale === 'ar'}>
			<header className="us-panel__head">
				<Avatar user={user} big />
				<div>
					<h2 dir="auto">{user.name}</h2>
					<p>{t.role[user.role]}</p>
				</div>
				<button type="button" className="us-icon" aria-label={t.close} title={t.close} onClick={onClose}><X /></button>
			</header>
			<div className="us-panel__body">
				<div className="us-panel__flags"><Flags user={user} ctx={ctx} /></div>
				{user.id !== me ? <button type="button" className="us-btn is-main is-wide" onClick={() => does.enter(user)}><LogIn />{t.do.open}</button> : null}

				<ul className="us-contact">
					<li><bdi>{user.email}</bdi><CopyButton value={user.email} t={t} /></li>
					{user.phone ? <li><bdi>{user.phone}</bdi><CopyButton value={user.phone} t={t} /></li> : null}
				</ul>

				<dl className="us-facts">
					{admin ? <div><dt>{t.facts.admin}</dt><dd><button type="button" className="us-text" title={t.openInTree} onClick={() => does.reveal(admin.id)}><bdi>{admin.name}</bdi><Out /></button></dd></div> : null}
					{isClient ? (
						<div>
							<dt><label htmlFor="us-coach">{t.facts.coach}</label></dt>
							<dd>
								{coaches && admin ? (
									<select id="us-coach" className="us-input" value={user.coach?.id || ''} disabled={moving} onChange={e => void move(e.target.value)}>
										{user.coach && user.coach.id !== admin.id && !coaches.some(c => c.id === user.coach.id) ? <option value={user.coach.id}>{user.coach.name}</option> : null}
										{!user.coach ? <option value="" disabled>{t.noCoachOption}</option> : null}
										{coaches.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
										<option value={admin.id}>{t.adminHimself}</option>
									</select>
								) : <bdi>{user.coach?.name || t.noCoachOption}</bdi>}
								{error ? <small className="us-error" role="alert">{error}</small> : null}
							</dd>
						</div>
					) : null}
					{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd><bdi>{value}</bdi></dd></div>)}
				</dl>

				<div className="us-panel__do">
					{actions.map(({ key, Icon, label, danger, onClick }) => (
						<button key={key} type="button" className={danger ? 'is-danger' : ''} onClick={onClick}><Icon />{label}</button>
					))}
				</div>
			</div>
		</Layer>
	);
}

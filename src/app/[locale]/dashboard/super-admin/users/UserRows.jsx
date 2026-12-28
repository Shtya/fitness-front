import { useMemo, useState } from 'react';
import { Ban, CheckCircle2, ChevronDown, Eye, KeyRound, LayoutGrid, LoaderCircle, LogIn, Pencil, Plus, RefreshCw, Send, Trash2, UserPlus } from 'lucide-react';
import ActionsMenu from '@/components/molecules/ActionsMenu';
import { ago, daysLeft, fullDate, groupTeam, initials } from './users-lib';

const PAGE = 30;

/** Everything that can be done to one person, in the order the menu and the details panel show it. */
export function actionsFor(user, does, t, me) {
	const own = user.id === me;
	return [
		!own && { key: 'open', group: 'go', Icon: LogIn, run: does.enter },
		{ key: 'details', group: 'go', Icon: Eye, run: does.details },
		user.role === 'admin' && { key: 'addCoach', group: 'add', Icon: UserPlus, run: () => does.add('coach', user) },
		['admin', 'coach'].includes(user.role) && { key: 'addClient', group: 'add', Icon: UserPlus, run: () => does.add('client', user) },
		{ key: 'edit', group: 'account', Icon: Pencil, run: does.edit },
		!own && { key: 'share', group: 'account', Icon: Send, run: does.share },
		{ key: 'password', group: 'account', Icon: KeyRound, run: does.password },
		user.role !== 'super_admin' && { key: 'pages', group: 'account', Icon: LayoutGrid, run: does.pages },
		!own && user.status !== 'active' && { key: 'activate', group: 'state', Icon: CheckCircle2, run: () => does.setStatus(user, 'active') },
		!own && user.status !== 'suspended' && { key: 'suspend', group: 'state', Icon: Ban, run: () => does.setStatus(user, 'suspended') },
		!own && { key: 'remove', group: 'danger', Icon: Trash2, danger: true, run: does.remove },
	]
		.filter(Boolean)
		.map(({ run, ...action }) => ({ ...action, label: t.do[action.key], onClick: () => run(user) }));
}

export function Avatar({ user, big }) {
	return <span className={`us-face is-${user.role} ${big ? 'is-big' : ''}`} aria-hidden>{initials(user.name)}</span>;
}

/** Nothing for an active account: only what needs attention is written. */
export function Flags({ user, ctx: { t, locale } }) {
	const left = daysLeft(user.subscriptionEnd);
	return (
		<>
			{user.status !== 'active' ? <span className={`us-flag is-${user.status}`}>{t.status[user.status] || user.status}</span> : null}
			{left !== null && left < 7 ? (
				<span className={`us-flag ${left < 0 ? 'is-suspended' : 'is-pending'}`} title={fullDate(user.subscriptionEnd, locale)}>
					{left < 0 ? t.subEnded(dayWord(left, locale)) : t.subEnds(dayWord(left, locale))}
				</span>
			) : null}
		</>
	);
}

const dayWord = (days, locale) => new Intl.RelativeTimeFormat(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en', { numeric: 'auto' }).format(...(Math.abs(days) > 60 ? [Math.trunc(days / 30), 'month'] : [days, 'day']));

/** One person on one line. The name covers the whole line, so a click anywhere but the actions counts. */
function Row({ user, ctx, open, onMain, busy, counts, trail }) {
	const { t, does, locale, me } = ctx;
	const actions = actionsFor(user, does, t, me);
	const folds = open !== undefined;
	return (
		<div className={`us-row is-${user.role}`}>
			<button type="button" className="us-row__main" aria-expanded={folds ? open : undefined} aria-label={folds ? t.showTeam(user.name) : undefined} onClick={onMain}>
				{folds ? <span className="us-fold" aria-hidden>{busy ? <LoaderCircle className="animate-spin" /> : <ChevronDown />}</span> : null}
				<Avatar user={user} />
				<span className="us-who">
					<b dir="auto">{user.name || user.email}</b>
					<small>{trail || <bdi>{user.email}</bdi>}</small>
				</span>
			</button>
			<span className="us-counts">
				{counts?.coaches !== undefined ? <span><b>{counts.coaches}</b> {t.coachWord(counts.coaches)}</span> : null}
				{counts?.clients !== undefined ? (
					<span>
						<b>{counts.clients}</b> {t.clientWord(counts.clients)}
						{counts.activeClients < counts.clients ? <small>{t.active(counts.activeClients)}</small> : null}
					</span>
				) : null}
			</span>
			<span className="us-flags"><Flags user={user} ctx={ctx} /></span>
			<span className="us-when" title={fullDate(user.lastLogin, locale)}>{user.lastLogin ? t.loggedIn(ago(user.lastLogin, locale)) : t.neverIn}</span>
			<span className="us-do">
				{user.id !== me ? <button type="button" className="us-icon us-enter" title={t.do.open} aria-label={`${t.do.open}: ${user.name}`} onClick={() => does.enter(user)}><LogIn /></button> : null}
				<ActionsMenu
					options={actions.map(({ Icon, ...action }) => ({ ...action, icon: <Icon className="h-4 w-4" /> }))}
					ariaLabel={`${t.actions}: ${user.name}`}
					buttonClassName="us-icon"
					header={<><span className="am-head__title">{user.name}</span><span className="am-head__sub">{user.email}</span></>}
				/>
			</span>
		</div>
	);
}

function Clients({ clients, ctx }) {
	const [shown, setShown] = useState(PAGE);
	return (
		<ul className="us-list is-clients">
			{clients.slice(0, shown).map(client => (
				<li key={client.id}><Row user={client} ctx={ctx} onMain={() => ctx.does.details(client)} /></li>
			))}
			{clients.length > shown ? (
				<li><button type="button" className="us-text" onClick={() => setShown(shown + PAGE)}>{ctx.t.more(Math.min(PAGE, clients.length - shown))}</button></li>
			) : null}
		</ul>
	);
}

function Coach({ coach, ctx }) {
	const [open, setOpen] = useState(false);
	return (
		<li>
			<Row user={coach} ctx={ctx} open={open} onMain={() => setOpen(!open)} counts={{ clients: coach.clients.length }} />
			{open ? coach.clients.length ? <Clients clients={coach.clients} ctx={ctx} /> : (
				<p className="us-empty">{ctx.t.noClients} <button type="button" className="us-text" onClick={() => ctx.does.add('client', coach)}><Plus />{ctx.t.addClient}</button></p>
			) : null}
		</li>
	);
}

/** Clients who are not under a coach of this admin. */
function Loose({ title, clients, ctx, startOpen }) {
	const [open, setOpen] = useState(startOpen);
	if (!clients.length) return null;
	return (
		<li>
			<button type="button" className="us-loose" aria-expanded={open} onClick={() => setOpen(!open)}>
				<span className="us-fold" aria-hidden><ChevronDown /></span>
				{title} <b>{clients.length}</b>
			</button>
			{open ? <Clients clients={clients} ctx={ctx} /> : null}
		</li>
	);
}

function Team({ admin, team, ctx }) {
	const { t, does } = ctx;
	const groups = useMemo(() => (team.clients ? groupTeam(team, admin.id) : null), [team, admin.id]);
	if (team.failed) return <p className="us-empty">{t.teamFailed} <button type="button" className="us-text" onClick={() => does.loadTeam(admin.id)}><RefreshCw />{t.retry}</button></p>;
	if (!groups) return null;
	const alone = !groups.coaches.length;
	return (
		<div className="us-team">
			{alone && !team.clients.length ? <p className="us-empty">{t.noTeam}</p> : (
				<ul className="us-list">
					{groups.coaches.map(coach => <Coach key={coach.id} coach={coach} ctx={ctx} />)}
					<Loose title={t.direct} clients={groups.direct} ctx={ctx} startOpen={alone} />
					<Loose title={t.loose} clients={groups.loose} ctx={ctx} startOpen={alone} />
				</ul>
			)}
			<div className="us-team__add">
				<button type="button" className="us-text" onClick={() => does.add('coach', admin)}><Plus />{t.addCoach}</button>
				<button type="button" className="us-text" onClick={() => does.add('client', admin)}><Plus />{t.addClient}</button>
				{team.clientTotal > team.clients.length ? <span>{t.cap(team.clients.length, team.clientTotal)}</span> : null}
			</div>
		</div>
	);
}

export function AdminTree({ admins, open, teams, onToggle, ctx }) {
	return (
		<ul className="us-list is-top">
			{admins.map(admin => {
				const isOpen = open.has(admin.id);
				const team = teams[admin.id];
				return (
					<li key={admin.id} id={`admin-${admin.id}`} className={isOpen ? 'is-open' : ''}>
						<Row user={admin} ctx={ctx} open={isOpen} busy={isOpen && !team} onMain={() => onToggle(admin.id)} counts={admin.counts} />
						{isOpen && team ? <Team admin={admin} team={team} ctx={ctx} /> : null}
					</li>
				);
			})}
		</ul>
	);
}

/** Search results and the coaches, clients and "without an admin" tabs: each line says who the person belongs to. */
export function PeopleList({ people, showRole, ctx }) {
	const { t, does, locale } = ctx;
	const comma = locale === 'ar' ? '، ' : ', ';
	return (
		<ul className="us-list is-top">
			{people.map(user => {
				const place = [
					showRole ? t.role[user.role] : null,
					user.coach && user.coach.id !== user.admin?.id ? t.withCoach(user.coach.name) : null,
					user.admin ? t.under(user.admin.name) : user.admin === null && ['coach', 'client'].includes(user.role) ? t.noAdmin : null,
				].filter(Boolean);
				return (
					<li key={user.id}>
						<Row
							user={user}
							ctx={ctx}
							onMain={() => (user.role === 'admin' ? does.reveal(user.id) : does.details(user))}
							counts={user.counts}
							trail={place.length ? place.map((part, i) => <span key={part}>{i ? comma : null}<bdi>{part}</bdi></span>) : null}
						/>
					</li>
				);
			})}
		</ul>
	);
}

'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale } from 'next-intl';
import toast from 'react-hot-toast';
import { ChevronLeft, ChevronRight, LoaderCircle, Plus, RefreshCw, Search, X } from 'lucide-react';
import api from '@/utils/axios';
import { resolvePostLoginPath } from '@/lib/nav-access';
import { notifyImpersonationChanged } from '@/lib/impersonation';
import { getStoredUser, setStoredUser } from '@/app/role-access';
import { COPY } from './copy';
import PersonPanel from './PersonPanel';
import { CreateDialog, DeleteDialog, EditDialog, PagesDialog, PasswordDialog, ShareDialog } from './UserDialogs';
import { AdminTree, PeopleList } from './UserRows';
import { errorText, loadDirectory, loadPeople, loadTeam, sortAdmins } from './users-lib';
import './users.css';

const PER_PAGE = 25;
const ROLE_OF = { coaches: 'coach', clients: 'client' };

export default function SuperAdminUsersPage() {
	const router = useRouter();
	const locale = useLocale();
	const rtl = locale === 'ar';
	const t = rtl ? COPY.ar : COPY.en;

	const [directory, setDirectory] = useState(null); // { totals, admins }
	const [failed, setFailed] = useState(false);
	const [busy, setBusy] = useState(true);
	const [tab, setTab] = useState('admins');
	const [text, setText] = useState('');
	const [search, setSearch] = useState('');
	const [status, setStatus] = useState('');
	const [sort, setSort] = useState('newest');
	const [page, setPage] = useState(1);
	const [people, setPeople] = useState(null); // { items, total }
	const [tick, setTick] = useState(0);
	const [open, setOpen] = useState(() => new Set());
	const [teams, setTeams] = useState({});
	const [person, setPerson] = useState(null);
	const [dialog, setDialog] = useState(null); // { kind, user } or { kind: 'create', start }
	const [me, setMe] = useState(null);
	const [target, setTarget] = useState(null); // the admin to scroll to

	const flat = Boolean(search) || tab !== 'admins';
	const admins = useMemo(() => directory?.admins || [], [directory]);
	const shownAdmins = useMemo(() => sortAdmins(status ? admins.filter(a => a.status === status) : admins, sort), [admins, status, sort]);

	const fetchTeam = useCallback(async adminId => {
		try {
			const team = await loadTeam(adminId);
			setTeams(prev => ({ ...prev, [adminId]: team }));
		} catch {
			setTeams(prev => ({ ...prev, [adminId]: { failed: true } }));
		}
	}, []);

	const fetchDirectory = useCallback(async () => {
		setBusy(true);
		try {
			setDirectory(await loadDirectory());
			setFailed(false);
		} catch {
			setFailed(true);
		} finally {
			setBusy(false);
		}
	}, []);

	useEffect(() => {
		setMe(getStoredUser()?.id || null);
		void fetchDirectory();
	}, [fetchDirectory]);

	useEffect(() => {
		const timer = setTimeout(() => {
			setSearch(text.trim());
			setPage(1);
		}, 300);
		return () => clearTimeout(timer);
	}, [text]);

	useEffect(() => {
		if (!flat) return undefined;
		let gone = false;
		loadPeople({
			page,
			limit: PER_PAGE,
			sort,
			...(search ? { search } : tab === 'other' ? { other: 1 } : { role: ROLE_OF[tab] }),
			...(status ? { status } : {}),
		})
			.then(result => !gone && setPeople(result))
			.catch(() => !gone && setPeople({ failed: true, items: [], total: 0 }));
		return () => {
			gone = true;
		};
	}, [flat, tab, search, status, sort, page, tick]);

	useEffect(() => {
		if (!target || flat) return;
		document.getElementById(`admin-${target}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
		setTarget(null);
	}, [target, flat]);

	/** After any change: the counts, the open teams and the current list, without closing anything. */
	const refresh = () => {
		void fetchDirectory();
		setTick(n => n + 1);
		setTeams(prev => Object.fromEntries(Object.entries(prev).filter(([id]) => open.has(id))));
		open.forEach(id => void fetchTeam(id));
	};

	const choose = change => {
		setPeople(null);
		setPage(1);
		change();
	};
	const showTab = next => choose(() => {
		setText('');
		setSearch('');
		setTab(next);
		if (next !== 'admins' && sort === 'clients') setSort('newest');
	});
	const toggle = id => {
		const next = new Set(open);
		if (!next.delete(id)) {
			next.add(id);
			if (!teams[id]?.clients) void fetchTeam(id);
		}
		setOpen(next);
	};

	async function enter(user) {
		const wait = toast.loading(t.entering);
		try {
			const { data } = await api.post(`/auth/super-admin/impersonate/${user.id}`);
			localStorage.setItem('super_admin_prev_session', JSON.stringify({
				accessToken: localStorage.getItem('accessToken'),
				refreshToken: localStorage.getItem('refreshToken'),
				user: localStorage.getItem('user'),
			}));
			localStorage.setItem('accessToken', data.accessToken);
			localStorage.setItem('refreshToken', data.refreshToken);
			setStoredUser(data.user);
			localStorage.setItem('impersonated_user', JSON.stringify(data.user));
			notifyImpersonationChanged();
			await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
			toast.success(t.entered(data.user.name), { id: wait });
			router.push(`/${locale}${resolvePostLoginPath(data.user)}`);
		} catch (err) {
			toast.error(errorText(err, t.enterFailed), { id: wait });
		}
	}

	async function changeStatus(user, next) {
		try {
			await api.put(`/auth/status/${user.id}`, { status: next });
			toast.success(next === 'active' ? t.activated(user.name) : t.suspended(user.name));
			setPerson(prev => (prev?.id === user.id ? { ...prev, status: next } : prev));
			refresh();
		} catch (err) {
			toast.error(errorText(err, t.statusFailed));
		}
	}

	const ask = kind => user => setDialog({ kind, user });
	const ctx = {
		t,
		locale,
		me,
		does: {
			enter: user => void enter(user),
			details: setPerson,
			add: (role, under) => setDialog({ kind: 'create', start: under.role === 'coach' ? { role, adminId: under.adminId || '', coachId: under.id } : { role, adminId: under.id } }),
			edit: ask('edit'),
			share: ask('share'),
			password: ask('password'),
			pages: ask('pages'),
			remove: ask('remove'),
			setStatus: (user, next) => void changeStatus(user, next),
			loadTeam: id => void fetchTeam(id),
			reveal: id => {
				setPerson(null);
				setStatus('');
				if (flat) showTab('admins');
				if (!open.has(id)) toggle(id);
				setTarget(id);
			},
		},
	};

	const closeDialog = () => setDialog(null);
	const done = message => {
		toast.success(message);
		setPerson(null);
		closeDialog();
		refresh();
	};
	const shared = { user: dialog?.user, onClose: closeDialog, onDone: done, t, locale, rtl };

	const totals = directory?.totals;
	const tabs = ['admins', 'coaches', 'clients', ...(totals?.other ? ['other'] : [])];
	const pages = Math.ceil((people?.total || 0) / PER_PAGE);
	const Back = rtl ? ChevronRight : ChevronLeft;
	const Forward = rtl ? ChevronLeft : ChevronRight;

	return (
		<div className="us" dir={rtl ? 'rtl' : 'ltr'}>
			<header className="us-head">
				<h1>{t.title}</h1>
				<button type="button" className="us-btn is-main" onClick={() => setDialog({ kind: 'create' })}><Plus />{t.add}</button>
			</header>

			<div className="us-sheet">
				<div className="us-tabs" role="tablist" aria-label={t.title}>
					{tabs.map(id => (
						<button key={id} type="button" role="tab" aria-selected={!search && tab === id} onClick={() => showTab(id)}>
							<b>{totals ? totals[id].toLocaleString('en') : '-'}</b>
							<span>{t.tabs[id]}</span>
						</button>
					))}
				</div>

				<div className="us-tools">
					<label className="us-search">
						<Search aria-hidden />
						<input type="search" value={text} onChange={e => setText(e.target.value)} placeholder={t.search} aria-label={t.search} />
						{text ? <button type="button" className="us-icon" aria-label={t.clearSearch} title={t.clearSearch} onClick={() => setText('')}><X /></button> : null}
					</label>
					<select className="us-input" aria-label={t.statusFilter} value={status} onChange={e => choose(() => setStatus(e.target.value))}>
						<option value="">{t.anyStatus}</option>
						{Object.entries(t.status).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
					</select>
					<select className="us-input" aria-label={t.sortBy} value={sort} onChange={e => choose(() => setSort(e.target.value))}>
						{Object.entries(t.sort).filter(([id]) => id !== 'clients' || !flat).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
					</select>
					<button type="button" className="us-icon" title={t.refresh} aria-label={t.refresh} onClick={refresh}><RefreshCw className={busy ? 'animate-spin' : ''} /></button>
				</div>

				{(flat ? people?.failed : failed && !directory) ? (
					<div className="us-blank" role="alert"><p>{t.loadFailed}</p><button type="button" className="us-btn" onClick={refresh}>{t.retry}</button></div>
				) : (flat ? !people : !directory) ? (
					<div className="us-blank" role="status" aria-label={t.loading}><LoaderCircle className="animate-spin" /></div>
				) : flat ? (
					<>
						{search ? <p className="us-found" role="status">{t.results(people.total)}</p> : null}
						{people.items.length ? <PeopleList people={people.items} showRole={Boolean(search) || tab === 'other'} ctx={ctx} /> : <div className="us-blank"><p>{search || status ? t.noMatch : t.noPeople}</p></div>}
						{pages > 1 ? (
							<nav className="us-pages" aria-label={t.title}>
								<button type="button" className="us-icon" disabled={page <= 1} title={t.prev} aria-label={t.prev} onClick={() => setPage(page - 1)}><Back /></button>
								<span>{t.page((page - 1) * PER_PAGE + 1, Math.min(page * PER_PAGE, people.total), people.total)}</span>
								<button type="button" className="us-icon" disabled={page >= pages} title={t.next} aria-label={t.next} onClick={() => setPage(page + 1)}><Forward /></button>
							</nav>
						) : null}
					</>
				) : shownAdmins.length ? (
					<AdminTree admins={shownAdmins} open={open} teams={teams} onToggle={toggle} ctx={ctx} />
				) : (
					<div className="us-blank"><p>{status ? t.noMatch : t.noAdmins}</p></div>
				)}
			</div>

			{person ? <PersonPanel key={person.id} user={person} admins={admins} onClose={() => setPerson(null)} onMoved={() => { toast.success(t.moved); refresh(); }} ctx={ctx} /> : null}
			{dialog?.kind === 'create' ? <CreateDialog start={dialog.start} admins={admins} onClose={closeDialog} onCreated={refresh} t={t} locale={locale} rtl={rtl} /> : null}
			{dialog?.kind === 'edit' ? <EditDialog {...shared} /> : null}
			{dialog?.kind === 'share' ? <ShareDialog {...shared} /> : null}
			{dialog?.kind === 'password' ? <PasswordDialog {...shared} /> : null}
			{dialog?.kind === 'pages' ? <PagesDialog {...shared} /> : null}
			{dialog?.kind === 'remove' ? <DeleteDialog {...shared} /> : null}
		</div>
	);
}

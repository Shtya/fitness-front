import api from '@/utils/axios';

const missing = err => err?.response?.status === 404;
const get = (url, params) => api.get(url, { params }).then(r => r.data);

/** Every admin with their counts, and the platform totals. Falls back to the older endpoint on a server not updated yet. */
export async function loadDirectory() {
	try {
		return await get('/auth/super-admin/directory');
	} catch (err) {
		if (!missing(err)) throw err;
		const old = (role, limit) => get('/auth/super-admin/overview', { role, limit });
		const [admins, coaches, clients] = await Promise.all([old('admin', 500), old('coach', 1), old('client', 1)]);
		return { totals: { admins: admins.total, coaches: coaches.total, clients: clients.total, other: 0 }, admins: admins.items };
	}
}

export async function loadPeople(params) {
	try {
		return await get('/auth/super-admin/people', params);
	} catch (err) {
		if (!missing(err)) throw err;
		return get('/auth/super-admin/overview', params);
	}
}

export async function loadTeam(adminId) {
	const [coaches, clients] = await Promise.all(['coaches', 'clients'].map(kind => get(`/auth/admin/${adminId}/${kind}`, { limit: 500, page: 1 })));
	return {
		coaches: coaches.items.map(coach => ({ ...coach, role: 'coach', adminId })),
		clients: clients.items.map(client => ({ ...client, role: 'client', adminId })),
		clientTotal: clients.total,
	};
}

/** Splits a team: each coach with their clients, then those the admin trains, then those with nobody. */
export function groupTeam({ coaches, clients }, adminId) {
	const byCoach = new Map(coaches.map(coach => [coach.id, []]));
	const direct = [];
	const loose = [];
	for (const client of clients) (byCoach.get(client.coach?.id) || (client.coach?.id === adminId ? direct : loose)).push(client);
	return { coaches: coaches.map(coach => ({ ...coach, clients: byCoach.get(coach.id) })), direct, loose };
}

export function sortAdmins(admins, sort) {
	const by = {
		name: (a, b) => String(a.name).localeCompare(String(b.name)),
		clients: (a, b) => (b.counts?.clients || 0) - (a.counts?.clients || 0),
		login: (a, b) => new Date(b.lastLogin || 0) - new Date(a.lastLogin || 0),
	}[sort];
	return by ? [...admins].sort(by) : admins;
}

const UNITS = [['year', 31536e6], ['month', 2592e6], ['week', 6048e5], ['day', 864e5], ['hour', 36e5], ['minute', 6e4]];

/** "3 days ago", "in 2 weeks". */
export function ago(value, locale, now = Date.now()) {
	const diff = new Date(value).getTime() - now;
	if (!value || Number.isNaN(diff)) return '';
	const [unit, size] = UNITS.find(([, ms]) => Math.abs(diff) >= ms) || UNITS.at(-1);
	return new Intl.RelativeTimeFormat(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en', { numeric: 'auto' }).format(Math.trunc(diff / size), unit);
}

export const fullDate = (value, locale) => (value ? new Date(value).toLocaleDateString(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

/** Whole days until a subscription's last day; negative once it is over. */
export function daysLeft(end, now = new Date()) {
	if (!end) return null;
	const [y, m, d] = String(end).slice(0, 10).split('-').map(Number);
	const days = Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
	return Number.isNaN(days) ? null : days;
}

export function ageOf(birthDate, now = new Date()) {
	if (!birthDate) return null;
	const born = new Date(birthDate);
	const age = now.getFullYear() - born.getFullYear() - (now < new Date(now.getFullYear(), born.getMonth(), born.getDate()) ? 1 : 0);
	return age > 0 && age < 120 ? age : null;
}

export const initials = name => {
	const words = String(name || '?').trim().split(/\s+/);
	return (words[0][0] + (words[1]?.[0] || '')).toUpperCase();
};

/** No look-alikes (0/O, 1/l/I), so it can be read out loud. */
export function strongPassword(length = 14) {
	const sets = ['ABCDEFGHJKLMNPQRSTUVWXYZ', 'abcdefghijkmnopqrstuvwxyz', '23456789', '#@%+=!?'];
	const rand = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
	const out = Array.from({ length }, (_, i) => {
		const set = sets[i] || sets.join('');
		return set[rand(set.length)];
	});
	for (let i = out.length - 1; i > 0; i -= 1) {
		const j = rand(i + 1);
		[out[i], out[j]] = [out[j], out[i]];
	}
	return out.join('');
}

export const goodPassword = value => value.length >= 6 && value.trim() === value;
export const errorText = (err, fallback) => {
	const message = err?.response?.data?.message;
	return (Array.isArray(message) ? message[0] : message) || fallback;
};

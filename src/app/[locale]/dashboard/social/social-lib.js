import api, { baseImg } from '@/utils/axios';

const data = promise => promise.then(r => r.data);
const LONG = 90000;

export const social = {
	overview: () => data(api.get('/social')),
	refresh: () => data(api.post('/social/refresh', {}, { timeout: LONG })),
	posts: before => data(api.get('/social/posts', { params: { before } })),
	inbox: (all, before) => data(api.get('/social/comments', { params: { all: all ? '1' : undefined, before } })),
	thread: id => data(api.get(`/social/posts/${id}/comments`)),
	reactions: id => data(api.get(`/social/posts/${id}/reactions`)),
	seen: id => data(api.put(`/social/posts/${id}/seen`)),
	save: (id, body) => data(id ? api.patch(`/social/posts/${id}`, body, { timeout: LONG }) : api.post('/social/posts', body, { timeout: LONG })),
	remove: id => data(api.delete(`/social/posts/${id}`)),
	upload: (file, onProgress) => {
		const form = new FormData();
		form.append('file', file);
		return data(api.post('/social/files', form, { timeout: 0, onUploadProgress: e => onProgress(e.total ? Math.round((e.loaded / e.total) * 100) : 0) }));
	},
	commentOn: (id, text) => data(api.post(`/social/posts/${id}/comments`, { text }, { timeout: LONG })),
	reply: (id, text) => data(api.post(`/social/comments/${id}/reply`, { text }, { timeout: LONG })),
	like: (id, on) => data(api.put(`/social/comments/${id}/like`, { on })),
	hide: (id, on) => data(api.put(`/social/comments/${id}/hidden`, { on })),
	dismiss: (id, on) => data(api.put(`/social/comments/${id}/dismissed`, { on })),
	writePost: idea => data(api.post('/social/write/post', { idea }, { timeout: LONG })),
	writePosts: (idea, count) => data(api.post('/social/write/posts', { idea, count }, { timeout: 2 * LONG })),
	writeReply: id => data(api.post(`/social/write/reply/${id}`, {}, { timeout: LONG })),
	connect: token => data(api.post('/social/links', { token }, { timeout: LONG })),
	saveProfile: (name, url) => data(api.put('/social/profile', { name, url })),
	removeProfile: () => data(api.delete('/social/profile')),
	take: id => data(api.post(`/social/posts/${id}/take`)),
	notOut: (id, problem, detail) => data(api.put(`/social/posts/${id}/not-out`, { problem, detail: detail || undefined })),
	done: (id, link) => data(api.put(`/social/posts/${id}/done`, { link })),
	logins: () => data(api.get('/social/logins')),
	addLogin: body => data(api.post('/social/logins', body)),
	changeLogin: (id, body) => data(api.patch(`/social/logins/${id}`, body)),
	loginPassword: id => data(api.post(`/social/logins/${id}/password`)),
	removeLogin: id => data(api.delete(`/social/logins/${id}`)),
	disconnect: id => data(api.delete(`/social/links/${id}`)),
	loginUrl: () => data(api.get('/social/login-url', { params: { origin: window.location.origin } })),
};

export const WAITING_EVENT = 'social:waiting';
export const tellMenu = () => window.dispatchEvent(new Event(WAITING_EVENT));

export const fileUrl = file => `${baseImg}/uploads/social/${file}`;
export const pictureOf = post => { const first = post.media?.find(m => m.kind === 'image'); return first ? fileUrl(first.file) : post.imageUrl || null; };

/** What went wrong, in the page's words, with the platform's own words when they add something. */
export function wrong(error, t) {
	const body = error?.response?.data;
	const code = body?.code;
	if (code?.startsWith?.('AI_')) return code === 'AI_NOT_CONFIGURED' ? t.aiOff : t.aiFailed;
	if (error?.response?.status === 413) return t.problems.big;
	if (!error?.response) return t.problems.network;
	const words = t.problems[code] || t.problems.other;
	return code === 'rejected' && body.message && body.message !== code ? `${words} ${body.message}` : words;
}

// ── Days and hours, in the time of the person's own device ──────────────────

const pad = n => String(n).padStart(2, '0');
export const dayKey = d => { const x = new Date(d); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
export const hourKey = d => { const x = new Date(d); return `${pad(x.getHours())}:${pad(x.getMinutes())}`; };
export const fromKeys = (day, hour) => { const d = new Date(`${day}T${hour || '00:00'}`); return Number.isNaN(+d) ? null : d; };
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const startOfDay = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };

/** Seven days starting `week` weeks from today. */
export const weekDays = (week, now = new Date()) => Array.from({ length: 7 }, (_, i) => addDays(startOfDay(now), week * 7 + i));

/** 7 pm on that day, or the next whole hour when 7 pm is gone. */
export function goodTime(day, now = new Date()) {
	const d = startOfDay(day);
	d.setHours(19);
	if (+d > +now + 60000) return d;
	const next = new Date(now);
	next.setHours(next.getHours() + 1, 0, 0, 0);
	return next;
}

export function format(locale, t) {
	const tag = locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB';
	const f = options => new Intl.DateTimeFormat(tag, options);
	const hour = f({ hour: 'numeric', minute: '2-digit', hour12: true });
	const date = f({ day: 'numeric', month: 'long' });
	const weekday = f({ weekday: 'long' });
	const relative = new Intl.RelativeTimeFormat(tag, { numeric: 'auto' });
	const dayName = value => {
		const gap = Math.round((startOfDay(value) - startOfDay(new Date())) / 864e5);
		if (gap === 0) return t.today;
		if (gap === 1) return t.tomorrow;
		return gap > 1 && gap < 7 ? weekday.format(new Date(value)) : date.format(new Date(value));
	};
	return {
		hour: v => hour.format(new Date(v)),
		date: v => date.format(new Date(v)),
		weekday: v => weekday.format(new Date(v)),
		dayName,
		when: v => `${dayName(v)} ${hour.format(new Date(v))}`,
		ago: v => {
			const min = Math.round((new Date(v) - Date.now()) / 60000);
			if (!min) return t.justNow;
			if (Math.abs(min) < 60) return relative.format(min, 'minute');
			if (Math.abs(min) < 60 * 24) return relative.format(Math.round(min / 60), 'hour');
			if (Math.abs(min) < 60 * 24 * 7) return relative.format(Math.round(min / 1440), 'day');
			return date.format(new Date(v));
		},
		number: n => new Intl.NumberFormat(tag).format(n),
	};
}

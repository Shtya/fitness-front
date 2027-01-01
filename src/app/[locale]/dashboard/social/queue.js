import { addDays, social } from './social-lib';

// Pausing keeps every waiting post as a draft that remembers its time, so that neither the server nor the extension
// sends it. Which ones they are is written in this browser.

const KEY = 'social:paused';
const HALF_DAY = 12 * 3600000;
const START_MS = 5000; // the first one of those that are late goes out this long after "go on"
const LATE_MS = 6 * 3600000; // as long as the extension still sends a late one
const AT_ONCE = 4; // requests side by side

/** A post that stopped because of the account, not because of itself. */
export const stuck = p => p.status === 'ready' && ['account', 'login'].includes(p.problem);

export const pausedIds = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const keep = ids => { try { if (ids.length) localStorage.setItem(KEY, JSON.stringify(ids)); else localStorage.removeItem(KEY); } catch { /* private window */ } };

/**
 * New times for posts in the order of their old ones. Nothing changes when no time was missed. Posts of a day or so
 * apart keep their hour and move by whole days; closer ones start now with the same gaps.
 */
export function newTimes(times, now = Date.now()) {
	const late = now - times[0];
	if (late < 0) return times;
	const gaps = times.slice(1).map((t, i) => t - times[i]).filter(Boolean);
	if (gaps.length && Math.min(...gaps) >= HALF_DAY) {
		let days = Math.ceil(late / 86400000);
		while (+addDays(new Date(times[0]), days) <= now) days++;
		return times.map(t => +addDays(new Date(t), days));
	}
	return times.map(t => t + late + START_MS);
}

/** Saves each post again with another state. Answers the ids that could not be changed. */
async function change(posts, when, timeOf) {
	const failed = [];
	const left = [...posts];
	await Promise.all(Array.from({ length: AT_ONCE }, async () => {
		for (let p = left.shift(); p; p = left.shift()) {
			try {
				await social.save(p.id, { channelId: p.channelId, text: p.text, link: p.link, media: p.media.map(m => ({ file: m.file })), when, scheduledAt: new Date(timeOf(p)).toISOString() });
			} catch { failed.push(p.id); }
		}
	}));
	return failed;
}

const byTime = (a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt);

/** Answers how many could not be stopped. */
export async function pause() {
	const { open } = await social.posts();
	// The server calls a post "ready" the minute its time comes, while it may still be waiting for the one before it.
	const list = open.filter(p => p.status === 'scheduled' || (p.status === 'ready' && !p.problem && Date.now() - new Date(p.scheduledAt) < LATE_MS)).sort(byTime);
	keep([...new Set([...pausedIds(), ...list.map(p => p.id)])]); // first: a closed page must not lose which ones they were
	return (await change(list, 'draft', p => p.scheduledAt)).length;
}

/** Answers how many could not be started again; those stay paused. */
export async function goOn() {
	const { open } = await social.posts();
	const ids = pausedIds();
	const list = open.filter(p => p.scheduledAt && ((p.status === 'draft' && ids.includes(p.id)) || stuck(p))).sort(byTime);
	if (!list.length) { keep([]); return 0; }
	const times = newTimes(list.map(p => +new Date(p.scheduledAt)));
	const failed = await change(list, 'schedule', p => times[list.indexOf(p)]);
	keep(ids.filter(id => failed.includes(id)));
	return failed.length;
}

const flat = text => String(text || '').normalize('NFKC').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
export const sameName = (a, b) => Boolean(flat(a)) && flat(a) === flat(b);
/** The number of a Facebook account, kept in the address of the profile it posts to. */
export const accountOf = channel => channel?.url?.match(/^https:\/\/www\.facebook\.com\/profile\.php\?id=(\d+)$/)?.[1] || null;
export const addressOf = id => (id ? `https://www.facebook.com/profile.php?id=${id}` : null);
export const postsFrom = (channel, account) => (accountOf(channel) ? accountOf(channel) === account.id : sameName(account.real || account.name, channel?.name));
/** Older copies of the extension wrote the whole label of the link, "Name's Timeline". */
export const openName = post => String(post?.problemDetail || '').replace(/['’]s timeline$/i, '').trim();

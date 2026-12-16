// The nutrition page's days, units and ticks. No React here, so it is tested on its own (nutrition-day.test.mjs).

export const DEFAULT_TIMEZONE = 'Africa/Cairo';
export const WEEK_ORDER = ['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
const JS_DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

const zone = timeZone => {
	try {
		new Intl.DateTimeFormat('en-CA', { timeZone: timeZone || DEFAULT_TIMEZONE });
		return timeZone || DEFAULT_TIMEZONE;
	} catch {
		return DEFAULT_TIMEZONE;
	}
};

/** Today as the person lives it: "YYYY-MM-DD" in their timezone (Cairo when unset). */
export const todayIn = (timeZone, now = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: zone(timeZone), year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

const utc = ymd => new Date(ymd + 'T00:00:00Z');
const addDays = (ymd, n) => new Date(utc(ymd).getTime() + n * 86400000).toISOString().slice(0, 10);

export const weekdayOf = ymd => JS_DAYS[utc(ymd).getUTCDay()];

/** The seven dates of the Saturday-to-Friday week that holds `today`. */
export function weekOf(today) {
	const back = (utc(today).getUTCDay() + 1) % 7;
	return WEEK_ORDER.map((_, i) => addDays(today, i - back));
}

export function dateOfDay(dayKey, today) {
	const i = WEEK_ORDER.indexOf(String(dayKey || '').toLowerCase());
	return i < 0 ? today : weekOf(today)[i];
}

/** A time inside the marked day's UTC date, for app versions that read the day from it. */
export function eatenAtFor(date, now = new Date()) {
	const iso = now.toISOString();
	return iso.startsWith(date) ? iso : `${date}T12:00:00.000Z`;
}

/** The four units a plan item can have. */
export const unitOf = unit => (['g', 'mg', 'ml', 'count'].includes(unit) ? unit : unit === 'pcs' || unit === 'piece' ? 'count' : 'g');

/** "60 g", "250 ml", "3 pcs" — the label comes from the page's translations. */
export function amountWithUnit(quantity, unit, label) {
	if (quantity == null || quantity === '' || Number.isNaN(Number(quantity))) return null;
	return `${Number(quantity)} ${label(unitOf(unit))}`;
}

const normName = s =>
	String(s || '')
		.trim()
		.toLowerCase()
		.replace(/\s+/g, ' ');

/** One food's tick: by its plan id, so two foods with the same name are ticked apart. */
export const itemTickKey = (dayKey, mealIndex, item) => (item?.id ? `${dayKey}:${mealIndex}:id::${item.id}` : `${dayKey}:${mealIndex}:name::${normName(item?.name)}`);
const nameTickKey = (dayKey, mealIndex, name) => `${dayKey}:${mealIndex}:name::${normName(name)}`;

/** Whether a food is ticked; logs from before ids (or from a plan that changed since) are matched by name. */
export const isTicked = (map, dayKey, mealIndex, item) => {
	const own = map[itemTickKey(dayKey, mealIndex, item)];
	return own != null ? !!own : !!map[nameTickKey(dayKey, mealIndex, item?.name)];
};

/** The item ticks of a day's logs, oldest first so the newest wins. */
export function itemTicksOf(logs, planIds = new Set()) {
	const map = {};
	const sorted = [...(logs || [])].sort((a, b) => +new Date(a.eatenAt || a.createdAt || 0) - +new Date(b.eatenAt || b.createdAt || 0));
	for (const log of sorted) {
		const dayKey = String(log?.day || '').toLowerCase();
		const mi = typeof log?.mealIndex === 'number' ? log.mealIndex : null;
		if (mi == null) continue;
		for (const it of log.items || []) {
			if (!it?.name) continue;
			if (it.itemId && planIds.has(String(it.itemId))) map[itemTickKey(dayKey, mi, { id: it.itemId })] = !!it.taken;
			else map[nameTickKey(dayKey, mi, it.name)] = !!it.taken;
		}
	}
	return map;
}

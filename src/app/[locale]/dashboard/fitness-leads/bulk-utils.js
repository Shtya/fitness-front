/** What a {{variable}} of a template can be filled with; the server knows the same names. */
export const LEAD_FIELDS = ['businessName', 'businessType', 'city', 'country', 'neighborhood', 'phone', 'email', 'website', 'websitePath', 'address'];

const FIRST_CHOICES = ['businessName', 'city', 'businessType', 'country'];

const variables = text => [...new Set([...String(text || '').matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map(m => Number(m[1])))].sort((a, b) => a - b);

const part = (template, type) => (template?.components || []).find(c => String(c.type || '').toUpperCase() === type);

/** Every {{n}} of a template. The ids are the keys the server expects in `variableMap`. */
export function templateVariables(template) {
	const out = [];
	for (const component of ['HEADER', 'BODY']) {
		for (const n of variables(part(template, component)?.text)) {
			out.push({ id: `${component}:${n}`, component, n, field: component === 'HEADER' ? 'businessName' : FIRST_CHOICES[n - 1] || 'businessName' });
		}
	}
	(part(template, 'BUTTONS')?.buttons || []).forEach((button, index) => {
		if (String(button.type || '').toUpperCase() !== 'URL') return;
		for (const n of variables(button.url)) out.push({ id: `BUTTON:${index}:${n}`, component: 'BUTTON', n, button: button.text, field: 'websitePath' });
	});
	return out;
}

/** The text the server will put in for this business; empty means Meta would refuse the message. */
export function fieldValue(lead, field) {
	if (field === 'websitePath') {
		const site = String(lead?.website || '').trim();
		if (!site) return 'demo';
		try {
			const url = new URL(site.startsWith('http') ? site : `https://${site}`);
			return (url.pathname.replace(/^\//, '') || url.hostname).slice(0, 40);
		} catch {
			return site.replace(/^https?:\/\//i, '').slice(0, 40);
		}
	}
	return String(lead?.[field] || '').trim();
}

/** The template as this business receives it. */
export function filledTemplate(template, fields, lead) {
	const fill = component =>
		String(part(template, component)?.text || '').replace(/\{\{\s*(\d+)\s*\}\}/g, (hole, n) => fieldValue(lead, fields[`${component}:${Number(n)}`]) || hole);
	const header = part(template, 'HEADER');
	return {
		format: String(header?.format || '').toUpperCase(),
		header: fill('HEADER'),
		body: fill('BODY'),
		footer: part(template, 'FOOTER')?.text || '',
		buttons: part(template, 'BUTTONS')?.buttons || [],
	};
}

export const digits = value => String(value || '').replace(/\D/g, '');

/**
 * One entry per number, with what will happen to it: `new` gets the message, `before` was messaged
 * already, `missing` has no value for a variable, `invalid` is not a number WhatsApp can use.
 * `checked` is the server's answer by phone, or null while it is not known.
 */
export function bulkPeople(leads, checked, fields) {
	const seen = new Set();
	const people = [];
	for (const lead of leads) {
		const number = digits(lead.phone);
		if (number.length < 8) continue;
		const answer = checked?.get(lead.phone);
		const waId = answer?.waId || number;
		if (seen.has(waId)) continue;
		seen.add(waId);
		const missing = fields.find(field => !fieldValue(lead, field));
		const state = checked && !answer ? 'invalid' : answer?.alreadySent ? 'before' : missing ? 'missing' : 'new';
		people.push({ key: waId, name: lead.businessName || lead.phone, phone: lead.phone, city: lead.city, state, missing, lead });
	}
	return people;
}

/** "12 seconds", "دقيقتان": the language's own plural, with the digits the dashboard uses. */
export const unitText = (n, unit, isAr) => new Intl.NumberFormat(isAr ? 'ar-EG-u-nu-latn' : 'en', { style: 'unit', unit, unitDisplay: 'long' }).format(n);

export function durationText(seconds, isAr) {
	const minutes = Math.max(1, Math.round(seconds / 60));
	const hours = Math.floor(minutes / 60);
	return [hours && unitText(hours, 'hour', isAr), minutes % 60 && unitText(minutes % 60, 'minute', isAr)].filter(Boolean).join(isAr ? ' و' : ' ');
}

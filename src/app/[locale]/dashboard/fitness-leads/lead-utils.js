import { Globe, Mail, Phone } from 'lucide-react';
import { FaFacebookF, FaInstagram, FaLinkedinIn, FaTiktok, FaWhatsapp, FaXTwitter, FaYoutube } from 'react-icons/fa6';
import { buildInstagramUrl, buildMessengerUrl, digitsOnly } from './LeadWhatsAppCompose';
import { getLeadSendCount, sendLevel } from './wa-send-store';

export const hasPhone = lead => digitsOnly(lead?.phone).length >= 8;
export const canContact = lead => hasPhone(lead) || Boolean(buildMessengerUrl(lead)) || Boolean(buildInstagramUrl(lead));
export const isLiveJob = job => job?.status === 'queued' || job?.status === 'running';
export const webUrl = raw => (/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);

/** The ways to reach a business; each one is a filter above the list. */
export const CHANNELS = [
	{ id: 'phone', icon: Phone, has: hasPhone },
	{ id: 'website', icon: Globe, has: lead => Boolean(lead.website) },
	{ id: 'email', icon: Mail, has: lead => Boolean(lead.email) },
	{ id: 'instagram', icon: FaInstagram, has: lead => Boolean(lead.instagramUrl) },
	{ id: 'facebook', icon: FaFacebookF, has: lead => Boolean(lead.facebookUrl) },
];

/** Links shown on a row and in the lead's details. */
export const LINKS = [
	{ id: 'website', field: 'website', icon: Globe },
	{ id: 'email', field: 'email', icon: Mail },
	{ id: 'instagram', field: 'instagramUrl', icon: FaInstagram },
	{ id: 'facebook', field: 'facebookUrl', icon: FaFacebookF },
	{ id: 'whatsapp', field: 'whatsappUrl', icon: FaWhatsapp },
	{ id: 'linkedin', field: 'linkedinUrl', icon: FaLinkedinIn },
	{ id: 'twitter', field: 'twitterUrl', icon: FaXTwitter },
	{ id: 'tiktok', field: 'tiktokUrl', icon: FaTiktok },
	{ id: 'youtube', field: 'youtubeUrl', icon: FaYoutube },
];

export function leadLinks(lead) {
	return LINKS.filter(link => lead[link.field]).map(link => ({
		...link,
		value: lead[link.field],
		href: link.id === 'email' ? `mailto:${lead.email}` : webUrl(lead[link.field]),
	}));
}

const reach = lead => CHANNELS.filter(channel => channel.has(lead)).length;

export const EMPTY_FILTERS = { query: '', channels: [], levels: [], city: '', type: '', sort: 'found' };

export const isFiltered = f => Boolean(f.query.trim() || f.channels.length || f.levels.length || f.city || f.type);

export function filterLeads(leads, filters, sendCounts, locale) {
	const words = filters.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
	const channels = CHANNELS.filter(channel => filters.channels.includes(channel.id));
	const rows = leads.filter(lead => {
		if (filters.city && lead.city !== filters.city) return false;
		if (filters.type && lead.businessType !== filters.type) return false;
		if (!channels.every(channel => channel.has(lead))) return false;
		if (filters.levels.length && !filters.levels.includes(sendLevel(getLeadSendCount(sendCounts, lead)))) return false;
		if (!words.length) return true;
		const text = [lead.businessName, lead.businessType, lead.city, lead.neighborhood, lead.address, lead.phone, digitsOnly(lead.phone), lead.email, lead.website]
			.join(' ')
			.toLowerCase();
		return words.every(word => text.includes(word));
	});
	const byText = field => (a, b) => String(a[field] || '').localeCompare(String(b[field] || ''), locale);
	const sorters = { reach: (a, b) => reach(b) - reach(a), name: byText('businessName'), city: byText('city') };
	return sorters[filters.sort] ? [...rows].sort(sorters[filters.sort]) : rows;
}

export function countBy(leads, field) {
	const counts = new Map();
	for (const lead of leads) if (lead[field]) counts.set(lead[field], (counts.get(lead[field]) || 0) + 1);
	return [...counts].sort((a, b) => b[1] - a[1]);
}

const CSV_COLUMNS = [
	'businessName', 'businessType', 'email', 'phone', 'country', 'city', 'neighborhood', 'address', 'website', 'instagramUrl',
	'facebookUrl', 'linkedinUrl', 'twitterUrl', 'tiktokUrl', 'youtubeUrl', 'whatsappUrl', 'verificationStatus', 'foundVia', 'notes',
];

export function toCsv(leads) {
	const escape = value => {
		const text = String(value ?? '');
		return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
	};
	return [CSV_COLUMNS.join(','), ...leads.map(lead => CSV_COLUMNS.map(col => escape(lead[col])).join(','))].join('\n');
}

export function downloadLeadsCsv(leads, name) {
	const url = URL.createObjectURL(new Blob(['\uFEFF' + toCsv(leads)], { type: 'text/csv;charset=utf-8;' }));
	const a = document.createElement('a');
	a.href = url;
	a.download = name;
	a.click();
	URL.revokeObjectURL(url);
}

export function apiMessage(err, fallback) {
	const message = err?.response?.data?.message;
	return Array.isArray(message) ? message.join(', ') : message || fallback;
}

export function formatWhen(iso, locale) {
	const date = new Date(iso);
	if (!iso || Number.isNaN(date.getTime())) return '';
	const sameYear = date.getFullYear() === new Date().getFullYear();
	return date.toLocaleString(locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en', {
		day: 'numeric',
		month: 'short',
		...(sameYear ? { hour: 'numeric', minute: '2-digit' } : { year: 'numeric' }),
	});
}

/** Who buys So7baFit: coaches first, then the places they work in. Typed in both languages because Google Maps lists them in both. */
export const DEFAULT_KEYWORDS = ['personal trainer', 'مدرب شخصي', 'fitness coach', 'أخصائي تغذية', 'gym', 'جيم'];

/** Wide enough for the default keywords to reach the second city. */
export const DEFAULT_MAX_PLACES = 120;

export const MORE_KEYWORDS = {
	ar: ['كابتن جيم', 'مدربة لياقة', 'جيم سيدات', 'استوديو لياقة', 'كروس فيت', 'أكاديمية رياضية', 'دايت سنتر', 'بيلاتس', 'يوغا', 'نادي رياضي'],
	en: ['online fitness coaching', 'nutritionist', 'fitness studio', 'CrossFit gym', 'ladies gym', 'sports academy', 'pilates studio', 'yoga studio', 'health club', 'martial arts gym'],
};

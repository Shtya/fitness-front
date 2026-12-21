'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '@/utils/axios';
import { L, intlLocale } from './i18n';

/** What happened, why, and what to do. The server already writes the sentence. */
export function readError(error) {
	const body = error?.response?.data;
	if (body?.message) return { code: body.code || '', message: Array.isArray(body.message) ? body.message.join(' ') : body.message, detail: body.detail || '' };
	if (!error?.response) return { code: 'offline', message: L('مش قادرين نوصل للسيرفر. اتأكد من النت وجرّب تاني.', 'We cannot reach the server. Check your connection and try again.'), detail: '' };
	return { code: 'unknown', message: L('حصلت مشكلة على السيرفر. جرّب تاني بعد شوية.', 'Something went wrong on the server. Try again in a moment.'), detail: '' };
}

const get = path => api.get(`/marketing/${path}`).then(r => r.data);

export function useMkt(path, options = {}) {
	return useQuery({ queryKey: ['mkt', path], queryFn: () => get(path), staleTime: 15_000, retry: 1, ...options });
}

/** One write. Refreshes the whole page data after it, and shows the server's own explanation when it fails. */
export function useAct() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: ({ method = 'post', path, body }) => api({ method, url: `/marketing/${path}`, data: body, timeout: 180_000 }).then(r => r.data),
		onSuccess: (data, { success }) => {
			client.invalidateQueries({ queryKey: ['mkt'] });
			if (success) toast.success(success);
		},
		onError: (error, { quiet }) => {
			if (!quiet) {
				const e = readError(error);
				toast.error([e.message, e.detail].filter(Boolean).join(' '), { duration: 8000 });
			}
		},
	});
}

const NAMES = { EGP: 'جنيه', SAR: 'ريال', AED: 'درهم', QAR: 'ريال قطري', MAD: 'درهم مغربي', USD: 'دولار', EUR: 'يورو', GBP: 'إسترليني' };
/** Arabic shows the currency's name; English shows its code, the way prices are written there. */
export const currencyName = code => L(NAMES[code] || code || '', code || '');
const noData = () => L('مفيش بيانات', 'No data');
export function money(minor, currency = 'EGP') {
	if (minor === null || minor === undefined || Number.isNaN(Number(minor))) return noData();
	return `${(Number(minor) / 100).toLocaleString('en-US', { maximumFractionDigits: Math.abs(minor) < 10_000 ? 2 : 0 })} ${currencyName(currency)}`;
}
export const num = n => (n === null || n === undefined ? noData() : Number(n).toLocaleString('en-US'));
export const pct = n => (n === null || n === undefined ? noData() : `${n}%`);

const date = (value, options) => {
	if (!value) return '';
	const d = /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : new Date(value);
	return Number.isNaN(+d) ? '' : new Intl.DateTimeFormat(intlLocale(), options).format(d);
};
export const day = value => date(value, { weekday: 'short', day: 'numeric', month: 'short' });
export const dateTime = value => date(value, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** Typed amounts ("1,200.5", Arabic digits) to whole minor units. Null when empty or not a number. */
export function toMinor(text) {
	const clean = String(text ?? '').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/٫/g, '.').replace(/[,٬\s]/g, '');
	if (!clean || !/^\d+(\.\d+)?$/.test(clean)) return null;
	return Math.round(Number(clean) * 100);
}
export const fromMinor = minor => (minor === null || minor === undefined ? '' : String(minor / 100));

export async function copy(text) {
	try {
		await navigator.clipboard.writeText(text);
		toast.success(L('اتنسخ', 'Copied'));
	} catch {
		toast.error(L('المتصفح منع النسخ. حدد النص وانسخه بإيدك.', 'The browser blocked copying. Select the text and copy it yourself.'));
	}
}
export function download(name, text, type = 'text/plain') {
	const url = URL.createObjectURL(new Blob(['\ufeff', text], { type: `${type};charset=utf-8` }));
	const a = Object.assign(document.createElement('a'), { href: url, download: name });
	a.click();
	setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export const minutes = n => L(n === 1 ? 'دقيقة' : n === 2 ? 'دقيقتين' : `${n} دقايق`, n === 1 ? '1 minute' : `${n} minutes`);

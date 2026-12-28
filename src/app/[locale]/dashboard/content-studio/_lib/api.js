'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import api from '@/utils/axios';

const BASE = '/content-studio/';

/** The server writes the sentence; this only covers the cases where it could not answer. */
export async function readError(error) {
	let body = error?.response?.data;
	if (body instanceof Blob) body = await body.text().then(JSON.parse).catch(() => null);
	const message = Array.isArray(body?.message) ? body.message[0] : body?.message;
	if (error?.response?.status === 413) return { code: 'too_big', message: 'الملف أكبر من المسموح. صغّره وارفعه تاني.' };
	if (message && /[\u0600-\u06FF]/.test(message)) return { code: body.code, message, details: body.details };
	if (!error?.response) return { code: 'offline', message: 'مش قادرين نوصل للسيرفر. اتأكد من النت وجرّب تاني.' };
	if (error.response.status === 403) return { code: 'forbidden', message: 'الصفحة دي للأدمن الرئيسي بس.' };
	return { code: 'unknown', message: 'حصلت مشكلة على السيرفر. جرّب تاني بعد شوية.' };
}

export const useCs = (path, options = {}) => useQuery({ queryKey: ['cs', path], queryFn: () => api.get(BASE + path).then(r => r.data), staleTime: 10_000, retry: 1, enabled: Boolean(path), ...options });

/** One write: refreshes the studio after it and shows the server's own explanation when it is refused. */
export function useAct() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: ({ method = 'post', path, body }) => api({ method, url: BASE + path, data: body, timeout: 300_000 }).then(r => r.data),
		onSuccess: (_d, { ok }) => { client.invalidateQueries({ queryKey: ['cs'] }); if (ok) toast.success(ok); },
		onError: async (error, { quiet }) => { if (!quiet) toast.error((await readError(error)).message, { duration: 7000 }); },
	});
}
export function formOf(file, fields = {}) {
	const f = new FormData();
	for (const [k, v] of Object.entries(fields)) if (v !== undefined && v !== null) f.append(k, v);
	f.append('file', file);
	return f;
}

export const fetchBlob = (path, options) => api.get(BASE + path, { responseType: 'blob', timeout: 300_000, ...options }).then(r => r.data);

/** Private files need the sign-in token, so they come through the API client and are shown from memory. */
export function useBlob(path, version = '') {
	const [state, set] = useState({ url: null, error: null, busy: Boolean(path) });
	useEffect(() => {
		if (!path) { set({ url: null, error: null, busy: false }); return undefined; }
		let url = null, off = false;
		const stop = new AbortController();
		set(s => ({ url: s.url && s.path === path ? s.url : null, error: null, busy: true, path }));
		fetchBlob(path, { signal: stop.signal })
			.then(b => { if (!off) { url = URL.createObjectURL(b); set({ url, error: null, busy: false, path }); } })
			.catch(async e => { if (!off) { const { message } = await readError(e); set({ url: null, error: message, busy: false, path }); } });
		return () => { off = true; stop.abort(); if (url) setTimeout(() => URL.revokeObjectURL(url), 1000); };
	}, [path, version]);
	return state;
}

export async function saveFile(path, name) {
	try {
		const url = URL.createObjectURL(await fetchBlob(path));
		Object.assign(document.createElement('a'), { href: url, download: name }).click();
		setTimeout(() => URL.revokeObjectURL(url), 60_000);
	} catch (e) { toast.error((await readError(e)).message); }
}
export async function copy(text, done = 'اتنسخ') {
	try { await navigator.clipboard.writeText(text); toast.success(done); } catch { toast.error('المتصفح منع النسخ. حدد النص وانسخه بإيدك.'); }
}

export const post = (path, body) => api.post(BASE + path, body, { timeout: 300_000 }).then(r => r.data);
export const similar = title => api.get(`${BASE}ideas/similar`, { params: { title } }).then(r => r.data);

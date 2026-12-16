// lib/axios.js
import axios from 'axios';
import { authPath, dropSessionTokens, refreshSession } from '@/lib/auth-session';

/** Trim so trailing spaces in .env cannot produce Invalid URL (local-only footgun). */
const API_ORIGIN = String(process.env.NEXT_PUBLIC_BASE_URL || '')
	.trim()
	.replace(/\/$/, '');

/**
 * Production owns Baileys sessions. Local API often has WHATSAPP_SESSIONS_ENABLED=false
 * (shared prod DB via tunnel). Socket already uses this origin; live REST must match
 * or Sync now / story media hit a machine with no linked phone.
 */
const WHATSAPP_LIVE_ORIGIN = String(
	process.env.NEXT_PUBLIC_WHATSAPP_SOCKET_URL || process.env.NEXT_PUBLIC_BASE_URL || '',
)
	.trim()
	.replace(/\/$/, '');

export const baseImg = API_ORIGIN;
export const whatsappLiveOrigin = WHATSAPP_LIVE_ORIGIN || API_ORIGIN;

function detectLangFromURL() {
	if (typeof window === 'undefined') return 'en';
	const path = window.location.pathname; // e.g. "/ar/dashboard/nutrition"
	const firstSegment = path.split('/')[1]; // "ar"
	// Adjust if your supported locales list differs
	return ['ar', 'en'].includes(firstSegment) ? firstSegment : 'en';
}

function attachAuthInterceptors(client) {
	client.interceptors.request.use(
		config => {
			const accessToken = localStorage.getItem('accessToken');
			if (accessToken) {
				config.headers.Authorization = `Bearer ${accessToken}`;
			}
			const lang = detectLangFromURL();
			config.params = {
				...(config.params || {}),
				lang: config.params?.lang || lang,
			};
			return config;
		},
		error => Promise.reject(error),
	);

	client.interceptors.response.use(
		response => response,
		async error => {
			const config = error.config;
			if (error.response?.status !== 401 || !config) return Promise.reject(error);
			const url = String(config.url || '').toLowerCase();
			const authCall = ['/auth/login', '/auth/register', '/auth/refresh'].some(p => url.includes(p));
			// An expired access token is renewed with the refresh token and the request retried,
			// instead of signing the user out (that used to happen every JWT_EXPIRE).
			if (!authCall && !config._authRetried) {
				config._authRetried = true;
				const fresh = await refreshSession();
				if (fresh) {
					config.headers = { ...(config.headers || {}), Authorization: `Bearer ${fresh}` };
					return client(config);
				}
			}
			// Background badge/polls can opt out so a single 401 does not hard-logout the session.
			if (!config.skipAuthRedirect && !authCall) {
				dropSessionTokens();
				fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
				const next = authPath();
				// The next person to sign in here may be someone else: drop the WhatsApp
				// message cache first (bounded wait so a stuck IndexedDB never blocks sign-in).
				void Promise.race([
					import('@/lib/session-cleanup').then(m => m.clearClientSession()),
					new Promise(resolve => setTimeout(resolve, 1500)),
				])
					.catch(() => {})
					.finally(() => {
						window.location.href = next;
					});
			}
			return Promise.reject(error);
		},
	);
	return client;
}

const api = attachAuthInterceptors(
	axios.create({
		baseURL: `${API_ORIGIN}/api/v1`,
		timeout: 120000,
	}),
);

/** Session-bound WhatsApp calls (stories sync/media, live provider). */
export const whatsappLiveApi = attachAuthInterceptors(
	axios.create({
		baseURL: `${whatsappLiveOrigin}/api/v1`,
		timeout: 120000,
	}),
);

export default api;

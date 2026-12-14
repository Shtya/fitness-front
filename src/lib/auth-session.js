'use client';

/**
 * Keeps a signed-in browser signed in.
 *
 * Two things can end a session that is still valid:
 * - the access token expires (JWT_EXPIRE) while the refresh token (JWT_REFRESH_EXPIRE) is fine;
 * - the `user` cookie the middleware reads expires, while localStorage still holds good tokens.
 * Both used to send people to /auth. This module renews the token and the cookie instead.
 */

const API_ORIGIN = String(process.env.NEXT_PUBLIC_BASE_URL || '')
	.trim()
	.replace(/\/$/, '');

const COOKIE_AT_KEY = 'session-cookie-at';
/** Re-issue the middleware cookie at most this often while the app is used. */
const COOKIE_RENEW_MS = 12 * 60 * 60 * 1000;

let refreshing = null;

/**
 * Sets the httpOnly `user` cookie the middleware needs. Returns false when it was not set,
 * so callers never send the user to the dashboard without it (the middleware would bounce
 * them straight back to /auth).
 */
export async function syncSessionCookie(accessToken) {
	if (!accessToken) return false;
	for (let attempt = 0; attempt < 2; attempt += 1) {
		try {
			const res = await fetch('/api/auth/login', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ accessToken }),
			});
			if (res.ok) {
				try {
					localStorage.setItem(COOKIE_AT_KEY, String(Date.now()));
				} catch {
					/* storage disabled */
				}
				return true;
			}
			// 401: the token itself is bad, retrying will not help.
			if (res.status === 401 || res.status === 400) return false;
		} catch {
			/* network hiccup: try once more */
		}
	}
	return false;
}

/** Renews the cookie when it is older than COOKIE_RENEW_MS (cheap no-op otherwise). */
export function renewSessionCookieIfOld() {
	try {
		const token = localStorage.getItem('accessToken');
		const at = Number(localStorage.getItem(COOKIE_AT_KEY) || 0);
		if (!token || Date.now() - at < COOKIE_RENEW_MS) return Promise.resolve(false);
		return syncSessionCookie(token);
	} catch {
		return Promise.resolve(false);
	}
}

/**
 * Trades the stored refresh token for new tokens. Concurrent callers share one request, so
 * ten 401s at once make one refresh. Resolves to the new access token, or null.
 */
export function refreshSession() {
	if (refreshing) return refreshing;
	refreshing = (async () => {
		let refreshToken = null;
		try {
			refreshToken = localStorage.getItem('refreshToken');
		} catch {
			return null;
		}
		if (!refreshToken || !API_ORIGIN) return null;
		const sentFor = localStorage.getItem('accessToken');
		try {
			const res = await fetch(`${API_ORIGIN}/api/v1/auth/refresh`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ refreshToken }),
			});
			if (!res.ok) return null;
			const data = await res.json().catch(() => null);
			if (!data?.accessToken) return null;
			// Another tab or "View as" swapped the account meanwhile: never overwrite it.
			if (localStorage.getItem('accessToken') !== sentFor) return localStorage.getItem('accessToken');
			localStorage.setItem('accessToken', data.accessToken);
			if (data.refreshToken) localStorage.setItem('refreshToken', data.refreshToken);
			await syncSessionCookie(data.accessToken);
			return data.accessToken;
		} catch {
			return null;
		}
	})().finally(() => {
		refreshing = null;
	});
	return refreshing;
}

/** Drops the tokens so a later /auth visit does not sign the same session back in. */
export function dropSessionTokens() {
	['accessToken', 'refreshToken', 'user', COOKIE_AT_KEY].forEach(key => {
		try {
			localStorage.removeItem(key);
		} catch {
			/* storage disabled */
		}
	});
}

export function authPath() {
	if (typeof window === 'undefined') return '/auth';
	const first = window.location.pathname.split('/')[1];
	const locale = ['ar', 'en'].includes(first) ? first : 'ar';
	const back = `${window.location.pathname}${window.location.search}`.replace(/^\/(ar|en)(?=\/|$)/, '') || '/';
	const next = back !== '/' && !back.startsWith('/auth') ? `?next=${encodeURIComponent(back)}` : '';
	return `/${locale}/auth${next}`;
}

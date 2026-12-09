'use client';

import { useEffect } from 'react';
import api from '@/utils/axios';
import { setStoredUser } from '@/app/role-access';
import { renewSessionCookieIfOld, syncSessionCookie } from '@/lib/auth-session';

const PAGE_FIELDS = ['allowedPages', 'loginLandingPage', 'pageAccess'];
const MIN_INTERVAL_MS = 60_000;

function samePageFields(a, b) {
	return PAGE_FIELDS.every((key) => JSON.stringify(a?.[key] ?? null) === JSON.stringify(b?.[key] ?? null));
}

/**
 * Keeps the stored user + middleware cookie in sync with page access set by the
 * super admin, so sidebar/lock changes apply without a new login.
 */
export function usePageAccessSync(userId) {
	useEffect(() => {
		if (!userId) return undefined;
		let lastRun = 0;
		let inFlight = false;

		const sync = async () => {
			const accessToken = localStorage.getItem('accessToken');
			if (!accessToken || inFlight || Date.now() - lastRun < MIN_INTERVAL_MS) return;
			inFlight = true;
			lastRun = Date.now();
			try {
				const { data } = await api.get('/auth/me', { skipAuthRedirect: true });
				// The middleware cookie expires on its own; keep it alive while the app is used.
				await renewSessionCookieIfOld();
				const stored = JSON.parse(localStorage.getItem('user') || 'null');
				if (!stored || stored.id !== data?.id || samePageFields(stored, data)) return;

				const next = { ...stored };
				for (const key of PAGE_FIELDS) next[key] = data[key] ?? null;
				setStoredUser(next);

				// The token may have been renewed by the /auth/me call above.
				await syncSessionCookie(localStorage.getItem('accessToken') || accessToken);
			} catch (error) {
				console.warn('Page access sync failed; retrying on next focus', error?.message);
			} finally {
				inFlight = false;
			}
		};

		const onVisible = () => {
			if (document.visibilityState === 'visible') sync();
		};

		sync();
		window.addEventListener('focus', onVisible);
		document.addEventListener('visibilitychange', onVisible);
		return () => {
			window.removeEventListener('focus', onVisible);
			document.removeEventListener('visibilitychange', onVisible);
		};
	}, [userId]);
}

'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from '@/i18n/navigation';
import {
	consumeRestoreTicket,
	isColdStartEntryPath,
	isRestorablePath,
	normalizeAppPath,
	readLastRoute,
} from '@/lib/last-route';

/**
 * Once per browser session: if the user lands on a cold-start entry
 * (`/`, `/dashboard`) and we have a saved route, send them there.
 * A link to a section (`/ar#video`) is where the visitor asked to go, so it is left alone.
 * `/open` has its own preload page and is skipped here.
 */
export default function LastRouteRestorer() {
	const pathname = usePathname();
	const router = useRouter();
	const ran = useRef(false);

	useEffect(() => {
		if (ran.current) return;
		ran.current = true;

		const current = normalizeAppPath(pathname);
		if (current === '/open' || current.startsWith('/auth')) return;
		if (!isColdStartEntryPath(current)) return;

		// Used up even when the link wins, so switching language there does not restore either.
		if (!consumeRestoreTicket()) return;
		if (window.location.hash.length > 1) return;

		const saved = readLastRoute();
		if (!saved || !isRestorablePath(saved.path)) return;
		if (saved.path === current) return;

		// next-intl router expects locale-less path (+ optional search)
		router.replace(`${saved.path}${saved.search || ''}`);
	}, [pathname, router]);

	return null;
}

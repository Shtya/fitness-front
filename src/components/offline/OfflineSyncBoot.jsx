'use client';

import { useEffect } from 'react';
import { startOutbox } from '@/lib/offline/outbox';
import { registerServiceWorker } from '@/lib/offline/register-sw';
import { registerOfflineSenders } from '@/lib/offline/senders';

/**
 * Mounted once in the root layout: registers the service worker (offline app shell) and,
 * whatever page is open when the network comes back, sends the saved workouts and
 * nutrition changes.
 */
export default function OfflineSyncBoot() {
	useEffect(() => {
		// The page came alive: the blank-screen guard in the root layout stands down.
		window.__so7baReady = true;
		try {
			const url = new URL(window.location.href);
			if (url.searchParams.has('__fresh')) {
				url.searchParams.delete('__fresh');
				window.history.replaceState(window.history.state, '', url.toString());
			}
		} catch {
			/* keep the address as it is */
		}
		registerServiceWorker();
		registerOfflineSenders();
		startOutbox();
	}, []);
	return null;
}

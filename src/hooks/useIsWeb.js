import { useSyncExternalStore } from 'react';

const WEB_QUERY = '(min-width: 768px)';

const watch = cb => {
	const mq = window.matchMedia(WEB_QUERY);
	mq.addEventListener('change', cb);
	return () => mq.removeEventListener('change', cb);
};

/**
 * Phones keep the app-like screen; anything wider gets the web layout.
 * `null` on the server and the first paint, when the width is not known yet.
 */
export const useIsWeb = () => useSyncExternalStore(watch, () => window.matchMedia(WEB_QUERY).matches, () => null);

import { useCallback, useEffect, useState } from 'react';

const KEY = 'my-map-tracking';
const remember = on => {
	try {
		if (on) localStorage.setItem(KEY, '1');
		else localStorage.removeItem(KEY);
	} catch {}
};

/**
 * The live position, kept in this browser only. Status: off, finding, on, denied, nofix or manual.
 * It also keeps the screen awake, because a locked phone stops sending the page its position.
 */
export default function useTracking() {
	const [on, setOn] = useState(false);
	const [status, setStatus] = useState('off');
	const [me, setMe] = useState(null);
	const [exact, setExact] = useState(true);
	const [attempt, setAttempt] = useState(0);

	useEffect(() => {
		// Picks up where it was, only when the browser already allows it: a page must not ask by itself.
		if (localStorage.getItem(KEY) !== '1') return;
		navigator.permissions?.query({ name: 'geolocation' }).then(p => p.state === 'granted' && setOn(true)).catch(() => {});
	}, []);

	useEffect(() => {
		if (!on) return undefined;
		if (!navigator.geolocation) {
			setStatus('nofix');
			setOn(false);
			return undefined;
		}
		setStatus(prev => (prev === 'manual' || !exact ? prev : 'finding'));
		const watch = navigator.geolocation.watchPosition(
			({ coords }) => {
				setMe({ lat: coords.latitude, lng: coords.longitude, accuracy: Math.round(coords.accuracy) });
				setStatus('on');
			},
			error => {
				if (error.code === error.PERMISSION_DENIED) {
					setStatus('denied');
					setMe(null);
					setOn(false);
					remember(false);
				} else if (exact) setExact(false); // no GPS chip, or indoors: ask again for the network position
				else setStatus(prev => (prev === 'manual' ? prev : 'nofix'));
			},
			exact ? { enableHighAccuracy: true, maximumAge: 5000, timeout: 12000 } : { enableHighAccuracy: false, maximumAge: 60000, timeout: 30000 },
		);
		let lock = null;
		let gone = false;
		const stayAwake = async () => {
			if (document.visibilityState !== 'visible') return;
			try {
				const got = await navigator.wakeLock?.request('screen');
				if (gone) void got?.release();
				else lock = got;
			} catch {}
		};
		void stayAwake();
		document.addEventListener('visibilitychange', stayAwake);
		return () => {
			gone = true;
			navigator.geolocation.clearWatch(watch);
			document.removeEventListener('visibilitychange', stayAwake);
			void lock?.release().catch(() => {});
		};
	}, [on, exact, attempt]);

	const start = useCallback(() => {
		remember(true);
		setExact(true);
		setAttempt(n => n + 1); // asking again after a failure is a new try
		setOn(true);
	}, []);
	const stop = useCallback(() => {
		remember(false);
		setOn(false);
		setStatus('off');
		setMe(null);
	}, []);
	/** He points at himself on the map; a real position replaces it as soon as one arrives. */
	const place = useCallback(point => {
		setMe({ ...point, accuracy: 0 });
		setStatus('manual');
	}, []);
	return { on, status, me, start, stop, place };
}

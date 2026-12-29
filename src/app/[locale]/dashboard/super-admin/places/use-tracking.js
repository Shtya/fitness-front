import { useCallback, useEffect, useRef, useState } from 'react';

const KEY = 'my-map-tracking';
/** Only "he turned it off" is kept: otherwise the map looks for him each time it opens. */
const remember = on => {
	try {
		localStorage.setItem(KEY, on ? '1' : 'off');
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
	const doubted = useRef(false); // a refusal was already checked once

	useEffect(() => {
		// Opening the map is asking where he is, so the phone shows its question then.
		try {
			if (localStorage.getItem(KEY) === 'off') return;
		} catch {}
		setOn(true);
	}, []);

	/* Back from the phone's settings, where he may have just allowed it. */
	useEffect(() => {
		if (status !== 'denied' && status !== 'nofix') return undefined;
		const again = () => {
			if (document.visibilityState !== 'visible') return;
			doubted.current = false;
			setExact(true);
			setAttempt(n => n + 1);
			setOn(true);
		};
		document.addEventListener('visibilitychange', again);
		return () => document.removeEventListener('visibilitychange', again);
	}, [status]);

	useEffect(() => {
		if (!on) return undefined;
		if (!navigator.geolocation) {
			setStatus('nofix');
			setOn(false);
			return undefined;
		}
		setStatus(prev => (prev === 'manual' || !exact ? prev : 'finding'));
		let gone = false;
		const found = ({ coords }) => {
			setMe({ lat: coords.latitude, lng: coords.longitude, accuracy: Math.round(coords.accuracy) });
			setStatus('on');
		};
		const refused = () => {
			if (gone) return;
			setStatus('denied');
			setMe(null);
			setOn(false);
		};
		const watch = navigator.geolocation.watchPosition(
			found,
			error => {
				if (error.code === error.PERMISSION_DENIED) {
					// An installed iPhone app is sometimes refused here and answered when asked just once.
					if (doubted.current) return refused();
					doubted.current = true;
					navigator.geolocation.getCurrentPosition(
						position => {
							if (gone) return;
							found(position);
							setAttempt(n => n + 1);
						},
						refused,
						{ enableHighAccuracy: true, timeout: 12000 },
					);
				} else if (exact) setExact(false); // no GPS chip, or indoors: ask again for the network position
				else setStatus(prev => (prev === 'manual' ? prev : 'nofix'));
			},
			exact ? { enableHighAccuracy: true, maximumAge: 5000, timeout: 12000 } : { enableHighAccuracy: false, maximumAge: 60000, timeout: 30000 },
		);
		let lock = null;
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
		doubted.current = false;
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

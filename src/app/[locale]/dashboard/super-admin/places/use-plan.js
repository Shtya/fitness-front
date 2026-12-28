import { useEffect, useRef, useState } from 'react';
import { roadThrough, straightThrough } from './places-lib';

/** Distances of the whole trip, stop to stop, and back to the first one when asked. Null under two stops. */
export default function usePlan(stops, back) {
	const [plan, setPlan] = useState(null);
	const known = useRef(new Map());
	const points = stops.map(({ lat, lng }) => ({ lat, lng }));
	if (back && points.length > 1) points.push(points[0]);
	const key = points.length > 1 ? points.map(p => `${p.lat},${p.lng}`).join(';') : '';

	useEffect(() => {
		const have = known.current.get(key);
		if (!key || have) {
			setPlan(have || null);
			return undefined;
		}
		let gone = false;
		setPlan(null);
		// Several quick reorders ask for the road once.
		const wait = setTimeout(async () => {
			let next;
			try {
				next = { ...(await roadThrough(points)), key };
				known.current.set(key, next);
			} catch {
				next = { ...straightThrough(points), key };
			}
			if (!gone) setPlan(next);
		}, 350);
		return () => {
			gone = true;
			clearTimeout(wait);
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps -- `key` is the points
	}, [key]);
	return plan;
}

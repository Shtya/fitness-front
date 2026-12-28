import { useEffect, useMemo, useRef, useState } from 'react';
import { metersBetween, roadLengths } from './places-lib';
import useStored from './use-stored';

const NONE = [];
const at = p => `${p.lat},${p.lng}`;
const keyOf = (a, b) => `${at(a)}|${at(b)}`;

/** The lines he draws between places, kept on this device. Each has its road length once it is known. */
export default function useLines(places) {
	const [stored, setStored] = useStored('my-map-lines', NONE);
	const [lengths, setLengths] = useState({});
	const asked = useRef(new Set());

	const lines = useMemo(() => {
		const byId = new Map(places.map(p => [p.id, p]));
		return (Array.isArray(stored) ? stored : NONE)
			.map(([from, to]) => ({ id: `${from}:${to}`, a: byId.get(from), b: byId.get(to) }))
			.filter(line => line.a && line.b)
			.map(line => ({ ...line, size: lengths[keyOf(line.a, line.b)] }));
	}, [stored, places, lengths]);

	useEffect(() => {
		const starts = new Map();
		for (const { a, b, size } of lines) {
			if (size || asked.current.has(keyOf(a, b))) continue;
			asked.current.add(keyOf(a, b));
			starts.set(at(a), { from: a, to: [...(starts.get(at(a))?.to || []), b] });
		}
		for (const { from, to } of starts.values()) {
			roadLengths(from, to)
				.catch(() => [])
				.then(sizes => setLengths(prev => ({ ...prev, ...Object.fromEntries(to.map((b, i) => [keyOf(from, b), sizes[i] || { meters: metersBetween(from, b), straight: true }])) })));
		}
	}, [lines]);

	/** Joins one place to others; a pair already joined, either way round, stays as it is. */
	const join = (from, others) => {
		const next = Array.isArray(stored) ? [...stored] : [];
		for (const to of others) if (to !== from && !next.some(([x, y]) => (x === from && y === to) || (x === to && y === from))) next.push([from, to]);
		setStored(next);
	};
	return { lines, join, drop: id => setStored(stored.filter(([x, y]) => `${x}:${y}` !== id)), clear: () => setStored(NONE) };
}

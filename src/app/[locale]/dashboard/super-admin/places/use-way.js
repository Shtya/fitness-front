import { useCallback, useEffect, useRef, useState } from 'react';
import { metersBetween } from './places-lib';
import useStored from './use-stored';
import { askWay, CALL, headingAt, nextTurn, pointAt, progressOn } from './way';

/** Says it aloud in the page's language; silent where the device has no such voice. */
function say(text, locale) {
	const speech = window.speechSynthesis;
	if (!speech) return;
	speech.cancel();
	const words = new SpeechSynthesisUtterance(text);
	words.lang = locale === 'ar' ? 'ar-EG' : 'en-US';
	const voices = speech.getVoices().filter(v => v.lang.toLowerCase().startsWith(locale));
	words.voice = voices.find(v => v.lang === words.lang) || voices[0] || null;
	speech.speak(words);
}

/**
 * Directions from one place to another. `from` null means wherever he is now.
 * Once started it follows him: the next turn, what is left, and a new road when he leaves this one.
 */
export default function useWay({ me, locale, t }) {
	const [way, setWay] = useState(null); // { from, to, mode: car | foot | metro }
	const [route, setRoute] = useState(null);
	const [problem, setProblem] = useState(false);
	const [going, setGoing] = useState(false);
	const [arrived, setArrived] = useState(false);
	const [spot, setSpot] = useState(null);
	const [again, setAgain] = useState(0);
	const [mute, setMute] = useStored('my-map-mute', false);
	const meRef = useRef(null);
	meRef.current = me;
	const track = useRef({ at: 0, off: 0, asked: 0, said: new Set() });
	const muted = useRef(false);
	muted.current = mute;
	const tell = useCallback(text => !muted.current && say(text, locale), [locale]);

	const from = way?.from || null;
	const waiting = Boolean(way && !from && !me);
	const mode = way?.mode;
	useEffect(() => {
		if (!way || waiting || mode === 'metro') return undefined;
		let gone = false;
		setProblem(false);
		askWay(from || meRef.current, way.to, mode)
			.then(next => {
				if (gone) return;
				track.current = { at: 0, off: 0, asked: Date.now(), said: new Set() };
				setSpot(null);
				setRoute(next);
			})
			.catch(() => !gone && setProblem(true));
		return () => {
			gone = true;
		};
	}, [way, from, mode, waiting, again]);

	useEffect(() => {
		if (!going || !route || !me || me.accuracy > 120) return;
		const now = track.current;
		const { at, off } = progressOn(route, me, now.at);
		const lost = off > Math.max(mode === 'car' ? 45 : 30, me.accuracy * 1.4);
		now.off = lost ? now.off + 1 : 0;
		if (now.off >= 2 && Date.now() - now.asked > 6000) {
			now.asked = Date.now();
			tell(t.newRoad);
			setAgain(n => n + 1);
			return;
		}
		if (lost) return;
		now.at = at;
		if (route.meters - at < 25 || metersBetween(me, way.to) < 25) {
			tell(t.arrivedSay);
			setGoing(false);
			setArrived(true);
			return;
		}
		const next = nextTurn(route, at);
		const call = CALL[mode];
		const words = t.turn(next.step);
		if (next.meters <= call.near && !now.said.has(`${next.index}n`)) {
			now.said.add(`${next.index}n`).add(`${next.index}f`);
			tell(words);
		} else if (next.meters <= call.far && !now.said.has(`${next.index}f`)) {
			now.said.add(`${next.index}f`);
			tell(t.inMeters(next.meters, words));
		}
		setSpot({ ...next, at, left: route.meters - at, minutes: Math.max(1, Math.round((route.minutes * (route.meters - at)) / route.meters)), here: off < 30 ? pointAt(route, at) : me, heading: headingAt(route, at) });
		// eslint-disable-next-line react-hooks/exhaustive-deps -- once per position
	}, [me, route, going]);

	const reset = () => {
		setGoing(false);
		setArrived(false);
		setSpot(null);
		setProblem(false);
	};
	const open = next => {
		reset();
		setRoute(null);
		setWay(prev => ({ mode: 'car', ...prev, ...next }));
	};
	const close = () => {
		reset();
		setRoute(null);
		setWay(null);
		window.speechSynthesis?.cancel();
	};
	const go = () => {
		// Speaking inside the tap is what lets an iPhone speak later on.
		tell(t.startSay);
		setArrived(false);
		if (way.from || (route && meRef.current && progressOn(route, meRef.current).off > 60)) {
			setRoute(null);
			setWay(prev => ({ ...prev, from: null }));
		}
		setGoing(true);
	};
	const stop = () => {
		setGoing(false);
		setSpot(null);
		window.speechSynthesis?.cancel();
	};
	const hush = () => {
		if (!mute) window.speechSynthesis?.cancel();
		setMute(!mute);
	};
	return { way, route, problem, waiting, going, arrived, spot, mute, open, close, go, stop, hush, retry: () => setAgain(n => n + 1) };
}

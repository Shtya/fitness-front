"use client";

import { useEffect, useRef, useState } from "react";

export const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * [ref, state]: "" on the server (everything shown), "is-wait" once mounted off-screen,
 * then "is-in" the first time a third of the element is visible. CSS does the rest, so
 * the page still reads without JavaScript.
 */
export function useSeen(amount = 0.35) {
	const ref = useRef(null);
	const [state, setState] = useState("");
	useEffect(() => {
		if (reducedMotion()) return undefined;
		setState("is-wait");
		const observer = new IntersectionObserver(
			([entry]) => {
				if (!entry.isIntersecting) return;
				setState("is-in");
				observer.disconnect();
			},
			{ threshold: amount },
		);
		observer.observe(ref.current);
		return () => observer.disconnect();
	}, [amount]);
	return [ref, state];
}

/** A number that rolls to its new value instead of jumping. */
export function useRoll(target, ms = 450) {
	const [value, setValue] = useState(target);
	const current = useRef(target);
	useEffect(() => {
		const from = current.current;
		if (from === target) return undefined;
		if (reducedMotion()) {
			current.current = target;
			setValue(target);
			return undefined;
		}
		const start = performance.now();
		let frame = requestAnimationFrame(function step(now) {
			const p = Math.min(1, (now - start) / ms);
			current.current = from + (target - from) * (1 - (1 - p) ** 3);
			setValue(current.current);
			if (p < 1) frame = requestAnimationFrame(step);
			else current.current = target;
		});
		return () => cancelAnimationFrame(frame);
	}, [target, ms]);
	return Math.round(value);
}

/** Leans an element toward the pointer, a few degrees. Mouse only. */
export function useTilt(degrees = 9) {
	const ref = useRef(null);
	useEffect(() => {
		const el = ref.current;
		if (!el || reducedMotion() || !window.matchMedia("(hover: hover)").matches) return undefined;
		const area = el.closest("section") || el;
		const move = e => {
			const box = area.getBoundingClientRect();
			el.style.setProperty("--ry", `${((e.clientX - box.left) / box.width - 0.5) * 2 * degrees}deg`);
			el.style.setProperty("--rx", `${((e.clientY - box.top) / box.height - 0.5) * -1.2 * degrees}deg`);
		};
		const leave = () => {
			el.style.removeProperty("--ry");
			el.style.removeProperty("--rx");
		};
		area.addEventListener("pointermove", move);
		area.addEventListener("pointerleave", leave);
		return () => {
			area.removeEventListener("pointermove", move);
			area.removeEventListener("pointerleave", leave);
		};
	}, [degrees]);
	return ref;
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';
import './header-tuck.css';

const KEY = 'header:tucked';
const HOLD_MS = 420;

/** The click that ends a hold must open nothing: not the button held, nor whatever is there once the bar has gone. */
function dropNextClick() {
	const drop = event => {
		event.preventDefault();
		event.stopPropagation();
	};
	const lifted = () => setTimeout(() => window.removeEventListener('click', drop, true), 400);
	window.addEventListener('click', drop, true);
	window.addEventListener('pointerup', lifted, { capture: true, once: true });
	window.addEventListener('pointercancel', lifted, { capture: true, once: true });
}

/**
 * Lets a page that needs the whole screen put the header away: hold it (or push it up) and it slides
 * out over the top edge, leaving a small tab that brings it back.
 */
export default function HeaderTuck({ children }) {
	const t = useTranslations('header');
	const [tucked, setTucked] = useState(false);
	const [held, setHeld] = useState(false);
	const press = useRef(null);

	useEffect(() => {
		try {
			setTucked(localStorage.getItem(KEY) === '1');
		} catch {}
		return () => clearTimeout(press.current?.timer);
	}, []);
	/* The page under it moves its own top controls below the tab. */
	useEffect(() => {
		document.documentElement.toggleAttribute('data-header-tucked', tucked);
		return () => document.documentElement.removeAttribute('data-header-tucked');
	}, [tucked]);

	const put = next => {
		setTucked(next);
		try {
			localStorage.setItem(KEY, next ? '1' : '0');
		} catch {}
	};
	const letGo = () => {
		clearTimeout(press.current?.timer);
		press.current = null;
		setHeld(false);
	};
	const away = () => {
		letGo();
		dropNextClick();
		navigator.vibrate?.(12);
		put(true);
	};
	const down = event => {
		if (tucked || !event.isPrimary || event.button || !event.currentTarget.contains(event.target)) return;
		press.current = { x: event.clientX, y: event.clientY, timer: setTimeout(away, HOLD_MS) };
		setHeld(true);
	};
	const move = event => {
		if (!press.current) return;
		const x = event.clientX - press.current.x;
		const y = event.clientY - press.current.y;
		if (y < -18 && Math.abs(y) > Math.abs(x)) away();
		else if (Math.hypot(x, y) > 12) {
			clearTimeout(press.current.timer);
			setHeld(false);
		}
	};

	return (
		<div className={`head-tuck${tucked ? ' is-tucked' : ''}${held ? ' is-held' : ''}`}>
			<div className="head-tuck__room">
				<div className="head-tuck__bar" inert={tucked} onPointerDown={down} onPointerMove={move} onPointerUp={letGo} onPointerCancel={letGo} onPointerLeave={letGo} onContextMenu={event => event.preventDefault()}>
					{children}
				</div>
			</div>
			<button type="button" className="head-tuck__tab" inert={!tucked} aria-label={t('actions.showHeader')} title={t('actions.showHeader')} onClick={() => put(false)}><ChevronDown aria-hidden /></button>
		</div>
	);
}

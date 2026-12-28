import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, X } from 'lucide-react';

const FOCUSABLE = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]';
const layers = [];

/** A surface over the page: keeps the keyboard inside, closes on Escape or a click outside, gives focus back. */
export function Layer({ children, onClose, label, className, rtl }) {
	const ref = useRef(null);
	const closeRef = useRef(onClose);
	closeRef.current = onClose;

	useEffect(() => {
		const box = ref.current;
		const before = document.activeElement;
		layers.push(box);
		if (!box.contains(document.activeElement)) (box.querySelector('[data-focus]') || box).focus({ preventScroll: true });
		const onKey = event => {
			if (layers.at(-1) !== box) return;
			if (event.key === 'Escape') {
				event.stopPropagation();
				closeRef.current();
			}
			if (event.key !== 'Tab') return;
			const items = [...box.querySelectorAll(FOCUSABLE)].filter(el => el.offsetParent);
			const edge = event.shiftKey ? items[0] : items.at(-1);
			if (document.activeElement === edge || document.activeElement === box) {
				event.preventDefault();
				(event.shiftKey ? items.at(-1) : items[0])?.focus();
			}
		};
		document.addEventListener('keydown', onKey, true);
		return () => {
			document.removeEventListener('keydown', onKey, true);
			layers.splice(layers.indexOf(box), 1);
			if (before?.isConnected) before.focus({ preventScroll: true });
		};
	}, []);

	return createPortal(
		<div className="us-veil" dir={rtl ? 'rtl' : 'ltr'} onMouseDown={event => event.target === event.currentTarget && onClose()}>
			<section ref={ref} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} className={className}>{children}</section>
		</div>,
		document.body,
	);
}

export function Dialog({ title, sub, onClose, children, foot, onSubmit, t, rtl }) {
	const Body = onSubmit ? 'form' : 'div';
	return (
		<Layer onClose={onClose} label={title} className="us-dialog" rtl={rtl}>
			<Body
				className="us-dialog__in"
				onSubmit={onSubmit ? event => {
					event.preventDefault();
					onSubmit();
				} : undefined}
			>
				<header>
					<div><h2 dir="auto">{title}</h2>{sub ? <p><bdi>{sub}</bdi></p> : null}</div>
					<button type="button" className="us-icon" aria-label={t.close} title={t.close} onClick={onClose}><X /></button>
				</header>
				<div className="us-dialog__body">{children}</div>
				{foot ? <footer>{foot}</footer> : null}
			</Body>
		</Layer>
	);
}

/** Says "copied" in place, where the eye already is. */
export function CopyButton({ value, t, label }) {
	const [done, setDone] = useState(false);
	const Icon = done ? Check : Copy;
	const copy = async () => {
		try {
			await navigator.clipboard.writeText(value);
			setDone(true);
			setTimeout(() => setDone(false), 1600);
		} catch {
			setDone(false);
		}
	};
	return label ? (
		<button type="button" className="us-btn is-wide" onClick={copy}><Icon />{done ? t.copied : label}</button>
	) : (
		<button type="button" className="us-icon" title={done ? t.copied : t.copy} aria-label={done ? t.copied : t.copy} onClick={copy}><Icon /></button>
	);
}

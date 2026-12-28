import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CHAT_ACTIONS } from './chat-actions';

const EDGE = 8;

/** Opens at the pointer and stays inside the workspace (its positioned parent). */
export default function ChatMenu({ chat, x, y, isActive, does, onClose, t }) {
	const ref = useRef(null);
	const [pos, setPos] = useState(null);
	const actions = CHAT_ACTIONS.filter(action => !action.show || action.show(chat, { isActive }));

	useLayoutEffect(() => {
		const el = ref.current;
		const area = el.offsetParent.getBoundingClientRect();
		const fit = (at, size, max) => Math.max(EDGE, Math.min(at, max - size - EDGE));
		// In Arabic the menu grows towards the left of the pointer.
		const left = x - area.left - (t.dir === 'rtl' ? el.offsetWidth : 0);
		setPos({ left: fit(left, el.offsetWidth, area.width), top: fit(y - area.top, el.offsetHeight, area.height) });
	}, [x, y, chat.id, t.dir]);

	// Only once it is placed: a hidden element cannot take focus.
	const placed = Boolean(pos);
	useEffect(() => {
		if (placed) ref.current.querySelector('button')?.focus({ preventScroll: true });
	}, [placed]);

	useEffect(() => {
		const before = document.activeElement;
		const outside = e => {
			if (!ref.current?.contains(e.target)) onClose();
		};
		document.addEventListener('pointerdown', outside, true);
		window.addEventListener('blur', onClose);
		window.addEventListener('resize', onClose);
		return () => {
			document.removeEventListener('pointerdown', outside, true);
			window.removeEventListener('blur', onClose);
			window.removeEventListener('resize', onClose);
			if (document.activeElement === document.body) before?.focus?.({ preventScroll: true });
		};
	}, [onClose]);

	function onKeyDown(e) {
		const items = [...ref.current.querySelectorAll('button')];
		const at = items.indexOf(document.activeElement);
		const next = { ArrowDown: at + 1, ArrowUp: at - 1 + items.length, Home: 0, End: items.length - 1 }[e.key];
		if (e.key === 'Escape' || e.key === 'Tab') {
			e.preventDefault();
			e.stopPropagation();
			onClose();
		} else if (next !== undefined) {
			e.preventDefault();
			items[next % items.length]?.focus();
		}
	}

	return (
		<div
			ref={ref}
			className="mw-menu mw-chat-menu"
			role="menu"
			aria-label={t.chatOptions}
			style={pos || { left: 0, top: 0, visibility: 'hidden' }}
			onKeyDown={onKeyDown}
			onContextMenu={e => e.preventDefault()}
		>
			{actions.map((action, i) => {
				const Icon = action.icon(chat);
				return (
					<button
						key={action.id}
						type="button"
						role="menuitem"
						className={`${i && actions[i - 1].group !== action.group ? 'has-line' : ''} ${action.danger ? 'is-danger' : ''}`}
						onClick={() => {
							onClose();
							void action.run(chat, does);
						}}
					>
						<Icon />
						<span>{action.label(chat, t)}</span>
					</button>
				);
			})}
		</div>
	);
}

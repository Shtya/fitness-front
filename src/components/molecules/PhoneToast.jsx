'use client';

import toast, { ToastBar, resolveValue } from 'react-hot-toast';
import './phone-toast.css';

const PHONE = '(max-width: 768px)';

function StatusIcon({ type }) {
	if (type === 'loading') return <span className="ph-toast__spinner" aria-hidden="true" />;
	if (type !== 'success' && type !== 'error') return null;
	return (
		<span className={`ph-toast__badge is-${type}`} aria-hidden="true">
			<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
				<path pathLength="1" d={type === 'success' ? 'M4.4 8.4 7 10.9 11.7 5.6' : 'M8 4.4v4.4M8 11.4v.1'} />
			</svg>
		</span>
	);
}

/**
 * A status notice ("Sent", "Could not save"). On phones: a small pill that springs in from the
 * top, draws its icon and leaves upwards; a tap dismisses it. Wider screens keep the usual bar.
 */
export default function PhoneToast({ item }) {
	if (!window.matchMedia(PHONE).matches) return <ToastBar toast={item} position={item.position || 'top-center'} />;
	return (
		<div
			className="ph-toast"
			data-leaving={item.visible ? undefined : ''}
			onClick={event => {
				if (!event.target.closest('button, a')) toast.dismiss(item.id);
			}}
		>
			{item.icon ? <span className="ph-toast__emoji">{item.icon}</span> : <StatusIcon key={item.type} type={item.type} />}
			<div className="ph-toast__text" dir="auto" {...item.ariaProps}>
				{resolveValue(item.message, item)}
			</div>
		</div>
	);
}

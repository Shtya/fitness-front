'use client';

import { useState } from 'react';
import { CornerUpLeft } from 'lucide-react';

const MARK = '▸ ';
const MAX_BUTTONS = 10;

/**
 * Business "template" messages arrive with buttons (Confirm order / Cancel order …). The server
 * keeps them as "▸ label" lines at the end of the text. Splits those lines off so they can be
 * drawn as buttons; text without them comes back unchanged.
 */
export function splitMessageButtons(text) {
	const value = String(text || '');
	if (!value.includes(MARK)) return { body: value, buttons: [] };
	const lines = value.split('\n');
	let start = lines.length;
	while (start > 0 && lines[start - 1].startsWith(MARK)) start -= 1;
	const buttons = lines.slice(start).map(line => line.slice(MARK.length).trim());
	if (!buttons.length || buttons.length > MAX_BUTTONS || buttons.some(label => !label)) {
		return { body: value, buttons: [] };
	}
	return { body: lines.slice(0, start).join('\n').replace(/\s+$/, ''), buttons };
}

/** The buttons under the message, like WhatsApp: full width, one per row, tap to reply. */
export default function MessageButtons({ buttons, onPick, ar }) {
	const [sent, setSent] = useState(null);
	if (!buttons?.length) return null;
	return (
		<div className="wa-msg-btns" role="group" aria-label={ar ? 'ردود سريعة' : 'Quick replies'}>
			{buttons.map(label => (
				<button
					key={label}
					type="button"
					className={`wa-msg-btn${sent === label ? ' is-sent' : ''}`}
					title={ar ? `ابعت "${label}" كرد` : `Reply "${label}"`}
					// A double tap must not answer twice.
					disabled={sent === label}
					onClick={event => {
						event.stopPropagation();
						setSent(label);
						window.setTimeout(() => setSent(current => (current === label ? null : current)), 3000);
						onPick?.(label);
					}}
				>
					<CornerUpLeft size={14} strokeWidth={2.3} aria-hidden="true" />
					<span dir="auto">{label}</span>
				</button>
			))}
		</div>
	);
}

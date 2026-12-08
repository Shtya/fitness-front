'use client';

import { useId } from 'react';
import { fmtTime, leftText } from './habits-model';

/** The Habits chat's avatar: a check inside a looping arrow on the brand green. */
export function HabitsAvatar({ size = 44 }) {
	const gid = useId().replace(/:/g, '');
	return (
		<svg width={size} height={size} viewBox="0 0 44 44" aria-hidden="true" className="wa-habits-avatar">
			<defs>
				<linearGradient id={`hbg${gid}`} x1="0" y1="0" x2="1" y2="1">
					<stop offset="0" stopColor="#25d366" />
					<stop offset="1" stopColor="#0f8f5b" />
				</linearGradient>
			</defs>
			<circle cx="22" cy="22" r="22" fill={`url(#hbg${gid})`} />
			<path d="M31.5 17.2A10.5 10.5 0 1 0 32.4 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
			<path d="M32.6 12.6v5.2h-5.2" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
			<path d="m17.4 22.4 3.2 3.2 6.2-6.6" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
		</svg>
	);
}

const nameOf = h => `${h?.icon ? `${h.icon} ` : ''}${h?.title || ''}`.trim();

/** One line for a feed item (chat-list preview). */
export function feedLine(item, ar, habits = []) {
	if (!item) return '';
	if (item.kind === 'digest') {
		const n = item.ids?.length || 0;
		return ar ? `☀️ عندك ${n} ${n === 1 ? 'عادة' : 'عادات'} النهارده` : `☀️ You have ${n} habit${n === 1 ? '' : 's'} today`;
	}
	const h = habits.find(x => x.id === item.habitId);
	const name = nameOf(h) || nameOf(item);
	if (item.kind === 'before') return ar ? `⏳ فاضل ${leftText(item.left || 0, true)} على ${name}` : `⏳ ${name} in ${leftText(item.left || 0, false)}`;
	return ar ? `⏰ حان وقت ${name} · ${fmtTime(item.time, ar)}` : `⏰ Time for ${name} · ${fmtTime(item.time, ar)}`;
}

'use client';
import './habits-chat.css';

import { memo, useEffect, useMemo, useState } from 'react';
import { Pin } from 'lucide-react';
import { GRADIENT, conversationTimestamp } from '../workspace/WaConversationRow';
import { TodayLine, minuteOfDay, todayPlan } from './HabitsTodayLine';
import { useHabits } from './use-habits';
import { useHabitsInbox } from './use-habits-inbox';
import { HabitsAvatar, feedLine } from './habits-chat-text';

/**
 * The Habits chat, pinned at the top of the chat list: looks like any other chat row, with the
 * latest reminder as its preview and the unread reminders as its badge.
 */
function HabitsChatRow({ locale = 'en', active = false, onOpen }) {
	const ar = String(locale).toLowerCase().startsWith('ar');
	const inbox = useHabitsInbox();
	const store = useHabits('routines');
	const { today } = store;
	const last = inbox.feed.at(-1);
	const unread = inbox.unread;

	// The clock, to the minute: what is next and how long is left move with it.
	const [nowMin, setNowMin] = useState(minuteOfDay);
	useEffect(() => {
		const id = window.setInterval(() => setNowMin(minuteOfDay()), 30_000);
		return () => window.clearInterval(id);
	}, []);

	const hasAny = store.habits.some(h => !h.deletedAt && !h.archived);
	const plan = useMemo(() => todayPlan(store.habits, today, nowMin), [store.habits, today, nowMin]);
	// A new reminder (unread) leads; otherwise today's plan.
	const showFeed = Boolean(last && (unread || !hasAny));

	const title = ar ? 'العادات' : 'Habits';
	return (
		<div
			role="button"
			tabIndex={0}
			onClick={onOpen}
			onKeyDown={event => {
				if (event.key === 'Enter' || event.key === ' ') {
					event.preventDefault();
					onOpen?.();
				}
			}}
			className={`wa-conversation-row wa-habits-row relative flex w-full cursor-pointer items-start gap-3 text-start transition-colors ${unread ? 'is-unread' : ''} ${active ? 'is-active' : ''}`}
			aria-current={active ? 'true' : undefined}
			data-selected={active ? 'true' : undefined}
			aria-label={unread ? `${title}, ${unread} ${ar ? 'تنبيه جديد' : 'new reminders'}` : title}
		>
			<div className="wa-conversation-avatar relative grid h-11 w-11 shrink-0 place-items-center">
				<HabitsAvatar size={44} />
			</div>
			<div className="min-w-0 flex-1">
				<div className="flex items-center justify-between gap-2">
					<p className="title-chat truncate">{title}</p>
					<div className="flex shrink-0 items-center gap-1">
						<span className="wa-habits-row__pin" title={ar ? 'مثبّت' : 'Pinned'} aria-label={ar ? 'مثبّت' : 'Pinned'}>
							<Pin size={14} strokeWidth={2.2} fill="currentColor" />
						</span>
						{last ? (
							<span className={`time-chat text-[10px] ${unread ? 'is-unread' : ''}`}>
								{conversationTimestamp(new Date(last.at).toISOString(), locale)}
							</span>
						) : null}
					</div>
				</div>
				<div className="mt-0.5 flex items-center justify-between gap-2">
					{showFeed || !hasAny || !plan.items.length ? (
						<p className="desc-chat flex min-w-0 items-center gap-1 truncate text-sm text-[#667781]">
							<span className="truncate" dir="auto">
								{showFeed ? feedLine(last, ar, store.habits) : !hasAny ? (ar ? 'أدويتك وحاجاتك المتكررة — هفكّرك بيها في ميعادها' : 'Medicines and repeating things — reminded on time') : ar ? 'مفيش عادات النهارده' : 'Nothing planned today'}
							</span>
						</p>
					) : (
						<TodayLine ar={ar} plan={plan} />
					)}
					{unread ? (
						<span
							className="wa-row-unread grid h-5 min-w-5 shrink-0 place-items-center rounded-full px-1.5 text-[10px] font-bold text-white"
							style={{ background: GRADIENT }}
						>
							{unread > 99 ? '99+' : unread}
						</span>
					) : null}
				</div>
			</div>
		</div>
	);
}

export default memo(HabitsChatRow);

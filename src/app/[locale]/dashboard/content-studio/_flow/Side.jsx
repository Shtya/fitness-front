'use client';

import { CalendarDays, Clapperboard, KeyRound, Plus } from 'lucide-react';
import { useCs } from '../_lib/api';
import { Btn, ErrorBox } from '../_components/ui';
import { cn } from '@/lib/utils';
import { listState } from './agents';

const GROUPS = [['you', 'مستنياك'], ['fail', 'وقفت'], ['work', 'شغالة'], ['plan', 'في دور النشر'], ['', 'أفكار محفوظة'], ['done', 'اتنشرت']];

export default function Side({ at, go, open }) {
	const list = useCs('ideas', { refetchInterval: 15_000 });
	const rows = (list.data || []).map(i => ({ ...i, state: listState(i) }));
	const plan = rows.filter(r => r.state[0] === 'plan').length;
	const nav = (tab, Icon, text, n) => <button type="button" aria-current={at.tab === tab ? 'page' : undefined} onClick={() => go(tab)} className="cs-nav"><Icon className="size-[18px]" aria-hidden /><span className="flex-1">{text}</span>{n > 0 && <b className="tabular-nums">{n}</b>}</button>;
	return (
		<aside className="cs-side" aria-label="المحتوى">
			<header className="px-5 pb-3 pt-4"><h1 className="flex items-center gap-2.5 text-[19px] font-extrabold"><Clapperboard className="size-[22px] text-[var(--ui-accent)]" aria-hidden />استوديو المحتوى</h1></header>
			<nav className="space-y-1 border-b border-[var(--cs-line)] px-3.5 pb-3.5">
				<Btn kind="main" icon={Plus} className="mb-2 w-full" onClick={() => go('new')}>محتوى جديد</Btn>
				{nav('queue', CalendarDays, 'دور النشر', plan)}
				{nav('settings', KeyRound, 'المفاتيح والإعدادات')}
			</nav>
			<div className="cs-list">
				{list.isError && !list.data && <ErrorBox error={list.error} retry={() => list.refetch()} />}
				{!list.data && !list.isError && <div role="status" aria-label="بيحمّل" className="space-y-2">{[1, 2, 3, 4].map(n => <div key={n} className="h-12 animate-pulse rounded-xl bg-[var(--cs-tint)] motion-reduce:animate-none" />)}</div>}
				{GROUPS.map(([key, title]) => {
					const group = rows.filter(r => r.state[0] === key);
					return group.length > 0 && (
						<section key={key} aria-label={title}>
							<h2 className="px-2.5 pb-1 pt-3 text-xs font-bold text-[var(--cs-soft)]">{title} <span className="font-semibold tabular-nums">{group.length}</span></h2>
							{group.map(i => (
								<button key={i.id} type="button" className="cs-row" aria-current={at.idea === i.id} onClick={() => open(i.id)}>
									<i className={cn('cs-dot', key && `is-${key}`)} aria-hidden />
									<span className="min-w-0 flex-1"><b className="block truncate text-sm font-semibold">{i.title}</b>{['you', 'fail'].includes(key) && <span className="block truncate text-xs text-[var(--cs-soft)]">{i.state[1]}</span>}</span>
								</button>
							))}
						</section>
					);
				})}
			</div>
		</aside>
	);
}

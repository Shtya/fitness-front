'use client';

import { useState } from 'react';
import { ArrowUp, Clapperboard, Lightbulb, Loader2, Settings } from 'lucide-react';
import { useAct, useCs } from '../_lib/api';
import { ErrorBox, IconBtn } from '../_components/ui';
import { cn } from '@/lib/utils';
import { listState } from './agents';

const GROUPS = [['you', 'مستنياك'], ['fail', 'وقفت'], ['work', 'شغالة'], ['', 'أفكار محفوظة'], ['done', 'خلصت']];

/** Today's idea: one box. A long idea keeps its first line as the title. */
function NewIdea({ open }) {
	const [text, setText] = useState('');
	const [ideas, setIdeas] = useState(null);
	const act = useAct();
	const suggest = useAct();
	const start = async () => {
		const raw = text.trim();
		if (!raw || act.isPending) return;
		const first = raw.split('\n')[0].trim();
		const title = first.length <= 200 ? first : `${first.slice(0, 150).replace(/\s+\S*$/, '')}...`;
		try {
			const { idea } = await act.mutateAsync({ path: 'ideas', body: { title, description: raw === title ? null : raw.slice(0, 2000) } });
			setText(''); setIdeas(null);
			open(idea.id);
			// The idea is saved either way; it can be started again from its own page.
			await act.mutateAsync({ path: `ideas/${idea.id}/run` });
		} catch { /* already explained */ }
	};
	return (
		<div className="px-4 pb-3">
			<form className="cs-idea" onSubmit={e => { e.preventDefault(); start(); }}>
				<textarea dir="auto" aria-label="فكرة النهارده" value={text} maxLength={2000} placeholder="فكرة النهارده إيه؟" onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); start(); } }} />
				<div className="flex items-center justify-between p-2">
					<button type="button" disabled={suggest.isPending} onClick={() => suggest.mutate({ path: 'ideas/suggest' }, { onSuccess: r => setIdeas(r.ideas.filter(i => !i.similar).slice(0, 5)) })} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-[13px] font-semibold text-[var(--ui-ink-2)] hover:bg-[var(--ui-hover)]">{suggest.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Lightbulb className="size-4" aria-hidden />}اقترح عليّا</button>
					<button type="submit" disabled={!text.trim() || act.isPending} className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--ui-accent)] px-3.5 text-[13px] font-bold text-[var(--cs-on)] hover:bg-[var(--ui-accent-strong)] disabled:cursor-not-allowed disabled:opacity-45">{act.isPending ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <ArrowUp className="size-4" aria-hidden />}ابدأ</button>
				</div>
			</form>
			{ideas && <ul className="mt-2 space-y-1">{ideas.map(i => <li key={i.title}><button type="button" onClick={() => { setText(i.title); setIdeas(null); }} className="w-full rounded-lg bg-[var(--ui-surface-2)] px-3 py-2 text-start text-[13px] leading-6 hover:bg-[var(--ui-hover)]">{i.title}</button></li>)}{!ideas.length && <li className="px-1 text-[13px] text-[var(--cs-soft)]">مفيش اقتراح جديد دلوقتي.</li>}</ul>}
		</div>
	);
}

export default function Side({ at, go, open }) {
	const list = useCs('ideas', { refetchInterval: 15_000 });
	const rows = (list.data || []).map(i => ({ ...i, state: listState(i) }));
	return (
		<aside className="cs-side" aria-label="الأفكار">
			<header className="flex items-center justify-between py-4 pe-3 ps-5">
				<h1 className="flex items-center gap-2.5 text-[19px] font-extrabold"><Clapperboard className="size-[22px] text-[var(--ui-accent)]" aria-hidden />استوديو المحتوى</h1>
				<IconBtn label="الإعدادات" icon={Settings} onClick={() => go('settings')} className={cn(at.tab && 'bg-[var(--ui-hover)] text-[var(--cs-ink)]')} />
			</header>
			<NewIdea open={open} />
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
									<span className="min-w-0 flex-1"><b className="block truncate text-sm font-semibold">{i.title}</b>{key && <span className="block truncate text-xs text-[var(--cs-soft)]">{i.state[1]}</span>}</span>
								</button>
							))}
						</section>
					);
				})}
			</div>
		</aside>
	);
}

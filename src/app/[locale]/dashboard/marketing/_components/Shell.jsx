'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowLeft, CheckCircle2, Circle, CircleDot, GraduationCap, Hand, OctagonX, Plus } from 'lucide-react';
import { cn } from '@/lib/utils';
import { GLOSSARY } from '../_data/glossary';
import { LESSONS, TAB_HELP } from '../_data/lessons';
import { dateTime, minutes, money, readError, useAct } from '../_lib/api';
import { Btn, Field, Input, Modal, Note, Pick, Tag, Term } from './ui';

export const TABS = [
	['home', 'الرئيسية'], ['project', 'المشروع والبحث'], ['plan', 'الخطة'], ['content', 'المحتوى'], ['campaigns', 'الحملات'],
	['results', 'النتائج'], ['leads', 'العملاء'], ['connect', 'الربط والإعدادات'], ['learn', 'اتعلم'],
];
const STATUS = {
	todo: ['لسه', Circle, 'text-muted-foreground'],
	active: ['شغال', CircleDot, 'text-[var(--color-primary-600)]'],
	approval: ['محتاج موافقتك', Hand, 'text-amber-700 dark:text-amber-300'],
	done: ['خلص', CheckCircle2, 'text-emerald-700 dark:text-emerald-400'],
	problem: ['فيه مشكلة', AlertTriangle, 'text-red-700 dark:text-red-400'],
};

export function Header({ o, go }) {
	const act = useAct();
	const [stopping, setStopping] = useState(null);
	const [creating, setCreating] = useState(false);
	const [name, setName] = useState('');
	const { spend, project, settings } = o;
	const cap = spend.dailyCapMinor;
	const share = cap && spend.known ? Math.min(100, Math.round((spend.todayMinor / cap) * 100)) : 0;
	const stop = () => act.mutate({ path: 'campaigns/stop-all' }, { onSuccess: setStopping });

	return (
		<header className="space-y-4">
			<div className="flex flex-wrap items-center gap-x-4 gap-y-3">
				<div className="flex min-w-0 flex-1 basis-64 items-center gap-2">
					<Pick
						aria-label="المشروع المفتوح"
						className="max-w-72 truncate font-semibold"
						value={project.id}
						disabled={act.isPending}
						onChange={e => (e.target.value === 'new' ? setCreating(true) : act.mutate({ path: `projects/${e.target.value}/open` }))}
						options={[...o.projects.map(p => [p.id, p.name]), ['new', '+ مشروع جديد']]}
					/>
					{project.isDemo ? <Tag tone="warn">تجريبي</Tag> : <Tag tone="ok">حقيقي</Tag>}
				</div>
				<div className="min-w-52 flex-1 sm:flex-none">
					<div className="flex items-baseline justify-between gap-3 text-sm">
						<span className="text-muted-foreground">صرف النهارده</span>
						<span className="font-semibold tabular-nums">
							{spend.known ? money(spend.todayMinor, settings.currency) : 'مش متوصل'}
							{cap ? <span className="font-normal text-muted-foreground"> من {money(cap, settings.currency)}</span> : null}
						</span>
					</div>
					{cap ? (
						<div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label="الصرف من السقف اليومي" aria-valuenow={share} aria-valuemin={0} aria-valuemax={100}>
							<div className={cn('h-full rounded-full', share >= 100 ? 'bg-red-600' : share >= 80 ? 'bg-amber-500' : 'bg-[var(--color-primary-600)]')} style={{ width: `${share}%` }} />
						</div>
					) : (
						<button type="button" onClick={() => go('connect')} className="mt-1 text-xs underline underline-offset-4">حدد سقف الصرف</button>
					)}
				</div>
				{o.running.length > 0 && <Btn kind="danger" icon={OctagonX} busy={act.isPending && act.variables?.path === 'campaigns/stop-all'} onClick={stop}>وقّف كل حاجة ({o.running.length})</Btn>}
			</div>

			<Modal open={Boolean(stopping)} onClose={() => setStopping(null)} title={stopping?.failed?.length ? 'في حملات ما وقفتش' : 'وقفنا الحملات'}>
				<div className="space-y-3">
					{stopping?.stopped?.length > 0 && <Note tone="ok">اتوقفت: {stopping.stopped.join('، ')}</Note>}
					{stopping?.failed?.map(f => <Note key={f.name} tone="danger">{f.name}: {f.reason} وقّفها من مدير الإعلانات حالاً.</Note>)}
					{stopping?.outside?.length > 0 && <Note tone="warn">لسه شغال على الحساب ومش معمول من هنا، فما لمسناهوش: {stopping.outside.join('، ')}</Note>}
					{stopping && stopping.outside === null && <Note tone="warn">مقدرناش نتأكد لو في حملات تانية شغالة على الحساب.</Note>}
					<div className="flex justify-end gap-2">
						{stopping?.failed?.length > 0 && <Btn kind="danger" busy={act.isPending} onClick={stop}>جرّب تاني</Btn>}
						<Btn onClick={() => setStopping(null)}>تمام</Btn>
					</div>
				</div>
			</Modal>
			<Modal open={creating} onClose={() => setCreating(false)} title="مشروع جديد" description="هيبدأ فاضي. كل بياناته وأرقامه هتبقى حقيقية.">
				<form className="space-y-4" onSubmit={e => { e.preventDefault(); act.mutate({ path: 'projects', body: { name } }, { onSuccess: () => { setCreating(false); setName(''); go('project'); } }); }}>
					<Field label="اسم المشروع أو المنتج" required>{id => <Input id={id} value={name} onChange={e => setName(e.target.value)} autoFocus maxLength={160} />}</Field>
					<div className="flex justify-end"><Btn type="submit" kind="main" icon={Plus} busy={act.isPending} disabled={!name.trim()}>ابدأ</Btn></div>
				</form>
			</Modal>
		</header>
	);
}

export function Journey({ o, go }) {
	const done = o.journey.filter(s => s.status === 'done').length;
	const list = useRef(null);
	const step = o.next?.step;
	// On a phone the row is wider than the screen: start it at the current step.
	useEffect(() => {
		const row = list.current, item = row?.querySelector('[aria-current]');
		if (item && row.scrollWidth > row.clientWidth) row.scrollLeft += item.getBoundingClientRect().right - row.getBoundingClientRect().right;
	}, [step]);
	return (
		<section aria-label="الرحلة" className="rounded-xl border bg-card p-3 sm:p-4">
			<div className="mb-3 flex flex-wrap items-center justify-between gap-3">
				<p className="text-sm text-muted-foreground"><span className="font-semibold text-foreground">{done} من 9</span> خطوات خلصت ({o.progress}%)</p>
				{o.next && (
					<Btn kind="main" className="h-auto w-full py-2 text-start sm:w-auto" onClick={() => go(o.next.tab)}>
						<span><span className="font-normal opacity-90">خطوتك الجاية: </span>{o.next.title}</span>
						<ArrowLeft className="size-4 shrink-0" aria-hidden />
					</Btn>
				)}
			</div>
			<ol ref={list} className="flex gap-1 overflow-x-auto pb-1 [scrollbar-width:thin] lg:grid lg:grid-cols-9">
				{o.journey.map((s, i) => {
					const [text, Icon, tone] = STATUS[s.status];
					return (
						<li key={s.id} className="shrink-0">
							<button type="button" onClick={() => go(s.tab)} aria-current={o.next?.step === s.id ? 'step' : undefined} className={cn('flex min-h-16 w-28 flex-col items-start justify-center gap-0.5 rounded-lg px-2.5 text-start hover:bg-muted focus-visible:outline-2 focus-visible:outline-[var(--color-primary-600)] lg:w-full', o.next?.step === s.id && 'bg-muted')}>
								<span className="text-sm font-medium">{i + 1}. {s.title}</span>
								<span className={cn('flex items-center gap-1 text-xs', tone)}><Icon className="size-3.5 shrink-0" aria-hidden />{text}</span>
							</button>
						</li>
					);
				})}
			</ol>
		</section>
	);
}

export function TabBar({ tab, go }) {
	const bar = useRef(null);
	useEffect(() => {
		const b = bar.current.getBoundingClientRect(), t = document.getElementById(`mkt-tab-${tab}`).getBoundingClientRect();
		if (t.left < b.left || t.right > b.right) bar.current.scrollLeft += (t.left + t.right - b.left - b.right) / 2;
	}, [tab]);
	const move = e => {
		const step = e.key === 'ArrowLeft' ? 1 : e.key === 'ArrowRight' ? -1 : 0;
		if (!step) return;
		e.preventDefault();
		const next = TABS[(TABS.findIndex(t => t[0] === tab) + step + TABS.length) % TABS.length][0];
		go(next);
		requestAnimationFrame(() => document.getElementById(`mkt-tab-${next}`)?.focus());
	};
	return (
		<div ref={bar} role="tablist" aria-label="أقسام مدير التسويق" onKeyDown={move} className="sticky top-0 z-20 -mx-3 flex gap-1 overflow-x-auto border-b bg-background px-3 [scrollbar-width:none] sm:-mx-5 sm:px-5">
			{TABS.map(([id, label]) => (
				<button key={id} id={`mkt-tab-${id}`} role="tab" type="button" aria-selected={tab === id} aria-controls="mkt-panel" tabIndex={tab === id ? 0 : -1} onClick={() => go(id)}
					className={cn('min-h-12 shrink-0 border-b-2 px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--color-primary-600)]', tab === id ? 'border-[var(--color-primary-600)] font-semibold text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground')}>
					{label}
				</button>
			))}
		</div>
	);
}

/** Answers from the page's own words when the assistant is not connected. */
function localAnswer(question) {
	const q = question.toLowerCase();
	const hit = Object.entries(GLOSSARY).find(([key, [title]]) => q.includes(key.toLowerCase()) || title.split(/[()\s]+/).some(w => w.length > 3 && q.includes(w.toLowerCase())));
	return hit ? { answer: hit[1][1], next_step: null, tab: null, local: true } : null;
}

export function TeachPanel({ tab, o, go, inDialog }) {
	const act = useAct();
	const [question, setQuestion] = useState('');
	const [reply, setReply] = useState(null);
	const help = TAB_HELP[tab];
	const lesson = LESSONS.find(l => l.id === help.lesson);
	const ask = e => {
		e.preventDefault();
		if (!question.trim()) return;
		setReply(null);
		act.mutate({ path: 'ask', body: { question, tab }, quiet: true }, {
			onSuccess: setReply,
			onError: error => setReply(localAnswer(question) || { error: readError(error).message }),
		});
	};
	return (
		<aside aria-label="علّمني" className="space-y-5 text-sm leading-7">
			{!inDialog && <h2 className="flex items-center gap-2 text-base font-semibold"><GraduationCap className="size-5" aria-hidden />علّمني</h2>}
			<div>
				<h3 className="font-semibold">{help.title}</h3>
				{help.text.map(t => <p key={t} className="mt-1.5 text-muted-foreground">{t}</p>)}
			</div>
			<div>
				<h3 className="mb-1 font-semibold">كلمات هتقابلك</h3>
				<ul className="space-y-1">{help.terms.map(k => <li key={k}><Term k={k} /></li>)}</ul>
			</div>
			<button type="button" onClick={() => go('learn', lesson.id)} className="w-full rounded-lg border p-3 text-start hover:bg-muted">
				<span className="block text-xs text-muted-foreground">درس {minutes(lesson.minutes)}</span>
				<span className="font-medium">{lesson.title}</span>
			</button>
			<form onSubmit={ask} className="space-y-2">
				<label htmlFor="mkt-ask" className="font-semibold">اسأل المساعد</label>
				<Input id="mkt-ask" value={question} onChange={e => setQuestion(e.target.value)} placeholder="مثلاً: يعني إيه CTR؟" maxLength={1000} />
				<Btn type="submit" busy={act.isPending} disabled={!question.trim()} className="w-full">اسأل</Btn>
				{!o.aiConfigured && <p className="text-xs leading-5 text-muted-foreground">المساعد مش متوصل على السيرفر. دلوقتي بنرد من القاموس بس.</p>}
			</form>
			<div aria-live="polite">
				{reply?.error && <Note tone="warn">{reply.error}</Note>}
				{reply?.answer && (
					<div className="space-y-2 rounded-lg bg-muted p-3">
						{reply.local && <p className="text-xs text-muted-foreground">من القاموس</p>}
						<p className="whitespace-pre-wrap">{reply.answer}</p>
						{reply.next_step && <p className="font-medium">{reply.next_step}</p>}
						{reply.tab && <Btn small onClick={() => go(reply.tab)}>وديني هناك</Btn>}
					</div>
				)}
			</div>
			{o.spend.asOf && <p className="text-xs text-muted-foreground">آخر تحديث للأرقام: {dateTime(o.spend.asOf)}</p>}
		</aside>
	);
}

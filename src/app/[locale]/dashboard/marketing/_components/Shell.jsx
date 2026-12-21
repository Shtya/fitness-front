'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, BookOpen, CheckCircle2, ChevronDown, Circle, CircleDot, Hand, Info, OctagonX, Plus, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { lessons } from '../_data/lessons';
import { tabs } from '../_data/tabs';
import { minutes, money, readError, useAct } from '../_lib/api';
import { L } from '../_lib/i18n';
import { Area, Btn, Field, fwd, Input, Modal, Note, Pick, Tag, Term } from './ui';

const statusInfo = () => ({
	todo: [L('لسه', 'Not started'), Circle, 'text-muted-foreground'],
	active: [L('شغال', 'In progress'), CircleDot, 'text-[var(--color-primary-600)]'],
	approval: [L('محتاج موافقتك', 'Needs your approval'), Hand, 'text-amber-600 dark:text-amber-400'],
	done: [L('خلص', 'Done'), CheckCircle2, 'text-emerald-600 dark:text-emerald-400'],
	problem: [L('فيه مشكلة', 'Has a problem'), AlertTriangle, 'text-red-600 dark:text-red-400'],
});
const ORDER = ['problem', 'approval', 'active', 'done', 'todo'];

/** One status per tab, from the journey steps that live in it. Overview has none. */
function tabStatus(o, id) {
	const steps = o.journey.filter(s => s.tab === id).map(s => s.status);
	if (!steps.length) return null;
	if (steps.includes('problem')) return 'problem';
	if (steps.includes('approval')) return 'approval';
	if (steps.every(s => s === 'done')) return 'done';
	return steps.some(s => s !== 'todo') ? 'active' : 'todo';
}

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
		<header className="rounded-2xl border border-border/70 bg-card p-4 sm:p-5">
			<div className="flex flex-wrap items-center gap-x-6 gap-y-4">
				<div className="flex min-w-0 flex-1 basis-72 items-center gap-3">
					<span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--color-primary-600)] text-white"><Sparkles className="size-5" aria-hidden /></span>
					<div className="min-w-0 flex-1">
						<h1 className="text-lg font-semibold leading-tight">{L('مدير التسويق', 'Marketing manager')}</h1>
						<div className="mt-1.5 flex min-w-0 items-center gap-2">
							<Pick
								small
								aria-label={L('المشروع المفتوح', 'Open project')}
								className="min-w-0 max-w-64 flex-1 font-medium"
								value={project.id}
								disabled={act.isPending}
								onChange={v => (v === 'new' ? setCreating(true) : act.mutate({ path: `projects/${v}/open` }))}
								options={[...o.projects.map(p => [p.id, p.name]), ['new', L('+ مشروع جديد', '+ New project')]]}
							/>
							<span className="shrink-0">{project.isDemo ? <Tag tone="warn">{L('تجريبي', 'Practice')}</Tag> : <Tag tone="ok">{L('حقيقي', 'Real')}</Tag>}</span>
						</div>
					</div>
				</div>
				<div className="min-w-56 flex-1 sm:max-w-80">
					<div className="flex items-baseline justify-between gap-3 text-sm">
						<span className="text-muted-foreground">{L('صرف النهارده', 'Spent today')}</span>
						<span className="font-semibold tabular-nums">
							{spend.known ? money(spend.todayMinor, settings.currency) : L('لسه مفيش أرقام', 'No numbers yet')}
							{cap ? <span className="font-normal text-muted-foreground"> {spend.known ? L('من', 'of') : L('، السقف', '· cap')} {money(cap, settings.currency)}</span> : null}
						</span>
					</div>
					{cap ? (
						<div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={L('الصرف من السقف اليومي', 'Spend against the daily cap')} aria-valuenow={share} aria-valuemin={0} aria-valuemax={100}>
							<div className={cn('h-full rounded-full', share >= 100 ? 'bg-red-600' : share >= 80 ? 'bg-amber-500' : 'bg-[var(--color-primary-600)]')} style={{ width: `${share}%` }} />
						</div>
					) : (
						<button type="button" onClick={() => go('connect')} className="mt-1 text-xs font-medium text-[var(--color-primary-700)] underline underline-offset-4 dark:text-[var(--color-primary-300)]">{L('حدد سقف الصرف', 'Set a spending cap')}</button>
					)}
				</div>
				{o.running.length > 0 && <Btn kind="danger" icon={OctagonX} busy={act.isPending && act.variables?.path === 'campaigns/stop-all'} onClick={stop}>{L('وقّف كل حاجة', 'Stop everything')} ({o.running.length})</Btn>}
			</div>

			<Modal open={Boolean(stopping)} onClose={() => setStopping(null)} title={stopping?.failed?.length ? L('في حملات ما وقفتش', 'Some campaigns did not stop') : L('وقفنا الحملات', 'Campaigns stopped')}>
				<div className="space-y-3">
					{stopping?.stopped?.length > 0 && <Note tone="ok">{L('اتوقفت:', 'Stopped:')} {stopping.stopped.join(L('، ', ', '))}</Note>}
					{stopping?.failed?.map(f => <Note key={f.name} tone="danger">{f.name}: {f.reason} {L('وقّفها من مدير الإعلانات حالاً.', 'Stop it in Ads Manager now.')}</Note>)}
					{stopping?.outside?.length > 0 && <Note tone="warn">{L('لسه شغال على الحساب ومش معمول من هنا، فما لمسناهوش:', 'Still running on the account but not made here, so we left it alone:')} {stopping.outside.join(L('، ', ', '))}</Note>}
					{stopping && stopping.outside === null && <Note tone="warn">{L('مقدرناش نتأكد لو في حملات تانية شغالة على الحساب.', 'We could not check whether other campaigns are running on the account.')}</Note>}
					<div className="flex justify-end gap-2">
						{stopping?.failed?.length > 0 && <Btn kind="danger" busy={act.isPending} onClick={stop}>{L('جرّب تاني', 'Try again')}</Btn>}
						<Btn onClick={() => setStopping(null)}>{L('تمام', 'OK')}</Btn>
					</div>
				</div>
			</Modal>
			<Modal open={creating} onClose={() => setCreating(false)} title={L('مشروع جديد', 'New project')} description={L('هيبدأ فاضي. كل بياناته وأرقامه هتبقى حقيقية.', 'It starts empty. All its data and numbers will be real.')}>
				<form className="space-y-4" onSubmit={e => { e.preventDefault(); act.mutate({ path: 'projects', body: { name } }, { onSuccess: () => { setCreating(false); setName(''); go('project'); } }); }}>
					<Field label={L('اسم المشروع أو المنتج', 'Project or product name')} required>{id => <Input id={id} value={name} onChange={e => setName(e.target.value)} autoFocus maxLength={160} />}</Field>
					<div className="flex justify-end"><Btn type="submit" kind="main" icon={Plus} busy={act.isPending} disabled={!name.trim()}>{L('ابدأ', 'Start')}</Btn></div>
				</form>
			</Modal>
		</header>
	);
}

function NextStep({ o, go, className }) {
	if (!o.next) return <p className={cn('rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200', className)}>{L('كل الخطوات خلصت. تابع النتايج والعملاء.', 'Every step is done. Keep an eye on results and leads.')}</p>;
	return (
		<button type="button" onClick={() => go(o.next.tab)} className={cn('group flex w-full items-center gap-3 rounded-xl bg-[var(--color-primary-600)] p-3 text-start text-white transition-colors hover:bg-[var(--color-primary-700)]', className)}>
			<span className="min-w-0 flex-1">
				<span className="block text-xs opacity-85">{L('خطوتك الجاية', 'Your next step')}</span>
				<span className="block text-sm font-semibold leading-6">{o.next.title}</span>
			</span>
			<ArrowRight className={cn('size-4 shrink-0', fwd)} aria-hidden />
		</button>
	);
}

/** The tabs: a side list on wide screens, a scrolling row on phones. Arrow keys move between them. */
export function Nav({ o, tab, go }) {
	const list = tabs();
	const STATUS = statusInfo();
	const done = o.journey.filter(s => s.status === 'done').length;
	const row = useRef(null);
	useEffect(() => {
		const bar = row.current, item = bar?.querySelector(`[data-tab="${tab}"]`);
		if (!bar || !item || bar.scrollWidth <= bar.clientWidth) return;
		const b = bar.getBoundingClientRect(), t = item.getBoundingClientRect();
		if (t.left < b.left || t.right > b.right) bar.scrollLeft += (t.left + t.right - b.left - b.right) / 2;
	}, [tab]);
	const move = e => {
		const vertical = e.currentTarget.dataset.vertical === 'true';
		const ltr = getComputedStyle(e.currentTarget).direction === 'ltr';
		const keys = vertical ? { ArrowDown: 1, ArrowUp: -1 } : { ArrowLeft: ltr ? -1 : 1, ArrowRight: ltr ? 1 : -1 };
		const step = keys[e.key];
		if (!step) return;
		e.preventDefault();
		const next = list[(list.findIndex(t => t.id === tab) + step + list.length) % list.length].id;
		go(next);
		requestAnimationFrame(() => e.currentTarget?.querySelector(`[data-tab="${next}"]`)?.focus());
	};
	const item = (t, wide) => {
		const s = tabStatus(o, t.id);
		const [label, Icon, tone] = s ? STATUS[s] : [];
		const on = tab === t.id;
		const Glyph = t.icon;
		return (
			<button key={t.id} data-tab={t.id} id={wide ? `mkt-tab-${t.id}` : undefined} role="tab" type="button" aria-selected={on} aria-controls="mkt-panel" tabIndex={on ? 0 : -1} onClick={() => go(t.id)}
				className={cn(
					'flex items-center gap-3 rounded-xl text-start transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-primary-600)]',
					wide ? 'w-full px-3 py-2.5' : 'min-h-11 shrink-0 px-3.5',
					on ? 'bg-[color-mix(in_srgb,var(--color-primary-600)_12%,transparent)] text-foreground' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
				)}>
				<Glyph className={cn('size-[18px] shrink-0', on && 'text-[var(--color-primary-600)]')} aria-hidden />
				<span className="min-w-0 flex-1">
					<span className={cn('block text-sm', on ? 'font-semibold' : 'font-medium')}>{t.name}</span>
					{wide && <span className="block truncate text-xs text-muted-foreground">{t.short}</span>}
				</span>
				{Icon && <Icon className={cn('size-4 shrink-0', tone)} aria-label={label} />}
			</button>
		);
	};
	return (
		<>
			{/* Phones and tablets: a row that sticks to the top. */}
			<div className="sticky top-0 z-20 -mx-1 lg:hidden">
				<div ref={row} role="tablist" aria-label={L('أقسام مدير التسويق', 'Marketing manager sections')} onKeyDown={move} className="flex gap-1 overflow-x-auto rounded-2xl border border-border/70 bg-card/95 p-1.5 backdrop-blur [scrollbar-width:none]">
					{list.map(t => item(t, false))}
				</div>
			</div>
			{/* Wide screens: the journey and the tabs in one side list. */}
			<nav aria-label={L('الرحلة', 'Journey')} className="hidden lg:block">
				<div className="sticky top-4 space-y-3 rounded-2xl border border-border/70 bg-card p-3">
					<div className="px-1 pt-1">
						<div className="flex items-baseline justify-between text-xs"><span className="font-medium text-foreground">{L('الرحلة', 'Journey')}</span><span className="tabular-nums text-muted-foreground">{L(`${done} من ${o.journey.length} خطوات`, `${done} of ${o.journey.length} steps`)}</span></div>
						<div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={L('التقدم', 'Progress')} aria-valuenow={o.progress} aria-valuemin={0} aria-valuemax={100}><div className="h-full rounded-full bg-emerald-500" style={{ width: `${o.progress}%` }} /></div>
					</div>
					<NextStep o={o} go={go} />
					<div role="tablist" aria-orientation="vertical" data-vertical="true" aria-label={L('أقسام مدير التسويق', 'Marketing manager sections')} onKeyDown={move} className="space-y-0.5">{list.map(t => item(t, true))}</div>
				</div>
			</nav>
		</>
	);
}

/** On phones the next step sits under the tab row, since there is no side list. */
export const MobileNext = ({ o, go }) => <div className="lg:hidden"><NextStep o={o} go={go} /></div>;

const HIDDEN = 'mkt-intro-closed';
const readClosed = () => { try { return JSON.parse(localStorage.getItem(HIDDEN) || '[]'); } catch { return []; } };

/**
 * The card at the top of every tab: what this tab does and what to do now. It can be folded,
 * and stays folded for that tab. When the assistant is connected on the server, questions can be asked here.
 */
export function TabIntro({ tab, o, go }) {
	const info = tabs().find(t => t.id === tab);
	const lesson = lessons().find(l => l.id === info.lesson);
	const [closed, setClosed] = useState(false);
	useEffect(() => setClosed(readClosed().includes(tab)), [tab]);
	const toggle = () => {
		const now = !closed;
		setClosed(now);
		try { localStorage.setItem(HIDDEN, JSON.stringify([...readClosed().filter(x => x !== tab), ...(now ? [tab] : [])])); } catch { /* private mode */ }
	};
	const Glyph = info.icon;
	return (
		<section aria-labelledby="mkt-intro-title" className="rounded-2xl border border-[color-mix(in_srgb,var(--color-primary-600)_30%,transparent)] bg-[color-mix(in_srgb,var(--color-primary-600)_6%,var(--card))]">
			<div className="flex items-start gap-3 p-4 sm:p-5">
				<span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[var(--color-primary-600)] text-white"><Glyph className="size-5" aria-hidden /></span>
				<div className="min-w-0 flex-1">
					<h2 id="mkt-intro-title" className="text-lg font-semibold">{info.name}</h2>
					<p className="mt-1 max-w-3xl text-sm leading-6 text-muted-foreground">{info.what}</p>
				</div>
				<button type="button" onClick={toggle} aria-expanded={!closed} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
					<Info className="size-4" aria-hidden />
					<span className="hidden sm:inline">{closed ? L('اعرض الشرح', 'Show help') : L('اخفي الشرح', 'Hide help')}</span>
					<ChevronDown className={cn('size-4 transition-transform', !closed && 'rotate-180')} aria-hidden />
				</button>
			</div>
			{!closed && (
				<div className="grid gap-5 border-t border-[color-mix(in_srgb,var(--color-primary-600)_18%,transparent)] p-4 sm:p-5 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
					<div>
						<h3 className="mb-2 text-sm font-semibold">{L('تعمل إيه هنا؟', 'What to do here')}</h3>
						<ol className="space-y-2 text-sm leading-6">
							{info.todo.map((x, i) => <li key={x} className="flex gap-2.5"><span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-[var(--color-primary-600)] text-[11px] font-semibold text-white">{i + 1}</span><span>{x}</span></li>)}
						</ol>
					</div>
					<div className="space-y-3">
						<div>
							<h3 className="mb-1.5 text-sm font-semibold">{L('كلمات هتقابلك', 'Words you will meet')}</h3>
							<div className="flex flex-wrap gap-x-3 gap-y-1 text-sm">{info.terms.map(k => <Term key={k} k={k} />)}</div>
						</div>
						{lesson && tab !== 'learn' && (
							<button type="button" onClick={() => go('learn', lesson.id)} className="flex w-full items-center gap-3 rounded-xl border border-border/70 bg-card p-3 text-start hover:bg-muted">
								<BookOpen className="size-4 shrink-0 text-[var(--color-primary-600)]" aria-hidden />
								<span className="min-w-0 flex-1"><span className="block text-xs text-muted-foreground">{L('درس، ', 'Lesson, ')}{minutes(lesson.minutes)}</span><span className="block text-sm font-medium">{lesson.title}</span></span>
							</button>
						)}
						{o.aiConfigured && <Ask tab={tab} go={go} />}
					</div>
				</div>
			)}
		</section>
	);
}

/** Only shown when the assistant really is connected on the server. */
function Ask({ tab, go }) {
	const act = useAct();
	const [open, setOpen] = useState(false);
	const [question, setQuestion] = useState('');
	const [reply, setReply] = useState(null);
	const ask = e => {
		e.preventDefault();
		if (!question.trim()) return;
		setReply(null);
		act.mutate({ path: 'ask', body: { question, tab }, quiet: true }, { onSuccess: setReply, onError: error => setReply({ error: readError(error).message }) });
	};
	return (
		<>
			<Btn small icon={Sparkles} onClick={() => setOpen(true)} className="w-full">{L('اسأل المساعد', 'Ask the assistant')}</Btn>
			<Modal open={open} onClose={() => setOpen(false)} title={L('اسأل المساعد', 'Ask the assistant')} description={L('سؤال عن التسويق أو عن مشروعك. الرد بيستخدم من رصيد المساعد الشهري.', 'A question about marketing or your project. Answers use the monthly assistant budget.')}>
				<form onSubmit={ask} className="space-y-3">
					<Area aria-label={L('سؤالك', 'Your question')} rows={3} value={question} onChange={e => setQuestion(e.target.value)} placeholder={L('مثلاً: أبدأ بأنهي قناة؟', 'For example: which channel should I start with?')} maxLength={1000} />
					<div className="flex justify-end"><Btn type="submit" kind="main" busy={act.isPending} disabled={!question.trim()}>{L('اسأل', 'Ask')}</Btn></div>
				</form>
				<div aria-live="polite">
					{reply?.error && <Note tone="warn">{reply.error}</Note>}
					{reply?.answer && (
						<div className="space-y-2 rounded-xl bg-muted p-3 text-sm leading-7">
							<p className="whitespace-pre-wrap">{reply.answer}</p>
							{reply.next_step && <p className="font-medium">{reply.next_step}</p>}
							{reply.tab && <Btn small onClick={() => { setOpen(false); go(reply.tab); }}>{L('وديني هناك', 'Take me there')}</Btn>}
						</div>
					)}
				</div>
			</Modal>
		</>
	);
}

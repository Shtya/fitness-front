'use client';

import { useDeferredValue, useMemo, useState } from 'react';
import { DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, pointerWithin, rectIntersection, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { GripVertical, Lightbulb, Search, Sparkles, Star } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';
import { post, readError, useAct, useCs } from '../_lib/api';
import { CATEGORIES, dayShort, PRIORITY, SHORT, STAGES } from '../_lib/constants';
import { Btn, Cat, Empty, Input, Load, Modal, Note, Panel, Segment, Select, StageTag } from '../_components/ui';

const COLUMNS = Object.keys(STAGES);

// The day or column under the finger wins; the keyboard has no pointer, so it falls back to overlap.
const underPointer = args => { const hit = pointerWithin(args); return hit.length ? hit : rectIntersection(args); };

function Card({ i, open, drag }) {
	const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: i.id, disabled: !drag });
	return (
		<article ref={drag ? setNodeRef : undefined} className={cn('cs-card flex items-start gap-1 p-2.5', isDragging && 'opacity-30')}>
			<button type="button" onClick={() => open(i.id)} className="min-w-0 flex-1 text-start">
				<span className="block break-words text-sm font-bold leading-6">{i.title}</span>
				<span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1"><Cat value={i.category} />{i.priority === 1 && <span className="inline-flex items-center gap-1 text-xs text-[var(--cs-gold)]"><Star className="size-3 fill-current" aria-hidden />عالية</span>}{i.source_count > 0 && <span className="text-xs text-[var(--cs-soft)]">مصادر متراجعة {i.reviewed_count} من {i.source_count}</span>}</span>
			</button>
			{drag && <button type="button" {...attributes} {...listeners} aria-label={`اسحب ${i.title}`} className="grid h-10 w-7 cursor-grab touch-none place-items-center text-[var(--cs-soft)]"><GripVertical className="size-4" aria-hidden /></button>}
		</article>
	);
}
function Column({ stage, items, open }) {
	const { setNodeRef, isOver } = useDroppable({ id: stage });
	return (
		<section ref={setNodeRef} aria-label={STAGES[stage]} className={cn('flex w-64 shrink-0 flex-col rounded-2xl bg-[var(--cs-tint)] p-2', isOver && 'outline-2 outline-[var(--cs-olive)]')}>
			<h3 className="flex justify-between px-1.5 py-1 text-[13px] font-bold"><span>{STAGES[stage]}</span><span className="text-[var(--cs-soft)]">{items.length}</span></h3>
			<div className="min-h-24 flex-1 space-y-2">{items.map(i => <Card key={i.id} i={i} open={open} drag />)}</div>
		</section>
	);
}

function Suggest({ data, onClose }) {
	const [on, setOn] = useState([]);
	const [busy, setBusy] = useState(false);
	const act = useAct();
	const save = async () => {
		setBusy(true);
		try { for (const k of on) { const i = data.ideas[k]; await act.mutateAsync({ path: 'ideas', body: { title: i.title, description: i.description, category: i.category, sourceHint: i.sourceHint } }); } toast.success(`دخل ${on.length} في البنك`); onClose(); } catch { /* the message is already on screen */ } finally { setBusy(false); }
	};
	return (
		<Modal open onClose={onClose} title="اختار اللي يعجبك" hint="مفيش حاجة هتدخل البنك غير اللي تعلّم عليه." wide>
			{data.demo && <Note tone="gold" className="mb-3">اقتراحات تجريبية ثابتة. بعد مفتاح الـAI هتتغير كل مرة.</Note>}
			<ul className="space-y-2">{data.ideas.map((i, k) => (
				<li key={k}><label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--cs-line)] p-3"><input type="checkbox" className="mt-1" checked={on.includes(k)} onChange={() => setOn(on.includes(k) ? on.filter(x => x !== k) : [...on, k])} /><span className="min-w-0 text-sm leading-6"><b>{i.title}</b><span className="block text-[var(--cs-soft)]">{i.description}</span><span className="block text-xs">{SHORT[i.category]}، المصدر المقترح: {i.sourceHint}</span>{i.similar && <span className="block text-xs text-[var(--cs-gold)]">شبه: {i.similar}</span>}</span></label></li>
			))}</ul>
			<Btn kind="main" className="mt-4 w-full" disabled={!on.length} busy={busy} onClick={save}>ضيف {on.length || ''} للبنك</Btn>
		</Modal>
	);
}

export default function Ideas({ open, add }) {
	const [f, set] = useState({ q: '', stage: '', category: '', priority: '', series: '', tag: '' });
	const [view, setView] = useState('list');
	const [more, setMore] = useState(false);
	const [suggested, setSuggested] = useState(null);
	const [busy, setBusy] = useState('');
	const [today, setToday] = useState(null);
	const [dragging, setDragging] = useState(null);
	const search = useDeferredValue(f.q);
	const query = useMemo(() => new URLSearchParams(Object.entries({ ...f, q: search, ...(view === 'board' ? { archived: '1', stage: '' } : {}) }).filter(([, v]) => v)).toString(), [f, search, view]);
	const ideas = useCs(`ideas${query ? `?${query}` : ''}`, { placeholderData: p => p });
	const series = useCs(more ? 'series' : null);
	const act = useAct();
	const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }), useSensor(KeyboardSensor));
	const ask = async (what, run) => { setBusy(what); try { await run(); } catch (e) { toast.error((await readError(e)).message); } finally { setBusy(''); } };
	const tags = [...new Set((ideas.data || []).flatMap(i => i.tags))];
	const drop = ({ active, over }) => { const i = ideas.data.find(x => x.id === active.id); setDragging(null); if (over && i && i.stage !== over.id) act.mutate({ path: `ideas/${i.id}/move`, body: { to: over.id }, ok: `راحت لـ"${STAGES[over.id]}"` }); };
	return (
		<>
			<Panel>
				<div className="flex flex-wrap items-center gap-2">
					<div className="relative min-w-48 flex-1"><Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-[var(--cs-soft)]" aria-hidden /><Input type="search" aria-label="دور في الأفكار" className="ps-9" value={f.q} onChange={e => set({ ...f, q: e.target.value })} placeholder="دور في الأفكار" /></div>
					<Segment label="طريقة العرض" value={view} onChange={setView} options={[['list', 'قائمة'], ['board', 'لوحة']]} />
				</div>
				<div className="mt-3 flex flex-wrap items-center gap-2">
					<Btn small icon={Star} busy={busy === 'today'} onClick={() => ask('today', async () => setToday(await act.mutateAsync({ method: 'get', path: 'ideas/today', quiet: true })))}>فكرة النهارده</Btn>
					<Btn small icon={Sparkles} busy={busy === 'suggest'} onClick={() => ask('suggest', async () => setSuggested(await post('ideas/suggest', {})))}>اقترح 10 أفكار</Btn>
					<Btn small kind="quiet" aria-expanded={more} onClick={() => setMore(!more)}>الفلاتر</Btn>
				</div>
				{more && (
					<div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-5">
						{view === 'list' && <Select aria-label="المرحلة" value={f.stage} onChange={e => set({ ...f, stage: e.target.value })} options={[['', 'كل المراحل'], ...Object.entries(STAGES)]} />}
						<Select aria-label="النوع" value={f.category} onChange={e => set({ ...f, category: e.target.value })} options={[['', 'كل الأنواع'], ...Object.entries(CATEGORIES)]} />
						<Select aria-label="الأولوية" value={f.priority} onChange={e => set({ ...f, priority: e.target.value })} options={[['', 'كل الأولويات'], ...Object.entries(PRIORITY)]} />
						<Select aria-label="السلسلة" value={f.series} onChange={e => set({ ...f, series: e.target.value })} options={[['', 'كل السلاسل'], ...(series.data || []).map(s => [s.id, s.title])]} />
						<Select aria-label="التاج" value={f.tag} onChange={e => set({ ...f, tag: e.target.value })} options={[['', 'كل التاجات'], ...[...new Set([...(f.tag ? [f.tag] : []), ...tags])].map(t => [t, t])]} />
					</div>
				)}
				{today && <Note tone="ok" className="mt-3" action={today.idea && <Btn small kind="main" onClick={() => open(today.idea.id)}>ابدأ عليها</Btn>}>{today.idea && <b className="block">{today.idea.title}</b>}{today.reason}</Note>}
			</Panel>
			<Load q={ideas}>
				{list => view === 'board' ? (
					<DndContext collisionDetection={underPointer} sensors={sensors} onDragStart={e => setDragging(list.find(i => i.id === e.active.id))} onDragCancel={() => setDragging(null)} onDragEnd={drop}>
						<div className="flex gap-3 overflow-x-auto pb-3">{COLUMNS.map(s => <Column key={s} stage={s} open={open} items={list.filter(i => i.stage === s)} />)}</div>
						<DragOverlay>{dragging && <Card i={dragging} open={() => {}} />}</DragOverlay>
					</DndContext>
				) : list.length ? (
					<ul className="cs-card divide-y divide-[var(--cs-line)]">{list.map(i => (
						<li key={i.id}><button type="button" onClick={() => open(i.id)} className="flex w-full flex-wrap items-center gap-x-4 gap-y-1.5 px-4 py-3 text-start hover:bg-[var(--cs-tint)]">
							<span className="min-w-0 flex-1 basis-56 text-sm font-bold leading-6">{i.title}{i.series_title && <span className="block text-xs font-normal text-[var(--cs-soft)]">{i.series_title}{i.episode_no ? `، حلقة ${i.episode_no}` : ''}</span>}</span>
							<Cat value={i.category} />{i.next_at && <span className="text-xs text-[var(--cs-soft)]">{dayShort(i.next_at)}</span>}<StageTag stage={i.stage} />
						</button></li>
					))}</ul>
				) : <Panel><Empty icon={Lightbulb} title={query ? 'مفيش أفكار بالمواصفات دي' : 'البنك فاضي'} action={query ? <Btn onClick={() => set({ q: '', stage: '', category: '', priority: '', series: '', tag: '' })}>شيل الفلاتر</Btn> : <Btn kind="main" onClick={add}>ضيف أول فكرة</Btn>} /></Panel>}
			</Load>
			{suggested && <Suggest data={suggested} onClose={() => setSuggested(null)} />}
		</>
	);
}

'use client';

import { useState } from 'react';
import { DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, pointerWithin, rectIntersection, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { ChevronLeft, ChevronRight, GripVertical, Plus, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAct, useCs } from '../_lib/api';
import { addDays, cairoToday, CATEGORY_COLOR, clock, dayName, dayShort, PLATFORMS, POST_STATUS, STAGES, weekday, weekStart } from '../_lib/constants';
import { Btn, Empty, Field, IconBtn, Input, Load, Modal, Note, Panel, Segment } from '../_components/ui';

const NAMES = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];

// The day or column under the finger wins; the keyboard has no pointer, so it falls back to overlap.
const underPointer = args => { const hit = pointerWithin(args); return hit.length ? hit : rectIntersection(args); };

function Item({ x, open, lay }) {
	const can = x.type !== 'post' || x.status === 'planned';
	const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `${x.type}:${x.id}`, data: x, disabled: !can || lay });
	return (
		<div ref={lay ? undefined : setNodeRef} className={cn('flex items-stretch overflow-hidden rounded-lg border border-[var(--cs-line)] bg-[var(--cs-card)] text-xs', isDragging && 'opacity-30', x.type !== 'post' && 'border-dashed')}>
			<i className="w-1 shrink-0" style={{ background: CATEGORY_COLOR[x.category] }} aria-hidden />
			<button type="button" onClick={() => open(x.ideaId || x.id)} className="min-h-10 min-w-0 flex-1 px-2 py-1 text-start leading-5"><span className="line-clamp-2 font-bold">{x.title}</span><span className="text-[var(--cs-soft)]">{x.type === 'post' ? `${clock(x.local)}، ${PLATFORMS[x.platform]}${x.status !== 'planned' ? `، ${POST_STATUS[x.status]}` : ''}${x.demo ? '، تجريبي' : ''}` : STAGES[x.stage]}</span></button>
			{can && <button type="button" {...(lay ? {} : { ...attributes, ...listeners })} aria-label={`اسحب ${x.title}`} className="grid w-7 cursor-grab touch-none place-items-center text-[var(--cs-soft)]"><GripVertical className="size-3.5" aria-hidden /></button>}
		</div>
	);
}
function Day({ hide, d, today, items, open, month, dim, removeOccasion }) {
	const past = d.day < today;
	const { setNodeRef, isOver } = useDroppable({ id: d.day, disabled: past });
	const friday = weekday(d.day) === 5;
	return (
		<section ref={setNodeRef} aria-label={dayName(d.day)} className={cn('rounded-xl border p-2', month ? 'min-h-28' : 'min-h-24', d.day === today ? 'border-[var(--cs-olive)]' : 'border-[var(--cs-line)]', friday ? 'bg-[var(--cs-tint)]' : 'bg-[var(--cs-card)]', (past || dim) && 'opacity-60', isOver && 'outline-2 outline-[var(--cs-olive)]')}>
			<header className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-2 text-xs"><b className="text-[13px]">{month ? <><span className="sm:hidden">{NAMES[weekday(d.day)]} </span>{Number(d.day.slice(8))}</> : `${NAMES[weekday(d.day)]} ${dayShort(d.day)}`}</b><span className="text-[var(--cs-soft)]">{d.hijri.label}</span></header>
			{d.occasions.filter(o => o.key !== 'friday' && !hide.includes(o.key)).map(o => <p key={o.key + (o.id || '')} className="mb-1 flex items-center justify-between gap-1 text-[11px] font-bold leading-5 text-[#8a6a1f] dark:text-[var(--cs-gold)]">{o.title}{o.id && <button type="button" aria-label={`امسح ${o.title}`} onClick={() => removeOccasion(o.id)} className="grid size-7 place-items-center"><Trash2 className="size-3" aria-hidden /></button>}</p>)}
			<div className="space-y-1.5">{items.map(x => <Item key={x.type + x.id} x={x} open={open} />)}</div>
		</section>
	);
}

export default function Calendar({ open }) {
	const [view, setView] = useState('week');
	const [at, setAt] = useState(cairoToday());
	const [adding, setAdding] = useState(false);
	const [o, setO] = useState({ title: '', startsOn: '', endsOn: '' });
	const [drag, setDrag] = useState(null);
	const act = useAct();
	const first = `${at.slice(0, 7)}-01`;
	const last = addDays(addDays(first, 32).slice(0, 8) + '01', -1);
	const from = view === 'week' ? weekStart(at) : weekStart(first);
	const to = view === 'week' ? addDays(from, 6) : addDays(weekStart(last), 6);
	const c = useCs(`calendar?from=${from}&to=${to}`, { placeholderData: p => p });
	const move = by => setAt(view === 'week' ? addDays(at, by * 7) : by > 0 ? addDays(last, 1) : `${addDays(first, -1).slice(0, 7)}-01`);
	const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }), useSensor(KeyboardSensor));
	const drop = ({ active, over }) => {
		setDrag(null);
		const x = active.data.current;
		if (!over || !x) return;
		if (x.type === 'post') { if (over.id !== 'tray' && over.id !== x.local.slice(0, 10)) act.mutate({ method: 'patch', path: `posts/${x.id}`, body: { scheduledAt: `${over.id}${x.local.slice(10, 16)}` }, ok: `اتنقل ليوم ${dayName(over.id)}` }); return; }
		const plannedOn = over.id === 'tray' ? null : over.id;
		if (plannedOn !== (x.planned_on || null)) act.mutate({ method: 'patch', path: `ideas/${x.id}`, body: { plannedOn }, ok: plannedOn ? `اتحط يوم ${dayName(plannedOn)}` : 'رجع من غير يوم' });
	};
	return (
		<>
			<div className="flex flex-wrap items-center gap-2">
				<Segment label="طريقة العرض" value={view} onChange={setView} options={[['week', 'أسبوع'], ['month', 'شهر']]} />
				<div className="flex items-center"><IconBtn label="اللي قبله" icon={ChevronRight} onClick={() => move(-1)} /><b className="min-w-32 text-center text-sm">{view === 'week' ? `${dayShort(from)} لـ${dayShort(to)}` : new Intl.DateTimeFormat('ar-EG-u-nu-latn', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${first}T12:00:00Z`))}</b><IconBtn label="اللي بعده" icon={ChevronLeft} onClick={() => move(1)} /></div>
				<Btn small onClick={() => setAt(cairoToday())}>النهارده</Btn><span className="flex-1" /><Btn small icon={Plus} onClick={() => setAdding(true)}>مناسبة</Btn>
			</div>
			<Load q={c}>
				{d => {
					const on = day => [...d.posts.filter(p => p.local.slice(0, 10) === day).map(p => ({ ...p, type: 'post' })), ...d.planned.filter(p => p.planned_on === day).map(p => ({ ...p, type: 'plan' }))];
					// Something that lasts most of the days on screen is one line above, not a label on every day.
					const seen = {};
					d.days.forEach(x => x.occasions.forEach(o => { if (o.key !== 'friday' && !o.id) seen[o.key] = { title: o.title, n: (seen[o.key]?.n || 0) + 1 }; }));
					const long = Object.entries(seen).filter(([, o]) => o.n > 4);
					return (
						<DndContext collisionDetection={underPointer} sensors={sensors} onDragStart={e => setDrag(e.active.data.current)} onDragCancel={() => setDrag(null)} onDragEnd={drop}>
							{long.length > 0 && <p className="mb-2 text-[13px] font-bold text-[#8a6a1f] dark:text-[var(--cs-gold)]">{long.map(l => l[1].title).join('، ')}</p>}
							{view === 'month' && <div className="hidden grid-cols-7 gap-2 text-center text-xs font-bold text-[var(--cs-soft)] sm:grid" aria-hidden>{[6, 0, 1, 2, 3, 4, 5].map(n => <span key={n}>{NAMES[n]}</span>)}</div>}
							<div className={cn('grid gap-2', view === 'week' ? 'sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7' : 'sm:grid-cols-7')}>{d.days.map(x => <Day key={x.day} hide={long.map(l => l[0])} d={x} today={d.today} month={view === 'month'} dim={view === 'month' && x.day.slice(0, 7) !== first.slice(0, 7)} items={on(x.day)} open={open} removeOccasion={id => act.mutate({ method: 'delete', path: `occasions/${id}` })} />)}</div>
							<Tray>{d.tray.length ? <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{d.tray.map(t => <Item key={t.id} x={{ ...t, type: 'plan' }} open={open} />)}</div> : <Empty title="مفيش محتوى مستني يوم" text="أول ما توافق على نص هيظهر هنا." />}</Tray>
							<DragOverlay>{drag && <Item x={drag} open={() => {}} lay />}</DragOverlay>
						</DndContext>
					);
				}}
			</Load>
			<Note>الهجري تقدير حسابي{c.data?.hijriOffset ? `، ومتعدل ${c.data.hijriOffset > 0 ? '+' : ''}${c.data.hijriOffset} يوم` : ''}. تقدر تعدله يوم أو اتنين من الإعدادات بعد الرؤية.</Note>
			<Modal open={adding} onClose={() => setAdding(false)} title="مناسبة جديدة">
				<form className="space-y-3" onSubmit={e => { e.preventDefault(); act.mutate({ path: 'occasions', body: { ...o, endsOn: o.endsOn || null }, ok: 'اتضافت' }, { onSuccess: () => { setAdding(false); setO({ title: '', startsOn: '', endsOn: '' }); } }); }}>
					<Field label="الاسم">{id => <Input id={id} data-first="" required maxLength={80} value={o.title} onChange={e => setO({ ...o, title: e.target.value })} />}</Field>
					<div className="grid grid-cols-2 gap-3"><Field label="من يوم">{id => <Input id={id} type="date" required value={o.startsOn} onChange={e => setO({ ...o, startsOn: e.target.value })} />}</Field><Field label="لحد يوم (اختياري)">{id => <Input id={id} type="date" min={o.startsOn} value={o.endsOn} onChange={e => setO({ ...o, endsOn: e.target.value })} />}</Field></div>
					<Btn kind="main" type="submit" busy={act.isPending} className="w-full">ضيف</Btn>
				</form>
			</Modal>
		</>
	);
}
function Tray({ children }) {
	const { setNodeRef, isOver } = useDroppable({ id: 'tray' });
	return <div ref={setNodeRef} className={cn('mt-4 rounded-2xl', isOver && 'outline-2 outline-[var(--cs-olive)]')}><Panel title="مستني يوم" hint="اسحبه على اليوم المناسب. الساعة بتتحدد من خطوة النشر.">{children}</Panel></div>;
}

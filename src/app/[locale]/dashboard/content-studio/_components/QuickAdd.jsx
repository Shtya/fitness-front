'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ChevronDown } from 'lucide-react';
import { similar, useAct, useCs } from '../_lib/api';
import { CATEGORIES, PRIORITY } from '../_lib/constants';
import { Area, Btn, Field, Input, Modal, Note, Segment, Select } from './ui';

const BLANK = { title: '', category: '', priority: 2, seriesId: '', tags: '', occasion: '', description: '', notes: '', sourceHint: '' };
const clean = f => ({ title: f.title.trim(), category: f.category || undefined, priority: Number(f.priority), seriesId: f.seriesId || null, tags: f.tags.split(/[,،]/).map(t => t.trim()).filter(Boolean), occasion: f.occasion, description: f.description, notes: f.notes, sourceHint: f.sourceHint });

export function IdeaFields({ f, set, series }) {
	const on = k => e => set({ ...f, [k]: e.target.value });
	return (
		<div className="grid gap-3 sm:grid-cols-2">
			<Field label="النوع">{id => <Select id={id} value={f.category} onChange={on('category')} options={[...(f.id ? [] : [['', 'اختاره إنت من العنوان']]), ...Object.entries(CATEGORIES)]} />}</Field>
			<Field label="الأولوية">{id => <Select id={id} value={f.priority} onChange={on('priority')} options={Object.entries(PRIORITY)} />}</Field>
			<Field label="السلسلة">{id => <Select id={id} value={f.seriesId} onChange={on('seriesId')} options={[['', 'من غير سلسلة'], ...(series || []).map(s => [s.id, s.title])]} />}</Field>
			<Field label="المناسبة">{id => <Input id={id} value={f.occasion} maxLength={80} onChange={on('occasion')} placeholder="رمضان، موسم العصر..." />}</Field>
			<Field label="التاجات" className="sm:col-span-2">{id => <Input id={id} value={f.tags} onChange={on('tags')} placeholder="افصل بينهم بفاصلة" />}</Field>
			<Field label="الوصف" className="sm:col-span-2">{id => <Area id={id} value={f.description} maxLength={2000} onChange={on('description')} />}</Field>
			<Field label="ندور على المصدر فين؟" className="sm:col-span-2">{id => <Input id={id} value={f.sourceHint} maxLength={500} onChange={on('sourceHint')} placeholder="سورة، باب، كتاب، موقع" />}</Field>
			<Field label="ملاحظات" className="sm:col-span-2">{id => <Area id={id} value={f.notes} maxLength={4000} onChange={on('notes')} />}</Field>
		</div>
	);
}

/** One box and Enter. The box stays open and empty, ready for the next idea. */
export default function QuickAdd({ open, onClose, openIdea }) {
	const [mode, setMode] = useState('one');
	const [f, set] = useState(BLANK);
	const [more, setMore] = useState(false);
	const [list, setList] = useState('');
	const [near, setNear] = useState([]);
	const [last, setLast] = useState(null);
	const act = useAct();
	const client = useQueryClient();
	const series = useCs(open && more ? 'series' : null);
	useEffect(() => { if (!open) { set(BLANK); setLast(null); setNear([]); setMore(false); setList(''); } }, [open]);
	useEffect(() => {
		const t = f.title.trim();
		if (t.length < 6) { setNear([]); return undefined; }
		const timer = setTimeout(() => client.fetchQuery({ queryKey: ['cs', 'near', t], queryFn: () => similar(t), staleTime: 30_000 }).then(setNear).catch(() => {}), 450);
		return () => clearTimeout(timer);
	}, [f.title, client]);

	const save = e => { e.preventDefault(); if (f.title.trim()) act.mutate({ path: 'ideas', body: clean(f) }, { onSuccess: d => { setLast(d); set({ ...BLANK, category: f.category }); setNear([]); } }); };
	const saveList = e => { e.preventDefault(); act.mutate({ path: 'ideas/bulk', body: { text: list, category: f.category || null } }, { onSuccess: d => { toast.success(`دخل ${d.added} فكرة`); setList(''); setLast({ bulk: d }); } }); };
	return (
		<Modal open={open} onClose={onClose} title="فكرة جديدة">
			<Segment label="طريقة الإضافة" className="mb-4" value={mode} onChange={setMode} options={[['one', 'فكرة واحدة'], ['many', 'ألصق قائمة']]} />
			{mode === 'one' ? (
				<form onSubmit={save} className="space-y-3">
					<Input data-first="" aria-label="الفكرة" value={f.title} maxLength={200} onChange={e => set({ ...f, title: e.target.value })} placeholder="اكتب الفكرة في سطر" enterKeyHint="done" className="min-h-13 text-lg" />
					{near.length > 0 && <Note tone="gold">شبه فكرة موجودة: {near.map(n => n.title).join('، ')}. تقدر تضيفها برضه.</Note>}
					<button type="button" aria-expanded={more} onClick={() => setMore(!more)} className="inline-flex min-h-10 items-center gap-1 text-sm font-bold text-[var(--cs-olive)]"><ChevronDown className={`size-4 transition-transform ${more ? 'rotate-180' : ''}`} aria-hidden />تفاصيل اختيارية</button>
					{more && <IdeaFields f={f} set={set} series={series.data} />}
					<Btn kind="main" type="submit" busy={act.isPending} disabled={!f.title.trim()} className="w-full">ضيف الفكرة</Btn>
				</form>
			) : (
				<form onSubmit={saveList} className="space-y-3">
					<Area data-first="" aria-label="قائمة الأفكار" rows={8} value={list} onChange={e => setList(e.target.value)} placeholder={'كل سطر فكرة\nمعنى كلمة السكينة\nالتمر في السنة'} />
					<Field label="نوعهم كلهم">{id => <Select id={id} value={f.category} onChange={e => set({ ...f, category: e.target.value })} options={[['', 'اختاره من كل عنوان'], ...Object.entries(CATEGORIES)]} />}</Field>
					<Btn kind="main" type="submit" busy={act.isPending} disabled={!list.trim()} className="w-full">ضيف {list.split('\n').filter(l => l.trim()).length || ''} فكرة</Btn>
				</form>
			)}
			<div aria-live="polite">
				{last?.idea && <Note tone="ok" className="mt-4" action={<Btn small onClick={() => openIdea(last.idea.id)}>افتحها</Btn>}>دخلت البنك: {last.idea.title}</Note>}
				{last?.bulk?.similar.length > 0 && <Note tone="gold" className="mt-4">دخلوا كلهم، بس دول شبه أفكار موجودة: {last.bulk.similar.map(s => s.title).join('، ')}</Note>}
			</div>
		</Modal>
	);
}

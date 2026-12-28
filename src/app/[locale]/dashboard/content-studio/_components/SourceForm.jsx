'use client';

import { useState } from 'react';
import { useAct, useCs } from '../_lib/api';
import { SOURCE_KINDS } from '../_lib/constants';
import { Area, Btn, ErrorBox, Field, Input, Modal, Note, Segment, Select } from './ui';

export function Ayah({ source }) {
	return <blockquote className="rounded-xl bg-[var(--cs-tint)] px-4 py-2 text-center"><p className="cs-ayah" lang="ar">{source.body}</p><cite className="text-xs not-italic text-[var(--cs-soft)]">{source.title}</cite></blockquote>;
}

function AyahForm({ save, busy }) {
	const surahs = useCs('quran/surahs', { staleTime: Infinity });
	const [f, set] = useState({ surah: 95, from: '1', to: '' });
	const s = surahs.data?.find(x => x.number === Number(f.surah));
	const ok = s && Number(f.from) >= 1 && Number(f.from) <= s.ayahs && (!f.to || (Number(f.to) >= Number(f.from) && Number(f.to) <= s.ayahs));
	const show = useCs(ok ? `quran/ayah?surah=${f.surah}&from=${f.from}${f.to ? `&to=${f.to}` : ''}` : null, { staleTime: Infinity, retry: false });
	return (
		<form className="space-y-4" onSubmit={e => { e.preventDefault(); save({ kind: 'ayah', surah: Number(f.surah), ayahFrom: Number(f.from), ayahTo: f.to ? Number(f.to) : null }); }}>
			<div className="grid grid-cols-2 gap-3 sm:grid-cols-[2fr_1fr_1fr]">
				<Field label="السورة" className="col-span-2 sm:col-span-1">{id => <Select id={id} value={f.surah} onChange={e => set({ surah: e.target.value, from: '1', to: '' })} options={(surahs.data || []).map(x => [x.number, `${x.number}. ${x.name}`])} />}</Field>
				<Field label="من آية">{id => <Input id={id} type="number" inputMode="numeric" min={1} max={s?.ayahs} value={f.from} onChange={e => set({ ...f, from: e.target.value })} />}</Field>
				<Field label="لحد آية">{id => <Input id={id} type="number" inputMode="numeric" min={1} max={s?.ayahs} value={f.to} placeholder="اختياري" onChange={e => set({ ...f, to: e.target.value })} />}</Field>
			</div>
			{show.data && <Ayah source={show.data} />}
			{show.isError && <ErrorBox error={show.error} />}
			{s && !ok && <p className="text-sm text-[var(--cs-soft)]">سورة {s.name} فيها {s.ayahs} آية.</p>}
			<p className="text-xs leading-5 text-[var(--cs-soft)]">النص من <a className="underline" href="https://tanzil.net" target="_blank" rel="noreferrer">مشروع تنزيل</a>، ومابيتعدلش.</p>
			<Btn kind="main" type="submit" busy={busy} disabled={!ok || !show.data} className="w-full">ضيف الآية</Btn>
		</form>
	);
}

const LABELS = { hadith: { title: 'عنوان قصير', body: 'نص الحديث زي ما هو في المصدر', reference: 'المصدر (الكتاب والرقم)' }, book: { title: 'اسم الكتاب والمؤلف', body: 'النص المنقول', reference: 'الصفحة أو الباب' }, link: { title: 'عنوان الصفحة', body: 'المعلومة المنقولة منها', reference: 'الجهة الناشرة' } };
export function TextForm({ kind, start, save, busy }) {
	const [f, set] = useState({ title: '', body: '', narrator: '', reference: '', grade: '', url: '', notes: '', ...Object.fromEntries(Object.entries(start || {}).map(([k, v]) => [k, v ?? ''])) });
	const L = LABELS[kind];
	const on = k => e => set({ ...f, [k]: e.target.value });
	return (
		<form className="space-y-3" onSubmit={e => { e.preventDefault(); const { title, body, narrator, reference, grade, url, notes } = f; save({ ...(start ? {} : { kind }), title, body, reference, url, notes, ...(kind === 'hadith' ? { narrator, grade } : {}) }); }}>
			<Field label={L.title}>{id => <Input id={id} data-first="" required maxLength={200} value={f.title} onChange={on('title')} />}</Field>
			<Field label={L.body}>{id => <Area id={id} rows={4} maxLength={6000} value={f.body} onChange={on('body')} />}</Field>
			{kind === 'hadith' && <div className="grid gap-3 sm:grid-cols-2"><Field label="الراوي">{id => <Input id={id} value={f.narrator} onChange={on('narrator')} />}</Field><Field label="الدرجة ومين حكم بيها">{id => <Input id={id} value={f.grade} onChange={on('grade')} />}</Field></div>}
			<Field label={L.reference}>{id => <Input id={id} value={f.reference} onChange={on('reference')} />}</Field>
			<Field label="الرابط">{id => <Input id={id} type="url" dir="ltr" value={f.url} onChange={on('url')} placeholder="https://" />}</Field>
			<Field label="ملاحظات">{id => <Area id={id} rows={2} value={f.notes} onChange={on('notes')} />}</Field>
			{start?.status === 'reviewed' && <Note tone="warn">أي تعديل في البيانات هيرجّع المصدر "لسه" ويلغي موافقات الأفكار المربوطة بيه.</Note>}
			<Btn kind="main" type="submit" busy={busy} className="w-full">{start ? 'احفظ' : 'ضيف المصدر'}</Btn>
		</form>
	);
}

export default function SourceForm({ open, onClose, ideaId, source, onSaved }) {
	const [kind, setKind] = useState('ayah');
	const act = useAct();
	const save = body => act.mutate(source ? { method: 'patch', path: `sources/${source.id}`, body, ok: 'اتحفظ' } : { path: 'sources', body: { ...body, ideaId }, ok: 'اتضاف المصدر' }, { onSuccess: d => { onSaved?.(d); onClose(); } });
	const now = source?.kind || kind;
	return (
		<Modal open={open} onClose={onClose} title={source ? 'تعديل المصدر' : 'مصدر جديد'} hint={source ? undefined : 'بيدخل "لسه"، وإنت تعلّم عليه بعد ما تراجعه.'}>
			{!source && <Segment label="نوع المصدر" className="mb-4" value={kind} onChange={setKind} options={Object.entries(SOURCE_KINDS)} />}
			{now === 'ayah' ? <AyahForm save={save} busy={act.isPending} /> : <TextForm key={now} kind={now} start={source} save={save} busy={act.isPending} />}
		</Modal>
	);
}

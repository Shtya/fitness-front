'use client';

import { useRef, useState } from 'react';
import { Download, ExternalLink, FileText, Paperclip, Pencil, Plus, Trash2 } from 'lucide-react';
import { formOf, saveFile, useAct, useBlob, useCs } from '../_lib/api';
import { dayShort, PLATFORMS } from '../_lib/constants';
import { Area, Bar, Btn, Confirm, Empty, Field, IconBtn, Input, Load, Modal, Note, Panel, Segment, Tag } from '../_components/ui';

const AREAS = { license: 'الترخيص', trademark: 'العلامة التجارية', bottle: 'العبوة', label: 'الملصق', pricing: 'التسعير', other: 'حاجات تانية' };

function SupplierForm({ s, onClose }) {
	const [f, set] = useState({ name: s?.name || '', contact: s?.contact || '', place: s?.place || '', notes: s?.notes || '' });
	const act = useAct();
	const on = k => e => set({ ...f, [k]: e.target.value });
	return <Modal open onClose={onClose} title={s ? 'تعديل المورد' : 'مورد جديد'}><form className="space-y-3" onSubmit={e => { e.preventDefault(); act.mutate({ method: s ? 'put' : 'post', path: s ? `suppliers/${s.id}` : 'suppliers', body: f, ok: 'اتحفظ' }, { onSuccess: onClose }); }}><Field label="الاسم">{id => <Input id={id} data-first="" required maxLength={120} value={f.name} onChange={on('name')} />}</Field><Field label="وسيلة التواصل">{id => <Input id={id} value={f.contact} onChange={on('contact')} />}</Field><Field label="المكان">{id => <Input id={id} value={f.place} onChange={on('place')} placeholder="سيوة، مطروح، سيناء" />}</Field><Field label="ملاحظات">{id => <Area id={id} value={f.notes} onChange={on('notes')} />}</Field><Btn kind="main" type="submit" busy={act.isPending} className="w-full">احفظ</Btn></form></Modal>;
}
function SampleForm({ s, supplierId, onClose }) {
	const [f, set] = useState({ title: s?.title || '', price: s?.price ?? '', unit: s?.unit || 'لتر', pressedOn: s?.pressed_on || '', acidity: s?.acidity ?? '', peroxide: s?.peroxide ?? '', labNotes: s?.lab_notes || '', taste: s?.taste ?? '', tasteNotes: s?.taste_notes || '' });
	const act = useAct();
	const on = k => e => set({ ...f, [k]: e.target.value });
	const n = v => (v === '' ? null : Number(v));
	const N = ({ k, t, ...p }) => <Field label={t}>{id => <Input id={id} type="number" step="any" min={0} value={f[k]} onChange={on(k)} {...p} />}</Field>;
	return (
		<Modal open onClose={onClose} title={s ? 'تعديل العينة' : 'عينة جديدة'}>
			<form className="space-y-3" onSubmit={e => { e.preventDefault(); act.mutate({ method: s ? 'put' : 'post', path: s ? `samples/${s.id}` : 'samples', body: { ...f, ...(s ? {} : { supplierId }), price: n(f.price), acidity: n(f.acidity), peroxide: n(f.peroxide), taste: n(f.taste), pressedOn: f.pressedOn || null }, ok: 'اتحفظت' }, { onSuccess: onClose }); }}>
				<Field label="اسم العينة">{id => <Input id={id} data-first="" required maxLength={120} value={f.title} onChange={on('title')} placeholder="كوراتينا، عصرة أكتوبر" />}</Field>
				<div className="grid grid-cols-2 gap-3">{N({ k: 'price', t: 'السعر بالجنيه' })}<Field label="لكل">{id => <Input id={id} value={f.unit} onChange={on('unit')} />}</Field><Field label="تاريخ العصر">{id => <Input id={id} type="date" value={f.pressedOn} onChange={on('pressedOn')} />}</Field>{N({ k: 'taste', t: 'الطعم من 10', min: 1, max: 10, step: 1 })}{N({ k: 'acidity', t: 'الحموضة %' })}{N({ k: 'peroxide', t: 'البيروكسيد' })}</div>
				<Field label="نتيجة التحليل">{id => <Area id={id} value={f.labNotes} onChange={on('labNotes')} />}</Field><Field label="ملاحظات الطعم">{id => <Area id={id} rows={2} value={f.tasteNotes} onChange={on('tasteNotes')} />}</Field>
				<Btn kind="main" type="submit" busy={act.isPending} className="w-full">احفظ</Btn>
			</form>
		</Modal>
	);
}
function File({ sample, f }) {
	const b = useBlob(f.ext === 'pdf' ? null : `samples/${sample}/files/${f.id}`);
	return <button type="button" onClick={() => saveFile(`samples/${sample}/files/${f.id}`, f.name)} aria-label={`حمّل ${f.name}`} title={f.name} className="grid size-16 place-items-center overflow-hidden rounded-lg border border-[var(--cs-line)] bg-[var(--cs-tint)]">{b.url ? <img src={b.url} alt="" className="size-full object-cover" /> : <FileText className="size-6 text-[var(--cs-gold)]" aria-hidden />}</button>;
}
function Sample({ s, setAsk }) {
	const [edit, setEdit] = useState(false);
	const input = useRef(null);
	const act = useAct();
	const bits = [s.price !== null && `${s.price} جنيه${s.unit ? ` لكل ${s.unit}` : ''}`, s.pressed_on && `اتعصر ${dayShort(s.pressed_on)}`, s.acidity !== null && `حموضة ${s.acidity}%`, s.peroxide !== null && `بيروكسيد ${s.peroxide}`, s.taste !== null && `الطعم ${s.taste} من 10`].filter(Boolean);
	return (
		<li className="py-3">
			<div className="flex items-start gap-1"><div className="min-w-0 flex-1 text-sm leading-6"><b>{s.title}</b><p className="text-[13px] text-[var(--cs-soft)]">{bits.join('، ')}</p>{s.lab_notes && <p className="whitespace-pre-line text-[13px]">{s.lab_notes}</p>}{s.taste_notes && <p className="whitespace-pre-line text-[13px]">{s.taste_notes}</p>}</div>
				<input ref={input} type="file" accept="image/*,application/pdf" className="sr-only" tabIndex={-1} aria-label="ملف العينة" onChange={e => { const f = e.target.files[0]; e.target.value = ''; if (f) act.mutate({ path: `samples/${s.id}/files`, body: formOf(f), ok: 'اترفع' }); }} />
				<IconBtn label="ضيف صورة أو PDF" icon={Paperclip} disabled={act.isPending} onClick={() => input.current.click()} /><IconBtn label="عدّل" icon={Pencil} onClick={() => setEdit(true)} /><IconBtn label="امسح العينة" icon={Trash2} onClick={() => setAsk({ title: 'تمسح العينة؟', text: `${s.title} وصورها هتتمسح نهائي.`, run: () => act.mutate({ method: 'delete', path: `samples/${s.id}`, ok: 'اتمسحت' }) })} /></div>
			{s.files.length > 0 && <div className="mt-2 flex flex-wrap gap-2">{s.files.map(f => <File key={f.id} sample={s.id} f={f} />)}</div>}
			{edit && <SampleForm s={s} onClose={() => setEdit(false)} />}
		</li>
	);
}
function Suppliers() {
	const q = useCs('suppliers');
	const [edit, setEdit] = useState(null);
	const [add, setAdd] = useState(null);
	const [ask, setAsk] = useState(null);
	const act = useAct();
	return (
		<>
			<div className="flex justify-end"><Btn kind="main" icon={Plus} onClick={() => setEdit({})}>مورد جديد</Btn></div>
			<Load q={q}>{l => l.length ? <div className="grid items-start gap-4 lg:grid-cols-2">{l.map(s => <Panel key={s.id} title={s.name} hint={[s.place, s.contact].filter(Boolean).join('، ')} actions={<><IconBtn label="عدّل" icon={Pencil} onClick={() => setEdit(s)} /><IconBtn label="أرشف المورد" icon={Trash2} onClick={() => setAsk({ title: 'تأرشف المورد؟', text: s.name, yes: 'أرشف', kind: 'main', run: () => act.mutate({ method: 'delete', path: `suppliers/${s.id}`, ok: 'اتأرشف' }) })} /></>}>{s.notes && <p className="whitespace-pre-line text-sm leading-6">{s.notes}</p>}<ul className="divide-y divide-[var(--cs-line)]">{s.samples.map(x => <Sample key={x.id} s={x} setAsk={setAsk} />)}</ul><Btn small icon={Plus} className="mt-2" onClick={() => setAdd(s.id)}>عينة</Btn></Panel>)}</div> : <Panel><Empty title="لسه مفيش موردين" text="سجل كل معصرة بتكلمها، وتحتها عيناتها وأسعارها وتحاليلها." /></Panel>}</Load>
			{edit && <SupplierForm s={edit.id ? edit : null} onClose={() => setEdit(null)} />}{add && <SampleForm supplierId={add} onClose={() => setAdd(null)} />}<Confirm ask={ask} onClose={() => setAsk(null)} />
		</>
	);
}

function Tasks() {
	const q = useCs('launch-tasks');
	const [f, set] = useState({ area: 'license', title: '' });
	const [ask, setAsk] = useState(null);
	const act = useAct();
	return (
		<Load q={q}>
			{l => (
				<>
					<Panel title={`خلص ${l.filter(t => t.done_at).length} من ${l.length}`}><Bar value={l.filter(t => t.done_at).length} max={l.length} label="تقدم مهام الإطلاق" />
						<form className="mt-4 flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); act.mutate({ path: 'launch-tasks', body: f, ok: 'اتضافت' }, { onSuccess: () => set({ ...f, title: '' }) }); }}><select aria-label="القسم" className="cs-input !w-auto" value={f.area} onChange={e => set({ ...f, area: e.target.value })}>{Object.entries(AREAS).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select><Input aria-label="مهمة جديدة" className="min-w-40 flex-1" maxLength={200} placeholder="مهمة جديدة" value={f.title} onChange={e => set({ ...f, title: e.target.value })} /><Btn kind="main" type="submit" disabled={!f.title.trim()} busy={act.isPending && act.variables?.path === 'launch-tasks'}>ضيف</Btn></form></Panel>
					<div className="grid items-start gap-4 md:grid-cols-2">{Object.entries(AREAS).map(([k, t]) => { const rows = l.filter(x => x.area === k); return rows.length > 0 && <Panel key={k} title={t}><ul className="divide-y divide-[var(--cs-line)]">{rows.map(x => <li key={x.id} className="flex flex-wrap items-center gap-x-2 py-1.5"><label className="flex min-h-10 min-w-0 flex-1 basis-52 cursor-pointer items-center gap-3 text-sm leading-6"><input type="checkbox" checked={Boolean(x.done_at)} onChange={e => act.mutate({ method: 'patch', path: `launch-tasks/${x.id}`, body: { done: e.target.checked } })} /><span className={x.done_at ? 'text-[var(--cs-soft)] line-through' : ''}>{x.title}</span></label><input type="date" aria-label={`ميعاد ${x.title}`} value={x.due_on || ''} onChange={e => act.mutate({ method: 'patch', path: `launch-tasks/${x.id}`, body: { dueOn: e.target.value || null } })} className="cs-input ms-auto !min-h-9 !w-36 !px-2 !py-1 !text-[13px]" /><IconBtn label={`امسح ${x.title}`} icon={Trash2} onClick={() => setAsk({ title: 'تمسح المهمة دي؟', text: x.title, run: () => act.mutate({ method: 'delete', path: `launch-tasks/${x.id}`, ok: 'اتمسحت' }) })} /></li>)}</ul></Panel>; })}</div>
					<Confirm ask={ask} onClose={() => setAsk(null)} />
				</>
			)}
		</Load>
	);
}

function Waitlist({ open }) {
	const q = useCs('waitlist');
	const [f, set] = useState(null);
	const [ask, setAsk] = useState(null);
	const act = useAct();
	return (
		<Load q={q}>
			{w => {
				const v = f || w.settings;
				const save = body => act.mutate({ method: 'put', path: 'settings/waitlist', body, ok: 'اتحفظ' }, { onSuccess: () => set(null) });
				return (
					<>
						<Panel title={w.settings.enabled ? 'الصفحة مفتوحة للناس' : 'الصفحة مقفولة'} hint="صفحة عامة بيسيب فيها الناس اسمهم ووسيلة تواصل، ويقدروا يمسحوا بياناتهم." actions={<><a href="/ar/olive-waitlist" target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1.5 px-2 text-[13px] font-bold text-[var(--cs-olive)]"><ExternalLink className="size-4" aria-hidden />شوفها</a><Btn small kind={w.settings.enabled ? 'plain' : 'main'} busy={act.isPending} onClick={() => save({ enabled: !w.settings.enabled })}>{w.settings.enabled ? 'اقفلها' : 'افتحها'}</Btn></>}>
							<form className="space-y-3" onSubmit={e => { e.preventDefault(); save({ headline: v.headline, intro: v.intro, consent: v.consent }); }}><Field label="العنوان">{id => <Input id={id} value={v.headline} onChange={e => set({ ...v, headline: e.target.value })} />}</Field><Field label="المقدمة">{id => <Area id={id} rows={2} value={v.intro} onChange={e => set({ ...v, intro: e.target.value })} />}</Field><Field label="نص الموافقة">{id => <Area id={id} rows={2} value={v.consent} onChange={e => set({ ...v, consent: e.target.value })} />}</Field>{f && <Btn type="submit" kind="main" busy={act.isPending}>احفظ النصوص</Btn>}</form>
						</Panel>
						<Panel title="المحتوى جاب كام؟" hint="بالرابط الخاص بكل فيديو ومنصة، من خطوة النشر.">{w.from.length ? <ul className="divide-y divide-[var(--cs-line)] text-sm">{w.from.map((x, i) => <li key={i} className="flex flex-wrap justify-between gap-x-3 py-2.5">{x.ideaId ? <button type="button" onClick={() => open(x.ideaId)} className="font-bold underline underline-offset-4">{x.title}</button> : <b>{x.title}</b>}<span className="text-[var(--cs-soft)]">{x.platform ? `${PLATFORMS[x.platform]}، ` : ''}{x.visits} زيارة، {x.joins} سجلوا</span></li>)}</ul> : <p className="text-sm text-[var(--cs-soft)]">لسه مفيش زيارات.</p>}</Panel>
						<Panel title={`${w.total} في القايمة`} actions={<Btn small icon={Download} disabled={!w.total} onClick={() => saveFile('waitlist/csv', 'olive-waitlist.csv')}>نزّل CSV</Btn>}>
							{w.people.some(p => p.delete_requested_at) && <Note tone="warn" className="mb-3">في ناس طلبت مسح بياناتها. امسحهم من هنا.</Note>}
							{w.people.length ? <ul className="divide-y divide-[var(--cs-line)] text-sm">{w.people.map(p => <li key={p.id} className="flex flex-wrap items-center gap-x-3 py-1.5"><b className="min-w-24">{p.name}</b><span dir="ltr" className="flex-1 text-end">{p.contact}</span>{p.delete_requested_at && <Tag tone="warn">طلب المسح</Tag>}<span className="text-xs text-[var(--cs-soft)]">{dayShort(p.created_at)}</span><IconBtn label={`امسح ${p.name}`} icon={Trash2} onClick={() => setAsk({ title: `تمسح بيانات ${p.name}؟`, text: 'المسح نهائي.', run: () => act.mutate({ method: 'delete', path: `waitlist/${p.id}`, ok: 'اتمسحت' }) })} /></li>)}</ul> : <p className="text-sm text-[var(--cs-soft)]">القايمة فاضية.</p>}
						</Panel>
						<Confirm ask={ask} onClose={() => setAsk(null)} />
					</>
				);
			}}
		</Load>
	);
}

export default function Launch({ open }) {
	const [tab, setTab] = useState('tasks');
	return <><Segment label="القسم" value={tab} onChange={setTab} options={[['tasks', 'مهام الإطلاق'], ['suppliers', 'الموردين والعينات'], ['waitlist', 'قايمة الانتظار']]} />{tab === 'tasks' ? <Tasks /> : tab === 'suppliers' ? <Suppliers /> : <Waitlist open={open} />}</>;
}

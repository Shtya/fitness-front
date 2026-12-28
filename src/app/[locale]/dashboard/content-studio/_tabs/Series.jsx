'use client';

import { useState } from 'react';
import { Archive, ArrowRight, ListVideo, Moon, Pencil, Plus, Wand2, X } from 'lucide-react';
import { useAct, useCs } from '../_lib/api';
import { CATEGORIES, dayShort } from '../_lib/constants';
import { Bar, Btn, Cat, Confirm, Empty, Field, IconBtn, Input, Load, Modal, Note, Panel, Select, StageTag } from '../_components/ui';

const TEMPLATES = { quran_word: 'كلمة من القرآن', sunnah_minute: 'سنة في دقيقة', story: 'قصة', olive_fact: 'معلومة عن الزيت' };

function Form({ s, onClose }) {
	const [f, set] = useState({ title: s?.title || '', description: s?.description || '', category: s?.category || 'deen', template: s?.template || '', plannedCount: s?.planned_count || 7, startOn: s?.start_on || '' });
	const act = useAct();
	const on = k => e => set({ ...f, [k]: e.target.value });
	return (
		<Modal open onClose={onClose} title={s ? 'تعديل السلسلة' : 'سلسلة جديدة'}>
			<form className="space-y-3" onSubmit={e => { e.preventDefault(); act.mutate({ method: s ? 'put' : 'post', path: s ? `series/${s.id}` : 'series', body: { ...f, plannedCount: Number(f.plannedCount), template: f.template || null, startOn: f.startOn || null }, ok: 'اتحفظت' }, { onSuccess: onClose }); }}>
				<Field label="الاسم">{id => <Input id={id} data-first="" required maxLength={120} value={f.title} onChange={on('title')} placeholder="كلمة من القرآن" />}</Field>
				<div className="grid grid-cols-2 gap-3"><Field label="عدد الحلقات">{id => <Input id={id} type="number" min={1} max={365} required value={f.plannedCount} onChange={on('plannedCount')} />}</Field><Field label="أول حلقة يوم">{id => <Input id={id} type="date" value={f.startOn} onChange={on('startOn')} />}</Field><Field label="النوع">{id => <Select id={id} value={f.category} onChange={on('category')} options={Object.entries(CATEGORIES)} />}</Field><Field label="القالب الثابت">{id => <Select id={id} value={f.template} onChange={on('template')} options={[['', 'حسب النوع'], ...Object.entries(TEMPLATES)]} />}</Field></div>
				<Field label="الوصف">{id => <Input id={id} value={f.description} onChange={on('description')} />}</Field>
				<Btn kind="main" type="submit" busy={act.isPending} className="w-full">احفظ</Btn>
			</form>
		</Modal>
	);
}

function Slot({ sid, e, onClose }) {
	const [title, setTitle] = useState('');
	const ideas = useCs('ideas');
	const act = useAct();
	const set = body => act.mutate({ path: `series/${sid}/episode`, body: { no: e.no, ...body }, ok: `حلقة ${e.no} اتملت` }, { onSuccess: onClose });
	const free = (ideas.data || []).filter(i => !i.series_id && !['scheduled', 'published'].includes(i.stage));
	return <Modal open onClose={onClose} title={`حلقة ${e.no}`}><form className="flex gap-2" onSubmit={x => { x.preventDefault(); set({ title }); }}><Input data-first="" aria-label="فكرة جديدة" value={title} maxLength={200} onChange={x => setTitle(x.target.value)} placeholder="اكتب فكرة جديدة" /><Btn kind="main" type="submit" busy={act.isPending} disabled={!title.trim()}>ضيف</Btn></form><p className="mb-2 mt-4 text-[13px] font-bold">أو اختار من البنك</p><Load q={ideas}>{() => free.length ? <ul className="space-y-1.5">{free.map(i => <li key={i.id}><button type="button" disabled={act.isPending} onClick={() => set({ ideaId: i.id })} className="cs-card flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-start text-sm hover:bg-[var(--cs-tint)]">{i.title}<Cat value={i.category} /></button></li>)}</ul> : <p className="text-sm text-[var(--cs-soft)]">مفيش أفكار فاضية في البنك.</p>}</Load></Modal>;
}

function One({ id, back, open }) {
	const q = useCs(`series/${id}`);
	const [slot, setSlot] = useState(null);
	const [edit, setEdit] = useState(false);
	const [ask, setAsk] = useState(null);
	const act = useAct();
	return (
		<Load q={q}>
			{s => {
				const empty = s.episodes.filter(e => !e.idea).length;
				return (
					<>
						<header className="flex items-start gap-1"><IconBtn label="رجوع للسلاسل" icon={ArrowRight} onClick={back} /><div className="min-w-0 flex-1"><h2 className="text-lg font-extrabold leading-8">{s.title}</h2><p className="text-[13px] leading-6 text-[var(--cs-soft)]">{s.description}</p></div><IconBtn label="عدّل" icon={Pencil} onClick={() => setEdit(true)} /><IconBtn label="أرشف السلسلة" icon={Archive} onClick={() => setAsk({ title: 'تأرشف السلسلة؟', text: 'أفكارها هترجع البنك من غير سلسلة.', yes: 'أرشف', kind: 'main', run: () => act.mutate({ method: 'delete', path: `series/${id}`, ok: 'اتأرشفت' }, { onSuccess: back }) })} /></header>
						<Note tone={empty ? 'warn' : 'ok'} action={empty > 0 && <Btn small icon={Wand2} busy={act.isPending && act.variables?.path.endsWith('/fill')} onClick={() => act.mutate({ path: `series/${id}/fill`, ok: 'اتملت من البنك' })}>املاها من البنك</Btn>}>{empty ? `${empty} حلقة من ${s.planned_count} من غير فكرة.` : 'كل الحلقات ليها أفكار.'}</Note>
						<ol className="cs-card divide-y divide-[var(--cs-line)]">{s.episodes.map(e => (
							<li key={e.no} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
								<span className="w-20 text-sm"><b>حلقة {e.no}</b>{e.day && <span className="block text-xs text-[var(--cs-soft)]">{dayShort(e.day)}</span>}</span>
								{e.idea ? <><button type="button" onClick={() => open(e.idea.id)} className="min-h-10 min-w-0 flex-1 basis-40 text-start text-sm font-bold">{e.idea.title}{e.missing.length > 0 && <span className="block text-xs font-normal text-[#8a5510] dark:text-[#f1cb90]">ناقص: {e.missing.join('، ')}</span>}</button><StageTag stage={e.idea.stage} /><IconBtn label={`فضّي حلقة ${e.no}`} icon={X} onClick={() => act.mutate({ path: `series/${id}/episode`, body: { no: e.no } })} /></> : <Btn small icon={Plus} onClick={() => setSlot(e)}>حط فكرة</Btn>}
							</li>
						))}</ol>
						{s.loose.length > 0 && <Panel title="في السلسلة من غير رقم">{s.loose.map(i => <button key={i.id} type="button" onClick={() => open(i.id)} className="block min-h-10 text-sm underline">{i.title}</button>)}</Panel>}
						{slot && <Slot sid={id} e={slot} onClose={() => setSlot(null)} />}{edit && <Form s={s} onClose={() => setEdit(false)} />}<Confirm ask={ask} onClose={() => setAsk(null)} />
					</>
				);
			}}
		</Load>
	);
}

export default function Series({ open }) {
	const list = useCs('series');
	const [id, setId] = useState(null);
	const [add, setAdd] = useState(false);
	const act = useAct();
	if (id) return <One id={id} back={() => setId(null)} open={open} />;
	return (
		<>
			<Panel title="السلاسل" hint="ترقيم وقالب ثابت لكل سلسلة." actions={<><Btn icon={Moon} busy={act.isPending} onClick={() => act.mutate({ path: 'series/ramadan' }, { onSuccess: s => setId(s.id) })}>خطة رمضان</Btn><Btn kind="main" icon={Plus} onClick={() => setAdd(true)}>سلسلة جديدة</Btn></>}>
				<Load q={list}>{l => l.length ? <ul className="grid gap-3 sm:grid-cols-2">{l.map(s => <li key={s.id}><button type="button" onClick={() => setId(s.id)} className="w-full rounded-xl border border-[var(--cs-line)] p-3 text-start hover:bg-[var(--cs-tint)]"><span className="flex justify-between gap-2"><b>{s.title}</b><Cat value={s.category} /></span><span className="mb-2 mt-1 block text-[13px] text-[var(--cs-soft)]">{s.filled} من {s.planned_count} ليها أفكار، و{s.ready} جاهزة</span><Bar value={s.filled} max={s.planned_count} label={`${s.filled} من ${s.planned_count}`} /></button></li>)}</ul> : <Empty icon={ListVideo} title="لسه مفيش سلاسل" text="ابدأ بسلسلة 7 حلقات، أو خلي خطة رمضان تجهز لك 30 حلقة وتوريك الناقص." />}</Load>
			</Panel>
			{add && <Form onClose={() => setAdd(false)} />}
		</>
	);
}

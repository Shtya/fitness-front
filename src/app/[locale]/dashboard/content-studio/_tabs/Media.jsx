'use client';

import { useDeferredValue, useState } from 'react';
import { Images, Trash2, Upload } from 'lucide-react';
import { useAct, useCs } from '../_lib/api';
import { Btn, Confirm, Demo, Empty, Field, Input, Load, Modal, Panel, Segment, Select, Tag } from '../_components/ui';
import { LICENSE, StockSearch, Thumb, UploadForm } from '../_components/MediaPicker';

function Details({ m, onClose }) {
	const [f, set] = useState({ title: m.title, tags: m.tags.join('، ') });
	const [ask, setAsk] = useState(null);
	const act = useAct();
	return (
		<Modal open onClose={onClose} title={m.title}>
			<div className="flex gap-4"><div className="w-28 shrink-0"><Thumb m={m} /></div>
				<dl className="min-w-0 flex-1 space-y-1.5 text-sm leading-6"><div><dt className="inline font-bold">المصدر: </dt><dd className="inline">{m.provider === 'upload' ? 'رفعته بنفسك' : LICENSE[m.provider]?.[0] || 'تجريبي'}{m.author ? `، ${m.author}` : ''}</dd></div><div><dt className="inline font-bold">الترخيص: </dt><dd className="inline break-words">{m.license}</dd></div>{m.width && <div><dt className="inline font-bold">المقاس: </dt><dd className="inline" dir="ltr">{m.width}×{m.height}</dd></div>}<div><dt className="inline font-bold">اتستخدمت في: </dt><dd className="inline">{m.uses} فيديو</dd></div>{m.page_url && <a className="font-bold text-[var(--cs-olive)] underline" href={m.page_url} target="_blank" rel="noreferrer">صفحة اللقطة الأصلية</a>}</dl></div>
			<form className="mt-4 space-y-3" onSubmit={e => { e.preventDefault(); act.mutate({ method: 'patch', path: `media/${m.id}`, body: { title: f.title, tags: f.tags.split(/[,،]/).map(t => t.trim()).filter(Boolean) }, ok: 'اتحفظ' }, { onSuccess: onClose }); }}>
				<Field label="العنوان">{id => <Input id={id} required value={f.title} onChange={e => set({ ...f, title: e.target.value })} />}</Field><Field label="التاجات">{id => <Input id={id} value={f.tags} onChange={e => set({ ...f, tags: e.target.value })} placeholder="معصرة، مزرعة" />}</Field>
				<div className="flex gap-2"><Btn kind="main" type="submit" busy={act.isPending} className="flex-1">احفظ</Btn><Btn kind="dangerPlain" icon={Trash2} onClick={() => setAsk({ title: 'تشيلها من المكتبة؟', text: 'الفيديوهات اللي بتستخدمها هتفضل شغالة.', yes: 'شيلها', run: () => act.mutate({ method: 'delete', path: `media/${m.id}`, ok: 'اتشالت' }, { onSuccess: onClose }) })}>شيلها</Btn></div>
			</form>
			<Confirm ask={ask} onClose={() => setAsk(null)} />
		</Modal>
	);
}

export default function Media() {
	const [tab, setTab] = useState('mine');
	const [f, set] = useState({ q: '', kind: '', mine: '' });
	const [up, setUp] = useState(false);
	const [one, setOne] = useState(null);
	const q = useDeferredValue(f.q);
	const query = new URLSearchParams(Object.entries({ ...f, q }).filter(([, v]) => v)).toString();
	const list = useCs(tab === 'mine' ? `media${query ? `?${query}` : ''}` : null, { placeholderData: p => p });
	return (
		<>
			<Panel title="مكتبة الوسائط" hint="كل لقطة محفوظة بمصدرها ورابطها وترخيصها." actions={<Btn kind="main" icon={Upload} onClick={() => setUp(true)}>ارفع ملف</Btn>}>
				<Segment label="العرض" value={tab} onChange={setTab} options={[['mine', 'المكتبة'], ['stock', 'بحث في Pexels وPixabay']]} />
				{tab === 'mine' && <div className="mt-3 grid gap-2 sm:grid-cols-3"><Input type="search" aria-label="دور في المكتبة" placeholder="دور بالعنوان أو التاج" value={f.q} onChange={e => set({ ...f, q: e.target.value })} /><Select aria-label="النوع" value={f.kind} onChange={e => set({ ...f, kind: e.target.value })} options={[['', 'كل الأنواع'], ['video', 'فيديو'], ['image', 'صور'], ['audio', 'تلاوات وصوت']]} /><Select aria-label="المصدر" value={f.mine} onChange={e => set({ ...f, mine: e.target.value })} options={[['', 'كل المصادر'], ['1', 'اللي رفعته بنفسي']]} /></div>}
			</Panel>
			{tab === 'stock' ? <Panel><StockSearch onTake={() => setTab('mine')} /></Panel> : <Load q={list}>{rows => rows.length ? <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">{rows.map(m => <li key={m.id}><button type="button" onClick={() => setOne(m)} className="w-full text-start"><Thumb m={m} /><span className="mt-1.5 block truncate text-[13px] font-bold">{m.title}</span><span className="mt-1 flex flex-wrap gap-1">{m.demo && <Demo />}{m.overused && <Tag tone="warn">اتكررت {m.uses} مرات</Tag>}{m.tags.slice(0, 2).map(t => <Tag key={t}>{t}</Tag>)}</span></button></li>)}</ul> : <Panel><Empty icon={Images} title={query ? 'مفيش ملفات بالمواصفات دي' : 'المكتبة فاضية'} text="ارفع صور المعصرة والمزرعة، أو دور على لقطات جاهزة." action={<Btn onClick={() => setTab('stock')}>دور على لقطات</Btn>} /></Panel>}</Load>}
			<Modal open={up} onClose={() => setUp(false)} title="ارفع ملف"><UploadForm onDone={() => setUp(false)} /></Modal>
			{one && <Details m={one} onClose={() => setOne(null)} />}
		</>
	);
}

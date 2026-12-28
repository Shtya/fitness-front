'use client';

import { useDeferredValue, useState } from 'react';
import { ArrowLeft, BookMarked, Library, Plus } from 'lucide-react';
import { useAct, useCs } from '../_lib/api';
import { SOURCE_KINDS } from '../_lib/constants';
import { Btn, Empty, Input, Load, Modal, Note, Panel, Tag } from '../_components/ui';
import SourceCard from '../_components/SourceCard';
import SourceForm from '../_components/SourceForm';

function Pick({ id, linked, onClose }) {
	const [q, setQ] = useState('');
	const s = useDeferredValue(q);
	const list = useCs(`sources${s ? `?q=${encodeURIComponent(s)}` : ''}`, { placeholderData: p => p });
	const act = useAct();
	return (
		<Modal open onClose={onClose} title="اختار من المكتبة">
			<Input data-first="" type="search" aria-label="دور" placeholder="دور في المصادر" value={q} onChange={e => setQ(e.target.value)} className="mb-3" />
			<Load q={list}>{rows => { const free = rows.filter(r => !linked.includes(r.id)); return free.length ? <ul className="space-y-2">{free.map(r => <li key={r.id}><button type="button" disabled={act.isPending} onClick={() => act.mutate({ path: `ideas/${id}/sources/${r.id}`, ok: 'اتربط' }, { onSuccess: onClose })} className="cs-card flex w-full items-center justify-between gap-3 p-3 text-start text-sm hover:bg-[var(--cs-tint)]"><span className="min-w-0"><b className="block truncate">{r.title}</b><span className="text-xs text-[var(--cs-soft)]">{SOURCE_KINDS[r.kind]}</span></span><Tag tone={r.status === 'reviewed' ? 'ok' : 'warn'}>{r.status === 'reviewed' ? 'متراجع' : 'لسه'}</Tag></button></li>)}</ul> : <Empty title="مفيش مصادر تانية" />; }}</Load>
		</Modal>
	);
}

export default function SourcesStep({ id, d, next }) {
	const [adding, setAdding] = useState(false);
	const [picking, setPicking] = useState(false);
	const ready = d.sources.length > 0 && d.sources.every(s => s.status === 'reviewed');
	const tools = <><Btn kind={d.sources.length ? 'plain' : 'main'} icon={Plus} onClick={() => setAdding(true)}>مصدر جديد</Btn><Btn icon={Library} onClick={() => setPicking(true)}>من المكتبة</Btn></>;
	return (
		<>
			{d.idea.source_hint && !ready && <Note>دور على: {d.idea.source_hint}</Note>}
			{d.sources.length ? <><div className="grid items-start gap-3 md:grid-cols-2">{d.sources.map(s => <SourceCard key={s.id} s={s} ideaId={id} />)}</div><div className="flex flex-wrap gap-2">{tools}</div></>
				: <Panel><Empty icon={BookMarked} title="اربط مصدر الأول" text="من غير مصدر متراجع النص مايتكتبش ومايتوافقش عليه." action={<div className="flex flex-wrap justify-center gap-2">{tools}</div>} /></Panel>}
			{ready && <Btn kind="main" className="w-full sm:w-auto" onClick={() => next('script')}>كمّل للنص<ArrowLeft className="size-4" aria-hidden /></Btn>}
			<SourceForm open={adding} onClose={() => setAdding(false)} ideaId={id} />
			{picking && <Pick id={id} linked={d.sources.map(s => s.id)} onClose={() => setPicking(false)} />}
		</>
	);
}

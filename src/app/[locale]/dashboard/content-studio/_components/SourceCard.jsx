'use client';

import { useState } from 'react';
import { CheckCircle2, ExternalLink, Pencil, Trash2, Undo2, Unlink } from 'lucide-react';
import { useAct } from '../_lib/api';
import { SOURCE_KINDS } from '../_lib/constants';
import { Btn, Confirm, IconBtn, Tag } from './ui';
import SourceForm, { Ayah } from './SourceForm';

/** Reviewing is a person's decision, so the button says exactly what they are confirming. */
export default function SourceCard({ s, ideaId, openIdea }) {
	const act = useAct();
	const [edit, setEdit] = useState(false);
	const [ask, setAsk] = useState(null);
	const ok = s.status === 'reviewed';
	const gaps = s.gaps || [];
	return (
		<article className="cs-card space-y-3 p-4">
			<header className="flex items-start justify-between gap-2">
				<div className="min-w-0"><h3 className="break-words text-sm font-bold leading-6">{s.title}</h3><div className="mt-1 flex flex-wrap gap-1.5"><Tag>{SOURCE_KINDS[s.kind]}</Tag><Tag tone={ok ? 'ok' : 'warn'}>{ok ? 'متراجع' : 'لسه'}</Tag></div></div>
				<div className="flex">
					{s.kind !== 'ayah' && <IconBtn label="عدّل" icon={Pencil} onClick={() => setEdit(true)} />}
					{ideaId ? <IconBtn label="فك الربط" icon={Unlink} onClick={() => act.mutate({ method: 'delete', path: `ideas/${ideaId}/sources/${s.id}` })} /> : <IconBtn label="امسح" icon={Trash2} disabled={s.ideas?.length > 0} onClick={() => setAsk({ title: 'تمسح المصدر ده؟', text: s.title, run: () => act.mutate({ method: 'delete', path: `sources/${s.id}`, ok: 'اتمسح' }) })} />}
				</div>
			</header>
			{s.kind === 'ayah' ? <Ayah source={s} /> : s.body && <p className="whitespace-pre-line break-words text-sm leading-7">{s.body}</p>}
			{s.kind !== 'ayah' && [s.narrator && `الراوي: ${s.narrator}`, s.reference && `المصدر: ${s.reference}`, s.grade && `الدرجة: ${s.grade}`].filter(Boolean).map(t => <p key={t} className="text-[13px] leading-6 text-[var(--cs-soft)]">{t}</p>)}
			{gaps.length > 0 && <p className="text-[13px] font-bold leading-6 text-[#8a5510] dark:text-[#f1cb90]">ناقص: {gaps.join('، ')}</p>}
			{s.ideas?.length > 0 && <p className="text-[13px] leading-6 text-[var(--cs-soft)]">مربوط بـ: {s.ideas.map((i, k) => <span key={i.id}>{k ? '، ' : ''}<button type="button" className="underline underline-offset-4" onClick={() => openIdea?.(i.id)}>{i.title}</button></span>)}</p>}
			<div className="flex flex-wrap items-center gap-2">
				{ok ? <Btn small kind="quiet" icon={Undo2} busy={act.isPending} onClick={() => act.mutate({ path: `sources/${s.id}/review`, body: { reviewed: false } })}>رجّعه "لسه"</Btn>
					: <Btn small kind="main" icon={CheckCircle2} busy={act.isPending} disabled={gaps.length > 0} onClick={() => act.mutate({ path: `sources/${s.id}/review`, body: { reviewed: true }, ok: 'اتعلّم متراجع' })}>راجعته وصحيح</Btn>}
				{s.url && <a href={s.url} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1.5 px-2 text-[13px] font-bold text-[var(--cs-olive)]"><ExternalLink className="size-4" aria-hidden />افتح الرابط</a>}
			</div>
			{edit && <SourceForm open source={s} onClose={() => setEdit(false)} />}
			<Confirm ask={ask} onClose={() => setAsk(null)} />
		</article>
	);
}

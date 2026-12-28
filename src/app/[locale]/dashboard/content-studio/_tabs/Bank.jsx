'use client';

import { useState } from 'react';
import { Copy, MessageCircleQuestion, Quote, Trash2 } from 'lucide-react';
import { copy, useAct, useCs } from '../_lib/api';
import { num } from '../_lib/constants';
import { Btn, Demo, Empty, IconBtn, Input, Load, Note, Panel, Segment, Tag } from '../_components/ui';

const STATUS = { new: ['جديد', 'info'], scholars: ['تتحول لأهل العلم', 'warn'], done: ['خلص', 'ok'] };

function Hooks({ open }) {
	const q = useCs('hooks');
	const [body, setBody] = useState('');
	const act = useAct();
	return (
		<Panel title="أحسن البدايات" hint="بتتجمع لوحدها من الفيديوهات المنشورة، والأعلى مشاهدة الأول.">
			<form className="mb-3 flex gap-2" onSubmit={e => { e.preventDefault(); act.mutate({ path: 'hooks', body: { body }, ok: 'اتضافت' }, { onSuccess: () => setBody('') }); }}><Input aria-label="بداية جديدة" placeholder="جملة عجبتك وعايز تفتكرها" value={body} maxLength={240} onChange={e => setBody(e.target.value)} /><Btn kind="main" type="submit" busy={act.isPending} disabled={!body.trim()}>ضيف</Btn></form>
			<Load q={q}>{l => l.length ? <ul className="divide-y divide-[var(--cs-line)]">{l.map(h => <li key={h.id || h.body} className="flex items-center gap-2 py-2.5"><div className="min-w-0 flex-1"><p className="text-sm font-bold leading-7">{h.body}</p><p className="text-xs text-[var(--cs-soft)]">{h.views !== null ? `${num(h.views)} مشاهدة` : 'لسه من غير نتيجة'}{h.completion !== null && h.completion !== undefined ? `، إكمال ${Math.round(h.completion)}%` : ''}{h.ideaId && <> من <button type="button" className="underline" onClick={() => open(h.ideaId)}>{h.title}</button></>} {h.demo && <Demo />}</p></div><IconBtn label="انسخ" icon={Copy} onClick={() => copy(h.body)} />{h.id && <IconBtn label="امسح" icon={Trash2} onClick={() => act.mutate({ method: 'delete', path: `hooks/${h.id}` })} />}</li>)}</ul> : <Empty icon={Quote} title="البنك فاضي" text="هيتملي بعد أول نشر، أو ضيف بداية بنفسك." />}</Load>
		</Panel>
	);
}
function Questions({ open }) {
	const q = useCs('questions');
	const [body, setBody] = useState('');
	const act = useAct();
	const set = (id, status) => act.mutate({ method: 'patch', path: `questions/${id}`, body: { status } });
	return (
		<Panel title="أسئلة المتابعين">
			<form className="mb-3 flex gap-2" onSubmit={e => { e.preventDefault(); act.mutate({ path: 'questions', body: { body }, ok: 'اتسجل' }, { onSuccess: () => setBody('') }); }}><Input aria-label="سؤال جديد" placeholder="اكتب أو ألصق السؤال" value={body} maxLength={1000} onChange={e => setBody(e.target.value)} /><Btn kind="main" type="submit" busy={act.isPending} disabled={!body.trim()}>سجّل</Btn></form>
			<Note className="mb-3">السؤال اللي فيه حكم شرعي بيتعلّم "تتحول لأهل العلم" ومابيتحولش لفيديو.</Note>
			<Load q={q}>{l => l.length ? <ul className="divide-y divide-[var(--cs-line)]">{l.map(x => <li key={x.id} className="space-y-2 py-3"><p className="whitespace-pre-line break-words text-sm leading-7">{x.body}</p><div className="flex flex-wrap items-center gap-2"><Tag tone={STATUS[x.status][1]}>{STATUS[x.status][0]}</Tag>{x.idea_id ? <Btn small onClick={() => open(x.idea_id)}>افتح الفكرة</Btn> : <>{x.status === 'new' && <Btn small busy={act.isPending && act.variables?.path === `questions/${x.id}/idea`} onClick={() => act.mutate({ path: `questions/${x.id}/idea`, ok: 'بقى فكرة' })}>حوّله لفكرة</Btn>}{x.status === 'scholars' ? <Btn small kind="quiet" onClick={() => set(x.id, 'new')}>مش محتاج فتوى</Btn> : x.status === 'new' && <Btn small kind="quiet" onClick={() => set(x.id, 'scholars')}>يتحول لأهل العلم</Btn>}{x.status !== 'done' ? <Btn small kind="quiet" onClick={() => set(x.id, 'done')}>خلص</Btn> : <Btn small kind="quiet" onClick={() => set(x.id, 'new')}>افتحه تاني</Btn>}</>}</div></li>)}</ul> : <Empty icon={MessageCircleQuestion} title="مفيش أسئلة لسه" />}</Load>
		</Panel>
	);
}
export default function Bank({ open }) {
	const [tab, setTab] = useState('hooks');
	return <><Segment label="القسم" value={tab} onChange={setTab} options={[['hooks', 'البدايات'], ['questions', 'الأسئلة']]} />{tab === 'hooks' ? <Hooks open={open} /> : <Questions open={open} />}</>;
}

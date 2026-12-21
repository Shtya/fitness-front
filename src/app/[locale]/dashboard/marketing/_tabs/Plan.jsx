'use client';

import { useState } from 'react';
import { CheckSquare, Copy, Download, History, Pencil, RefreshCw, Sparkles, Square } from 'lucide-react';
import { copy, dateTime, day, download, useAct, useMkt } from '../_lib/api';
import { Area, Btn, Empty, Field, Input, JobSteps, Load, Modal, Note, Panel, Tag } from '../_components/ui';

const LIST = v => <ul className="list-disc space-y-1 ps-5">{v.map((x, i) => <li key={i}>{x}</li>)}</ul>;
/** How each part is shown, and which of its values are typed in the editor. */
const PARTS = {
	summary: ['الخلاصة', v => <p>{v}</p>],
	persona: ['شخصية العميل', v => <div className="space-y-3"><p><strong>{v.label}.</strong> {v.who}</p><div className="grid gap-4 sm:grid-cols-3">{[['بيضايقه', v.pains], ['عايز', v.wants], ['بيتردد عشان', v.objections]].map(([t, l]) => <div key={t}><h4 className="mb-1 font-semibold">{t}</h4>{LIST(l)}</div>)}</div></div>],
	promise: ['الوعد الأساسي', v => <p className="text-lg font-medium">{v}</p>],
	offer: ['العرض', v => <div className="space-y-2"><p className="font-semibold">{v.headline}</p>{LIST(v.includes)}<p>الخطوة: {v.next_step}</p></div>],
	channels: ['القنوات', v => <div className="grid gap-5 sm:grid-cols-2">{[['نبدأ بـ', v.chosen], ['نأجل', v.later]].map(([t, l]) => <div key={t}><h4 className="mb-1 font-semibold">{t}</h4><ul className="space-y-2">{l.map(x => <li key={x.name}><strong>{x.name}</strong><span className="block text-muted-foreground">{x.why}</span></li>)}</ul></div>)}</div>],
	funnel: ['المسار', v => <ol className="space-y-2">{v.map((x, i) => <li key={i} className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">{i + 1}</span><span><strong>{x.stage}:</strong> {x.what} <span className="text-muted-foreground">(بنقيس: {x.metric})</span></span></li>)}</ol>],
	budget: ['توزيع الميزانية', v => <div className="space-y-3"><p>{v.note}</p>{v.split.map(x => <div key={x.name}><div className="flex justify-between gap-3"><span className="font-medium">{x.name}</span><span className="tabular-nums">{x.pct}%</span></div><div className="my-1 h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-[var(--color-primary-600)]" style={{ width: `${Math.min(100, x.pct)}%` }} /></div><p className="text-muted-foreground">{x.why}</p></div>)}</div>],
	target: ['الرقم المستهدف', v => <div><p><strong>{v.metric}:</strong> {v.value}</p><p className="text-muted-foreground">الافتراض: {v.assumption}</p></div>],
};
const NAMES = { label: 'الاسم', who: 'مين هو', pains: 'بيضايقه', wants: 'عايز', objections: 'بيتردد عشان', headline: 'العنوان', includes: 'فيه إيه', next_step: 'الخطوة الجاية', chosen: 'نبدأ بـ', later: 'نأجل', name: 'الاسم', why: 'ليه', stage: 'المرحلة', what: 'بيحصل إيه', metric: 'بنقيس إيه', note: 'ملاحظة', split: 'التوزيع', pct: 'النسبة %', value: 'الرقم', assumption: 'الافتراض' };

/** Edits any part by its own shape: text, a list of lines, or a list of small cards. */
function Editor({ value, onChange, name }) {
	// Decided once: swapping the box while someone types would lose their place.
	const [long] = useState(() => typeof value === 'string' && (value.length > 60 || !name));
	if (typeof value === 'number') return <Field label={NAMES[name] || name}>{id => <Input id={id} type="number" min={0} max={100} value={value} onChange={e => onChange(Number(e.target.value))} />}</Field>;
	if (typeof value === 'string') return <Field label={NAMES[name] || 'النص'}>{id => (long ? <Area id={id} value={value} onChange={e => onChange(e.target.value)} /> : <Input id={id} value={value} onChange={e => onChange(e.target.value)} />)}</Field>;
	if (Array.isArray(value) && value.every(x => typeof x === 'string')) return <Field label={NAMES[name] || name} hint="كل سطر لوحده">{id => <Area id={id} value={value.join('\n')} onChange={e => onChange(e.target.value.split('\n'))} />}</Field>;
	if (Array.isArray(value))
		return (
			<fieldset className="space-y-3">
				{name && <legend className="mb-1 text-sm font-semibold">{NAMES[name] || name}</legend>}
				{value.map((x, i) => (
					<div key={i} className="space-y-3 rounded-lg border p-3">
						<Editor value={x} onChange={v => onChange(value.map((y, j) => (j === i ? v : y)))} />
						<Btn small kind="quiet" onClick={() => onChange(value.filter((_, j) => j !== i))}>شيل ده</Btn>
					</div>
				))}
				{value.length > 0 && <Btn small onClick={() => onChange([...value, Object.fromEntries(Object.entries(value[0]).map(([k, v]) => [k, typeof v === 'number' ? 0 : '']))])}>زوّد واحد</Btn>}
			</fieldset>
		);
	return <div className="space-y-3">{Object.entries(value).map(([k, v]) => <Editor key={k} name={k} value={v} onChange={x => onChange({ ...value, [k]: x })} />)}</div>;
}
/** Empty lines typed in a list are dropped only when saving, so typing stays natural. */
const tidy = v => (Array.isArray(v) ? v.map(tidy).filter(x => x !== '') : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tidy(x)])) : typeof v === 'string' ? v.trim() : v);

function asText(content, plain = '') {
	const walk = (v, depth) => (Array.isArray(v) ? v.map(x => walk(x, depth)).join('\n') : v && typeof v === 'object' ? Object.entries(v).map(([k, x]) => (typeof x === 'object' ? `${NAMES[k] || k}:\n${walk(x, depth + 1)}` : `${NAMES[k] || k}: ${x}`)).join('\n') : `- ${v}`);
	return Object.entries(PARTS).map(([k, [title]]) => `${title}\n${typeof content[k] === 'string' ? content[k] : walk(content[k], 0)}`).join('\n\n') + plain;
}

export default function Plan({ o, go, job }) {
	const q = useMkt('strategy');
	const tasks = useMkt('tasks');
	const act = useAct();
	const [edit, setEdit] = useState(null);
	const [old, setOld] = useState(false);
	const running = job('strategy')?.status === 'running';
	const blocked = !o.project.isDemo && (!o.aiConfigured || o.project.missing.length > 0);
	const generate = part => act.mutate({ path: 'strategy/generate', body: part ? { part } : {} });

	return (
		<Load q={q}>
			{({ current, versions }) => (
				<>
					<JobSteps job={job('strategy')} />
					{!current ? (
						<Panel>
							<Empty
								title="لسه مفيش خطة"
								text={o.project.missing.length ? 'كمّل بيانات مشروعك الأول، عشان الخطة تطلع على مقاسك.' : !o.aiConfigured ? 'كتابة الخطة محتاجة مفتاح Claude على السيرفر. حط ANTHROPIC_API_KEY في ملف .env بتاع الـ backend، وشغّل السيرفر تاني.' : 'هنقرا مشروعك والبحث، ونكتبلك خطة 30 يوم. بتاخد كام دقيقة.'}
								action={o.project.missing.length ? <Btn kind="main" onClick={() => go('project')}>كمّل البيانات</Btn> : <Btn kind="main" icon={Sparkles} busy={running || act.isPending} disabled={blocked} onClick={() => generate()}>اعمل الخطة</Btn>}
							/>
						</Panel>
					) : (
						<>
							<div className="flex flex-wrap items-center justify-between gap-2">
								<p className="text-sm text-muted-foreground">نسخة {current.version}، {dateTime(current.created_at)}</p>
								<div className="flex flex-wrap gap-2">
									<Btn small icon={History} onClick={() => setOld(true)}>كل النسخ ({versions.length})</Btn>
									<Btn small icon={Copy} onClick={() => copy(asText(current.content))}>نسخ</Btn>
									<Btn small icon={Download} onClick={() => download('الخطة.txt', asText(current.content, `\n\nخطة 30 يوم\n${current.content.plan.map(p => `يوم ${p.day}: ${p.title}. ${p.detail}`).join('\n')}`))}>تصدير</Btn>
									<Btn small icon={RefreshCw} busy={running} disabled={blocked} onClick={() => generate()}>خطة جديدة كاملة</Btn>
								</div>
							</div>
							{Object.entries(PARTS).map(([key, [title, render]]) => (
								<Panel key={key} title={title} actions={<><Btn small kind="quiet" icon={Pencil} onClick={() => setEdit({ part: key, value: current.content[key] })}>عدّل</Btn><Btn small kind="quiet" icon={RefreshCw} disabled={running || blocked} onClick={() => generate(key)}>اكتبه تاني</Btn></>}>
									<div className="text-sm leading-7">{render(current.content[key])}</div>
								</Panel>
							))}
							<Panel title="خطة 30 يوم" hint="مهمة صغيرة كل يوم. اللي معاده جه بيظهر في الرئيسية." actions={<Btn small kind="quiet" icon={RefreshCw} disabled={running || blocked} onClick={() => generate('plan')}>اكتبها تاني</Btn>}>
								<Load q={tasks}>
									{list => (
										<ul className="grid gap-x-6 md:grid-cols-2">
											{list.map(t => (
												<li key={t.id} className="flex items-start gap-2 border-b py-2">
													<button type="button" role="checkbox" aria-checked={Boolean(t.done_at)} aria-label={t.title} onClick={() => act.mutate({ method: 'patch', path: `tasks/${t.id}`, body: { done: !t.done_at } })} className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-muted">{t.done_at ? <CheckSquare className="size-5 text-emerald-600" /> : <Square className="size-5 text-muted-foreground" />}</button>
													<button type="button" onClick={() => go(t.tab)} className="min-w-0 flex-1 rounded-lg py-1.5 text-start text-sm leading-6 hover:underline">
														<span className={t.done_at ? 'text-muted-foreground line-through' : 'font-medium'}>{t.title}</span>
														<span className="block text-muted-foreground">{day(t.due_on)}{t.due_on === o.today ? ' (النهارده)' : ''}. {t.detail}</span>
													</button>
												</li>
											))}
										</ul>
									)}
								</Load>
							</Panel>
						</>
					)}
					<Modal wide open={Boolean(edit)} onClose={() => setEdit(null)} title={`تعديل: ${edit ? PARTS[edit.part][0] : ''}`} description="التعديل بيتحفظ كنسخة جديدة، والقديمة بتفضل موجودة.">
						{edit && <div className="space-y-4"><Editor value={edit.value} onChange={value => setEdit({ ...edit, value })} /><div className="flex justify-end gap-2"><Btn onClick={() => setEdit(null)}>إلغاء</Btn><Btn kind="main" busy={act.isPending} onClick={() => act.mutate({ method: 'put', path: 'strategy', body: { part: edit.part, value: tidy(edit.value) }, success: 'اتحفظت نسخة جديدة' }, { onSuccess: () => setEdit(null) })}>احفظ</Btn></div></div>}
					</Modal>
					<Modal open={old} onClose={() => setOld(false)} title="كل النسخ" description="الرجوع لنسخة بيعمل نسخة جديدة منها. مفيش حاجة بتضيع.">
						<ul className="divide-y">{versions.map(v => <li key={v.id} className="flex items-center justify-between gap-3 py-2.5 text-sm"><span><strong>نسخة {v.version}</strong> {v.note}<span className="block text-muted-foreground">{dateTime(v.created_at)}</span></span>{v.is_current ? <Tag tone="ok">الحالية</Tag> : <Btn small busy={act.isPending} onClick={() => act.mutate({ path: `strategy/${v.id}/restore`, success: 'رجعنا للنسخة دي' }, { onSuccess: () => setOld(false) })}>ارجع لها</Btn>}</li>)}</ul>
						<Note>الرجوع بيبدأ خطة الـ30 يوم من النهارده.</Note>
					</Modal>
				</>
			)}
		</Load>
	);
}

'use client';

import { useState } from 'react';
import { CheckSquare, Copy, Download, FileText, History, Pencil, RefreshCw, Sparkles, Square } from 'lucide-react';
import { copy, dateTime, day, download, useAct, useMkt } from '../_lib/api';
import { L } from '../_lib/i18n';
import { tabs } from '../_data/tabs';
import { Area, Btn, Empty, Field, Input, JobSteps, Load, Modal, Note, Panel, Pick, Tag } from '../_components/ui';

const LIST = v => <ul className="list-disc space-y-1 ps-5">{v.map((x, i) => <li key={i}>{x}</li>)}</ul>;
/** How each part is shown. */
const parts = () => ({
	summary: [L('الخلاصة', 'Summary'), v => <p>{v}</p>],
	persona: [L('شخصية العميل', 'Customer persona'), v => <div className="space-y-3"><p><strong>{v.label}.</strong> {v.who}</p><div className="grid gap-4 sm:grid-cols-3">{[[L('بيضايقه', 'Pains'), v.pains], [L('عايز', 'Wants'), v.wants], [L('بيتردد عشان', 'Hesitates because'), v.objections]].map(([t, l]) => <div key={t}><h4 className="mb-1 font-semibold">{t}</h4>{LIST(l)}</div>)}</div></div>],
	promise: [L('الوعد الأساسي', 'Core promise'), v => <p className="text-lg font-medium">{v}</p>],
	offer: [L('العرض', 'Offer'), v => <div className="space-y-2"><p className="font-semibold">{v.headline}</p>{LIST(v.includes)}<p>{L('الخطوة:', 'Next step:')} {v.next_step}</p></div>],
	channels: [L('القنوات', 'Channels'), v => <div className="grid gap-5 sm:grid-cols-2">{[[L('نبدأ بـ', 'Start with'), v.chosen], [L('نأجل', 'Later'), v.later]].map(([t, l]) => <div key={t}><h4 className="mb-1 font-semibold">{t}</h4><ul className="space-y-2">{l.map((x, i) => <li key={i}><strong>{x.name}</strong><span className="block text-muted-foreground">{x.why}</span></li>)}</ul></div>)}</div>],
	funnel: [L('المسار', 'Funnel'), v => <ol className="space-y-2">{v.map((x, i) => <li key={i} className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">{i + 1}</span><span><strong>{x.stage}:</strong> {x.what} <span className="text-muted-foreground">({L('بنقيس:', 'measured by:')} {x.metric})</span></span></li>)}</ol>],
	budget: [L('توزيع الميزانية', 'Budget split'), v => <div className="space-y-3"><p>{v.note}</p>{v.split.map((x, i) => <div key={i}><div className="flex justify-between gap-3"><span className="font-medium">{x.name}</span><span className="tabular-nums">{x.pct}%</span></div><div className="my-1 h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-[var(--color-primary-600)]" style={{ width: `${Math.min(100, x.pct)}%` }} /></div><p className="text-muted-foreground">{x.why}</p></div>)}</div>],
	target: [L('الرقم المستهدف', 'Target'), v => <div><p><strong>{v.metric}:</strong> {v.value}</p><p className="text-muted-foreground">{L('الافتراض:', 'Assumption:')} {v.assumption}</p></div>],
});
const names = () => ({ label: L('الاسم', 'Name'), who: L('مين هو', 'Who they are'), pains: L('بيضايقه', 'Pains'), wants: L('عايز', 'Wants'), objections: L('بيتردد عشان', 'Hesitates because'), headline: L('العنوان', 'Headline'), includes: L('فيه إيه', 'Includes'), next_step: L('الخطوة الجاية', 'Next step'), chosen: L('نبدأ بـ', 'Start with'), later: L('نأجل', 'Later'), name: L('الاسم', 'Name'), why: L('ليه', 'Why'), stage: L('المرحلة', 'Stage'), what: L('بيحصل إيه', 'What happens'), metric: L('بنقيس إيه', 'What we measure'), note: L('ملاحظة', 'Note'), split: L('التوزيع', 'Split'), pct: L('النسبة %', 'Share %'), value: L('الرقم', 'Value'), assumption: L('الافتراض', 'Assumption'), day: L('اليوم', 'Day'), title: L('العنوان', 'Title'), detail: L('التفاصيل', 'Details'), tab: L('التبويب', 'Tab') });

/** Edits any part by its own shape: text, a list of lines, or a list of small cards. */
function Editor({ value, onChange, name }) {
	const NAMES = names();
	// Decided once: swapping the box while someone types would lose their place.
	const [long] = useState(() => typeof value === 'string' && (value.length > 60 || !name));
	if (name === 'tab') return <Field label={NAMES.tab}>{id => <Pick id={id} value={value} onChange={onChange} options={tabs().map(t => [t.id, t.name])} />}</Field>;
	if (typeof value === 'number') return <Field label={NAMES[name] || name}>{id => <Input id={id} type="number" min={0} max={100} value={value} onChange={e => onChange(Number(e.target.value))} />}</Field>;
	if (typeof value === 'string') return <Field label={NAMES[name] || L('النص', 'Text')}>{id => (long ? <Area id={id} value={value} onChange={e => onChange(e.target.value)} /> : <Input id={id} value={value} onChange={e => onChange(e.target.value)} />)}</Field>;
	if (Array.isArray(value) && value.every(x => typeof x === 'string')) return <Field label={NAMES[name] || name} hint={L('كل سطر لوحده', 'One per line')}>{id => <Area id={id} value={value.join('\n')} onChange={e => onChange(e.target.value.split('\n'))} />}</Field>;
	if (Array.isArray(value))
		return (
			<fieldset className="space-y-3">
				{name && <legend className="mb-1 text-sm font-semibold">{NAMES[name] || name}</legend>}
				{value.map((x, i) => (
					<div key={i} className="space-y-3 rounded-xl border p-3">
						<Editor value={x} onChange={v => onChange(value.map((y, j) => (j === i ? v : y)))} />
						<Btn small kind="quiet" onClick={() => onChange(value.filter((_, j) => j !== i))}>{L('شيل ده', 'Remove')}</Btn>
					</div>
				))}
				{value.length > 0 && <Btn small onClick={() => onChange([...value, Object.fromEntries(Object.entries(value[0]).map(([k, v]) => [k, typeof v === 'number' ? 0 : '']))])}>{L('زوّد واحد', 'Add one')}</Btn>}
			</fieldset>
		);
	return <div className="space-y-3">{Object.entries(value).map(([k, v]) => <Editor key={k} name={k} value={v} onChange={x => onChange({ ...value, [k]: x })} />)}</div>;
}
/** Empty lines typed in a list are dropped only when saving, so typing stays natural. */
const tidy = v => (Array.isArray(v) ? v.map(tidy).filter(x => x !== '') : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tidy(x)])) : typeof v === 'string' ? v.trim() : v);

function asText(content, plain = '') {
	const NAMES = names();
	const walk = (v, depth) => (Array.isArray(v) ? v.map(x => walk(x, depth)).join('\n') : v && typeof v === 'object' ? Object.entries(v).map(([k, x]) => (typeof x === 'object' ? `${NAMES[k] || k}:\n${walk(x, depth + 1)}` : `${NAMES[k] || k}: ${x}`)).join('\n') : `- ${v}`);
	return Object.entries(parts()).map(([k, [title]]) => `${title}\n${typeof content[k] === 'string' ? content[k] : walk(content[k], 0)}`).join('\n\n') + plain;
}

export default function Plan({ o, go, job }) {
	const q = useMkt('strategy');
	const tasks = useMkt('tasks');
	const act = useAct();
	const PARTS = parts();
	const [edit, setEdit] = useState(null);
	const [old, setOld] = useState(false);
	const running = job('strategy')?.status === 'running';
	// The assistant writes plans; without it the plan starts from a template you fill in.
	const ai = o.project.isDemo || o.aiConfigured;
	const missing = !o.project.isDemo && o.project.missing.length > 0;
	const generate = part => act.mutate({ path: 'strategy/generate', body: part ? { part } : {} });
	const template = () => act.mutate({ path: 'strategy/template', success: L('القالب جاهز. عدّل كل جزء على مقاس مشروعك.', 'The template is ready. Edit each part to fit your project.') });

	return (
		<Load q={q}>
			{({ current, versions }) => (
				<>
					<JobSteps job={job('strategy')} />
					{!current ? (
						<Panel>
							<Empty
								title={L('لسه مفيش خطة', 'No plan yet')}
								text={missing ? L('كمّل بيانات مشروعك الأول، عشان الخطة تطلع على مقاسك.', 'Finish your project details first, so the plan fits you.') : ai ? L('هنقرا مشروعك والبحث، ونكتبلك خطة 30 يوم. بتاخد كام دقيقة.', 'We read your project and research and write a 30-day plan. It takes a few minutes.') : L('ابدأ من قالب جاهز فيه خطة 30 يوم للمبتدئين، وبعدها عدّل كل جزء على مقاس مشروعك.', 'Start from a ready template with a 30-day plan for beginners, then edit each part to fit your project.')}
								action={missing ? <Btn kind="main" onClick={() => go('project')}>{L('كمّل البيانات', 'Finish the details')}</Btn> : ai ? <Btn kind="main" icon={Sparkles} busy={running || act.isPending} onClick={() => generate()}>{L('اعمل الخطة', 'Write the plan')}</Btn> : <Btn kind="main" icon={FileText} busy={act.isPending} onClick={template}>{L('ابدأ من القالب', 'Start from the template')}</Btn>}
							/>
						</Panel>
					) : (
						<>
							<div className="flex flex-wrap items-center justify-between gap-2">
								<p className="text-sm text-muted-foreground">{L(`نسخة ${current.version}`, `Version ${current.version}`)}{L('، ', ', ')}{dateTime(current.created_at)}</p>
								<div className="flex flex-wrap gap-2">
									<Btn small icon={History} onClick={() => setOld(true)}>{L('كل النسخ', 'All versions')} ({versions.length})</Btn>
									<Btn small icon={Copy} onClick={() => copy(asText(current.content))}>{L('نسخ', 'Copy')}</Btn>
									<Btn small icon={Download} onClick={() => download(L('الخطة.txt', 'plan.txt'), asText(current.content, `\n\n${L('خطة 30 يوم', '30-day plan')}\n${current.content.plan.map(p => `${L('يوم', 'Day')} ${p.day}: ${p.title}. ${p.detail}`).join('\n')}`))}>{L('تصدير', 'Export')}</Btn>
									{ai && <Btn small icon={RefreshCw} busy={running} disabled={missing} onClick={() => generate()}>{L('خطة جديدة كاملة', 'A whole new plan')}</Btn>}
								</div>
							</div>
							{Object.entries(PARTS).map(([key, [title, render]]) => (
								<Panel key={key} title={title} actions={<><Btn small kind="quiet" icon={Pencil} onClick={() => setEdit({ part: key, value: current.content[key] })}>{L('عدّل', 'Edit')}</Btn>{ai && <Btn small kind="quiet" icon={RefreshCw} disabled={running || missing} onClick={() => generate(key)}>{L('اكتبه تاني', 'Rewrite')}</Btn>}</>}>
									<div className="text-sm leading-7">{render(current.content[key])}</div>
								</Panel>
							))}
							<Panel title={L('خطة 30 يوم', '30-day plan')} hint={L('مهمة صغيرة كل يوم. اللي معاده جه بيظهر في الرئيسية.', 'A small task every day. The ones that are due show on the Overview.')} actions={<>{<Btn small kind="quiet" icon={Pencil} onClick={() => setEdit({ part: 'plan', value: current.content.plan })}>{L('عدّل', 'Edit')}</Btn>}{ai && <Btn small kind="quiet" icon={RefreshCw} disabled={running || missing} onClick={() => generate('plan')}>{L('اكتبها تاني', 'Rewrite')}</Btn>}</>}>
								<Load q={tasks}>
									{list => (
										<ul className="grid gap-x-6 md:grid-cols-2">
											{list.map(t => (
												<li key={t.id} className="flex items-start gap-2 border-b py-2">
													<button type="button" role="checkbox" aria-checked={Boolean(t.done_at)} aria-label={t.title} onClick={() => act.mutate({ method: 'patch', path: `tasks/${t.id}`, body: { done: !t.done_at } })} className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-muted">{t.done_at ? <CheckSquare className="size-5 text-emerald-600" /> : <Square className="size-5 text-muted-foreground" />}</button>
													<button type="button" onClick={() => go(t.tab)} className="min-w-0 flex-1 rounded-lg py-1.5 text-start text-sm leading-6 hover:underline">
														<span className={t.done_at ? 'text-muted-foreground line-through' : 'font-medium'}>{t.title}</span>
														<span className="block text-muted-foreground">{day(t.due_on)}{t.due_on === o.today ? L(' (النهارده)', ' (today)') : ''}. {t.detail}</span>
													</button>
												</li>
											))}
										</ul>
									)}
								</Load>
							</Panel>
						</>
					)}
					<Modal wide open={Boolean(edit)} onClose={() => setEdit(null)} title={`${L('تعديل', 'Edit')}: ${edit ? (PARTS[edit.part]?.[0] || L('خطة 30 يوم', '30-day plan')) : ''}`} description={L('التعديل بيتحفظ كنسخة جديدة، والقديمة بتفضل موجودة.', 'Your edit is saved as a new version; the old one stays.')}>
						{edit && <div className="space-y-4"><Editor value={edit.value} onChange={value => setEdit({ ...edit, value })} /><div className="flex justify-end gap-2"><Btn onClick={() => setEdit(null)}>{L('إلغاء', 'Cancel')}</Btn><Btn kind="main" busy={act.isPending} onClick={() => act.mutate({ method: 'put', path: 'strategy', body: { part: edit.part, value: tidy(edit.value) }, success: L('اتحفظت نسخة جديدة', 'Saved as a new version') }, { onSuccess: () => setEdit(null) })}>{L('احفظ', 'Save')}</Btn></div></div>}
					</Modal>
					<Modal open={old} onClose={() => setOld(false)} title={L('كل النسخ', 'All versions')} description={L('الرجوع لنسخة بيعمل نسخة جديدة منها. مفيش حاجة بتضيع.', 'Going back to a version makes a new copy of it. Nothing is lost.')}>
						<ul className="divide-y">{versions.map(v => <li key={v.id} className="flex items-center justify-between gap-3 py-2.5 text-sm"><span><strong>{L(`نسخة ${v.version}`, `Version ${v.version}`)}</strong> {v.note}<span className="block text-muted-foreground">{dateTime(v.created_at)}</span></span>{v.is_current ? <Tag tone="ok">{L('الحالية', 'Current')}</Tag> : <Btn small busy={act.isPending} onClick={() => act.mutate({ path: `strategy/${v.id}/restore`, success: L('رجعنا للنسخة دي', 'Restored this version') }, { onSuccess: () => setOld(false) })}>{L('ارجع لها', 'Restore')}</Btn>}</li>)}</ul>
						<Note>{L('الرجوع بيبدأ خطة الـ30 يوم من النهارده.', 'Restoring starts the 30-day plan from today.')}</Note>
					</Modal>
				</>
			)}
		</Load>
	);
}

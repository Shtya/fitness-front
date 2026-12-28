'use client';

import { useRef, useState } from 'react';
import { BarChart3, Download, FileUp, RefreshCw, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { saveFile, useAct, useCs } from '../_lib/api';
import { dayShort, num, PLATFORMS, SHORT } from '../_lib/constants';
import { Bar, Btn, Demo, Empty, Field, Input, Load, Modal, Note, Panel, Select, Tag } from '../_components/ui';

const FIELDS = [['views', 'مشاهدات'], ['completion', 'نسبة الإكمال %'], ['saves', 'حفظ'], ['shares', 'مشاركة'], ['comments', 'تعليقات'], ['followers', 'متابعين جدد'], ['likes', 'إعجاب']];
const GROUPS = [['category', 'النوع'], ['series', 'السلسلة'], ['hook', 'البداية'], ['length', 'المدة'], ['time', 'ميعاد النشر'], ['platform', 'المنصة']];

function Numbers({ p, onClose }) {
	const [f, set] = useState(Object.fromEntries(FIELDS.map(([k]) => [k, p[k] ?? ''])));
	const act = useAct();
	return <Modal open onClose={onClose} title={p.title} hint={`أرقام ${PLATFORMS[p.platform]} لحد النهارده. سيب اللي مش عارفه فاضي.`}><form onSubmit={e => { e.preventDefault(); act.mutate({ path: `posts/${p.id}/metrics`, body: Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '').map(([k, v]) => [k, Number(v)])), ok: 'اتحفظت الأرقام' }, { onSuccess: onClose }); }}><div className="grid grid-cols-2 gap-3">{FIELDS.map(([k, t]) => <Field key={k} label={t}>{id => <Input id={id} type="number" inputMode="numeric" min={0} max={k === 'completion' ? 100 : undefined} step="any" value={f[k]} onChange={e => set({ ...f, [k]: e.target.value })} />}</Field>)}</div><Btn kind="main" type="submit" busy={act.isPending} className="mt-4 w-full">احفظ</Btn></form></Modal>;
}

export default function Results({ open, go }) {
	const r = useCs('performance');
	const reports = useCs('reports');
	const [by, setBy] = useState('category');
	const [edit, setEdit] = useState(null);
	const [issues, setIssues] = useState([]);
	const file = useRef(null);
	const act = useAct();
	const load = async f => { if (f) act.mutate({ path: 'performance/csv', body: { csv: await f.text() } }, { onSuccess: d => { toast.success(`اتسجل ${d.saved} سطر`); setIssues(d.errors); } }); };
	const derive = (p, kind) => act.mutate({ path: `ideas/${p.idea_id}/derive`, body: { kind }, ok: 'اتعملت فكرة جديدة' }, { onSuccess: d => go('ideas', d.idea.id) });
	return (
		<Load q={r}>
			{d => {
				const rows = d.compare[by], max = Math.max(1, ...rows.map(x => x.views));
				const last = reports.data?.[0];
				return (
					<>
						{d.demo && <Note tone="gold">كل المنشور لحد دلوقتي تجريبي. أول ما ينزل فيديو حقيقي هنحسب الحقيقي بس.</Note>}
						<Panel title="تقرير الأسبوع" actions={<Btn small icon={Sparkles} busy={act.isPending && act.variables?.path === 'reports'} onClick={() => act.mutate({ path: 'reports', ok: 'التقرير جاهز' })}>اعمل تقرير دلوقتي</Btn>}>
							{!last ? <p className="text-sm text-[var(--cs-soft)]">بيتعمل لوحده أول كل أسبوع.</p> : (
								<div className="space-y-3 text-sm leading-7"><p>من {dayShort(last.body.from)} لـ{dayShort(last.body.to)}: نزل <b>{last.body.published}</b>، وجابوا <b>{num(last.body.views)}</b> مشاهدة.</p>
									{last.body.note && <Note>{last.body.note}</Note>}
									{last.body.good.length > 0 && <div><b>نجح</b><ul className="list-disc ps-5">{last.body.good.map(x => <li key={x}>{x}</li>)}</ul></div>}
									{last.body.bad.length > 0 && <div><b>ماينفعش</b><ul className="list-disc ps-5">{last.body.bad.map(x => <li key={x}>{x}</li>)}</ul></div>}
									{last.body.ideas.length > 0 && <div><b>أفكار من النتائج</b> {last.body.demo && <Demo />}<ul className="mt-1 space-y-2">{last.body.ideas.map(i => <li key={i.title} className="flex flex-wrap items-center gap-2 rounded-xl bg-[var(--cs-tint)] p-3"><span className="min-w-0 flex-1 basis-48"><b>{i.title}</b><span className="block text-[13px] text-[var(--cs-soft)]">{i.why}</span></span><Btn small onClick={() => act.mutate({ path: 'ideas', body: { title: i.title, category: i.category, description: i.why }, ok: 'دخلت البنك' })}>ضيفها</Btn></li>)}</ul></div>}
								</div>
							)}
						</Panel>
						<Panel title="إيه بيفرق؟" actions={<Select aria-label="قارن حسب" className="w-40" value={by} onChange={e => setBy(e.target.value)} options={GROUPS} />}>
							{!d.compare.enough && <Note className="mb-3">البيانات قليلة: عندنا أرقام {d.compare.measured} بوست من {d.compare.needed} على الأقل. ماتاخدش قرار من المقارنة دي لسه.</Note>}
							{rows.length ? <ul className="space-y-4">{rows.map(x => <li key={x.title}><div className="mb-1.5 flex flex-wrap justify-between gap-x-3 text-[13px]"><span className="min-w-0 break-words font-bold">{x.title}</span><span className="text-[var(--cs-soft)]">{num(x.views)} مشاهدة، {x.posts} بوست{x.completion !== null ? `، إكمال ${x.completion}%` : ''}{!x.enough && '، عينة صغيرة'}</span></div><Bar value={x.views} max={max} color={x.enough ? undefined : 'var(--cs-gold)'} label={`${x.title}: ${x.views} مشاهدة`} /></li>)}</ul> : <p className="text-sm text-[var(--cs-soft)]">مفيش أرقام لسه.</p>}
							<p className="mt-3 text-xs text-[var(--cs-soft)]">الرقم هو المشاهدات في النص (الوسيط)، عشان فيديو واحد طاير مايخدعكش.</p>
						</Panel>
						<Panel title="كل بوست" hint={d.live ? 'الأرقام المتاحة بتيجي من Buffer كل يوم. الباقي بإيدك.' : 'Buffer مش متوصل، فالأرقام بإيدك أو بملف CSV.'} actions={<>{d.live && <Btn small icon={RefreshCw} busy={act.isPending && act.variables?.path === 'performance/sync'} onClick={() => act.mutate({ path: 'performance/sync', ok: 'اتحدثت' })}>حدّث</Btn>}<Btn small icon={Download} disabled={!d.posts.length} onClick={() => saveFile('performance/csv', 'content-studio-metrics.csv')}>نزّل CSV</Btn><input ref={file} type="file" accept=".csv,text/csv" className="sr-only" tabIndex={-1} aria-label="ملف CSV" onChange={e => { load(e.target.files[0]); e.target.value = ''; }} /><Btn small icon={FileUp} disabled={!d.posts.length} onClick={() => file.current.click()}>ارفعه بعد ما تملاه</Btn></>}>
							{issues.length > 0 && <Note tone="warn" className="mb-3">{issues.map(x => <span key={x} className="block">{x}</span>)}</Note>}
							{d.posts.length ? <ul className="divide-y divide-[var(--cs-line)]">{d.posts.map(p => (
								<li key={p.id} className="space-y-2 py-3">
									<div className="flex flex-wrap items-center gap-x-3 gap-y-1"><button type="button" onClick={() => open(p.idea_id)} className="min-w-0 flex-1 basis-52 text-start text-sm font-bold underline-offset-4 hover:underline">{p.title}</button><span className="text-xs text-[var(--cs-soft)]">{PLATFORMS[p.platform]}، {SHORT[p.category]}، {dayShort(p.published_at)}</span>{p.demo && <Demo />}</div>
									<p className="text-[13px] leading-6">{FIELDS.filter(([k]) => p[k] !== null && p[k] !== undefined).map(([k, t]) => `${t} ${num(p[k])}`).join('، ') || 'لسه من غير أرقام'}{p.origin && <Tag className="ms-2">{{ buffer: 'آلي', manual: 'يدوي', csv: 'CSV' }[p.origin]}</Tag>}</p>
									<div className="flex flex-wrap gap-2"><Btn small onClick={() => setEdit(p)}>سجّل الأرقام</Btn><Btn small kind="quiet" disabled={act.isPending} onClick={() => derive(p, 'part2')}>اعمل جزء تاني</Btn><Btn small kind="quiet" disabled={act.isPending} onClick={() => derive(p, 'new_hook')}>نسخة ببداية مختلفة</Btn></div>
								</li>
							))}</ul> : <Empty icon={BarChart3} title="لسه مفيش حاجة منشورة" text="الأرقام هتظهر هنا بعد أول نشر." />}
						</Panel>
						{edit && <Numbers p={edit} onClose={() => setEdit(null)} />}
					</>
				);
			}}
		</Load>
	);
}

'use client';

import { useState } from 'react';
import { Copy, Download, Plus, Send, Sparkles, Trash2 } from 'lucide-react';
import { copy, dateTime, download, useAct, useMkt } from '../_lib/api';
import { Area, Btn, Choices, Confirm, Empty, Field, Input, JobSteps, Load, Modal, Note, Panel, Pick, Tag } from '../_components/ui';

const KINDS = [['ad_copy', 'نص إعلان'], ['post', 'بوست'], ['video_script', 'سكريبت فيديو'], ['image_brief', 'وصف صورة'], ['landing', 'صفحة هبوط'], ['whatsapp', 'رسالة واتساب'], ['email', 'إيميل']];
const kindName = k => KINDS.find(x => x[0] === k)?.[1] || k;
export const STATUS = { draft: ['مسودة', 'info'], review: ['محتاج مراجعة', 'warn'], approved: ['موافق عليه', 'ok'], scheduled: ['اتجدول', 'ok'], publishing: ['بيتنشر', 'warn'], published: ['اتنشر', 'ok'] };

const asText = i => [i.title, i.meta?.headline && `العنوان: ${i.meta.headline}`, i.body, ...(i.meta?.scenes || []).map(s => `${s.seconds} ثانية | الصورة: ${s.visual} | الصوت: ${s.voice}`), i.meta?.cta && `الخطوة: ${i.meta.cta}`].filter(Boolean).join('\n');

/** Roughly how it will look. Named as a preview, because each platform changes details. */
function Preview({ item, brand }) {
	const { meta = {} } = item;
	if (item.kind === 'whatsapp') return <div className="rounded-xl bg-[#e7ddd3] p-4 dark:bg-[#0b141a]"><p className="ms-auto max-w-[85%] whitespace-pre-wrap rounded-lg bg-[#d9fdd3] p-3 text-sm leading-6 text-black dark:bg-[#005c4b] dark:text-white">{item.body}</p></div>;
	if (item.kind === 'video_script')
		return (
			<ol className="space-y-2 text-sm leading-6">
				{(meta.scenes || []).map((s, i) => <li key={i} className="rounded-lg border p-3"><strong className="tabular-nums" dir="ltr">{s.seconds}</strong><p>الصورة: {s.visual}</p><p className="text-muted-foreground">الصوت: {s.voice}</p></li>)}
				{!meta.scenes?.length && <li className="whitespace-pre-wrap">{item.body}</li>}
			</ol>
		);
	if (['ad_copy', 'post'].includes(item.kind))
		return (
			<div className="mx-auto max-w-sm overflow-hidden rounded-xl border bg-background">
				<div className="p-3 text-sm"><strong>{brand}</strong>{item.kind === 'ad_copy' && <span className="block text-xs text-muted-foreground">ممول</span>}</div>
				<p className="whitespace-pre-wrap px-3 pb-3 text-sm leading-6">{item.body}</p>
				{/* eslint-disable-next-line @next/next/no-img-element */}
				{meta.image_url ? <img src={meta.image_url} alt="" className="aspect-square w-full object-cover" referrerPolicy="no-referrer" /> : <div className="grid aspect-video place-items-center bg-muted text-xs text-muted-foreground">لسه مفيش صورة</div>}
				{(meta.headline || meta.cta) && <div className="flex items-center justify-between gap-2 border-t p-3 text-sm"><strong className="min-w-0">{meta.headline}</strong>{meta.cta && <span className="shrink-0 rounded-md bg-muted px-3 py-1.5">{meta.cta}</span>}</div>}
			</div>
		);
	return <div className="whitespace-pre-wrap rounded-lg border bg-background p-4 text-sm leading-7">{meta.headline && <strong className="mb-2 block text-lg">{meta.headline}</strong>}{item.body}</div>;
}

function ItemDialog({ item, o, onClose }) {
	const act = useAct();
	const [title, setTitle] = useState(item.title);
	const [body, setBody] = useState(item.body);
	const [meta, setMeta] = useState({ headline: item.meta?.headline || '', cta: item.meta?.cta || '', image_url: item.meta?.image_url || '' });
	const [when, setWhen] = useState('');
	const [ask, setAsk] = useState(null);
	const dirty = title !== item.title || body !== item.body || ['headline', 'cta', 'image_url'].some(k => meta[k] !== (item.meta?.[k] || ''));
	const locked = ['published', 'publishing'].includes(item.status);
	const [label, tone] = STATUS[item.status];
	const move = (to, extra, success) => act.mutate({ path: `content/${item.id}/move`, body: { to, ...extra }, success });
	const view = { ...item, title, body, meta: { ...item.meta, ...meta } };

	return (
		<Modal wide open onClose={onClose} title={item.title} description={`${kindName(item.kind)}${item.angle ? `، الفكرة: ${item.angle}` : ''}`}>
			<div className="flex flex-wrap items-center gap-2">
				<Tag tone={tone}>{label}</Tag>
				{item.scheduled_for && <span className="text-sm text-muted-foreground">الميعاد: {dateTime(item.scheduled_for)}</span>}
				{item.published_at && <span className="text-sm text-muted-foreground">اتنشر: {dateTime(item.published_at)}</span>}
			</div>
			<div className="grid gap-5 md:grid-cols-2">
				<div className="min-w-0 space-y-4">
					<Field label="العنوان الداخلي">{id => <Input id={id} disabled={locked} value={title} maxLength={300} onChange={e => setTitle(e.target.value)} />}</Field>
					<Field label="النص">{id => <Area id={id} rows={8} disabled={locked} value={body} onChange={e => setBody(e.target.value)} />}</Field>
					{['ad_copy', 'landing', 'email'].includes(item.kind) && <Field label="العنوان الظاهر">{id => <Input id={id} disabled={locked} value={meta.headline} maxLength={200} onChange={e => setMeta({ ...meta, headline: e.target.value })} />}</Field>}
					{item.kind !== 'image_brief' && <Field label="الخطوة المطلوبة من القارئ">{id => <Input id={id} disabled={locked} value={meta.cta} maxLength={200} onChange={e => setMeta({ ...meta, cta: e.target.value })} />}</Field>}
					{['ad_copy', 'post'].includes(item.kind) && <Field label="لينك الصورة" what="عنوان صورة مرفوعة على النت." why="المنصة بتسحب الصورة من اللينك." where="ارفعها على موقعك. لإنستجرام لازم تبقى JPEG ومفتوحة للكل.">{id => <Input id={id} dir="ltr" type="url" disabled={locked} placeholder="https://" value={meta.image_url} onChange={e => setMeta({ ...meta, image_url: e.target.value })} />}</Field>}
				</div>
				<div className="min-w-0 space-y-4">
					<div><p className="mb-2 text-sm font-medium">معاينة تقريبية</p><Preview item={view} brand={o.project.brief.product || o.project.name} /></div>
					<div className="space-y-2">
						<p className="text-sm font-medium">الفحص قبل الموافقة</p>
						{dirty ? <Note>احفظ التعديل عشان نفحصه من جديد.</Note> : item.checks.length ? item.checks.map(x => <Note key={x.code} tone={x.level === 'block' ? 'danger' : 'warn'}>{x.message}</Note>) : <Note tone="ok">مفيش ملاحظات. الفحص ده بيمسك المخالفات الواضحة بس، والقرار النهائي للمنصة.</Note>}
					</div>
				</div>
			</div>
			<div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
				<div className="flex flex-wrap gap-2">
					<Btn small icon={Copy} onClick={() => copy(asText(view))}>نسخ</Btn>
					{!locked && <Btn small kind="quiet" icon={Trash2} onClick={() => setAsk({ title: 'تمسح المحتوى ده؟', text: 'مش هتقدر ترجعه.', yes: 'امسح', onYes: () => act.mutate({ method: 'delete', path: `content/${item.id}`, success: 'اتمسح' }, { onSuccess: onClose }) })}>امسح</Btn>}
				</div>
				<div className="flex flex-wrap items-center gap-2">
					{dirty && <Btn kind="main" busy={act.isPending} onClick={() => act.mutate({ method: 'patch', path: `content/${item.id}`, body: { title, body, meta }, success: item.status === 'draft' ? 'اتحفظ' : 'اتحفظ، ورجع مسودة عشان تراجعه تاني' })}>احفظ التعديل</Btn>}
					{!dirty && item.status === 'draft' && <Btn kind="main" busy={act.isPending} onClick={() => move('review', {}, 'بقى جاهز للمراجعة')}>جاهز للمراجعة</Btn>}
					{!dirty && item.status === 'review' && <><Btn onClick={() => move('draft')}>رجّعه مسودة</Btn><Btn kind="main" busy={act.isPending} disabled={item.checks.some(x => x.level === 'block')} onClick={() => move('approved', {}, 'وافقت عليه')}>موافق</Btn></>}
					{!dirty && ['approved', 'scheduled'].includes(item.status) && (
						<>
							{item.kind === 'post' && <Btn icon={Send} onClick={() => setAsk({ title: 'تنشر البوست على إنستجرام دلوقتي؟', text: o.project.isDemo ? 'تجريبي: مش هينزل على أي حساب.' : 'هينزل للكل فوراً على الحساب المتوصل، بالنص والصورة اللي في المعاينة.', yes: 'انشر', kind: 'main', onYes: () => act.mutate({ path: `content/${item.id}/publish`, body: { confirm: true }, success: o.project.isDemo ? 'اتعلّم كمنشور (تجريبي)' : 'اتنشر' }, { onSettled: () => setAsk(null) }) })}>انشر على إنستجرام</Btn>}
							<Btn onClick={() => move('published', {}, 'اتسجل إنه اتنشر')}>نشرته بنفسي</Btn>
							{item.status === 'scheduled' ? <Btn onClick={() => move('approved', {}, 'شيلنا الميعاد')}>شيل الميعاد</Btn> : <form className="flex items-center gap-2" onSubmit={e => { e.preventDefault(); move('scheduled', { when: new Date(when).toISOString() }, 'اتحط في التقويم'); }}><Input type="datetime-local" aria-label="ميعاد النشر" value={when} onChange={e => setWhen(e.target.value)} className="w-auto" /><Btn type="submit" disabled={!when} busy={act.isPending}>جدول</Btn></form>}
						</>
					)}
				</div>
			</div>
			{item.status === 'scheduled' && <p className="text-xs text-muted-foreground">الجدولة تذكير ليك في التقويم. مش بننشر لوحدنا.</p>}
			<Confirm ask={ask} onClose={() => setAsk(null)} busy={act.isPending} />
		</Modal>
	);
}

function Calendar({ items, o, onOpen }) {
	const [month, setMonth] = useState(() => new Date(`${o.today.slice(0, 7)}-01T12:00:00`));
	const y = month.getFullYear(), m = month.getMonth();
	const lead = (new Date(y, m, 1).getDay() + 1) % 7; // the week starts on Saturday
	const count = new Date(y, m + 1, 0).getDate();
	const on = d => items.filter(i => { const at = new Date(i.scheduled_for || i.published_at || NaN); return at.getFullYear() === y && at.getMonth() === m && at.getDate() === d; });
	const shift = n => setMonth(new Date(y, m + n, 1, 12));
	const title = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { month: 'long', year: 'numeric' }).format(month);
	return (
		<Panel title={title} actions={<><Btn small onClick={() => shift(-1)}>السابق</Btn><Btn small onClick={() => shift(1)}>التالي</Btn></>}>
			<div className="hidden grid-cols-7 gap-px overflow-hidden rounded-lg border bg-border text-sm md:grid">
				{['سبت', 'حد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة'].map(d => <div key={d} className="bg-muted p-2 text-center text-xs font-medium">{d}</div>)}
				{Array.from({ length: lead }, (_, i) => <div key={`e${i}`} className="bg-background" />)}
				{Array.from({ length: count }, (_, i) => (
					<div key={i} className="min-h-24 bg-background p-1.5">
						<span className="text-xs text-muted-foreground">{i + 1}</span>
						{on(i + 1).map(x => <button key={x.id} type="button" onClick={() => onOpen(x.id)} className="mt-1 block w-full truncate rounded bg-muted px-1.5 py-1 text-start text-xs hover:underline">{x.title}</button>)}
					</div>
				))}
				{Array.from({ length: (7 - ((lead + count) % 7)) % 7 }, (_, i) => <div key={`t${i}`} className="bg-background" />)}
			</div>
			<ul className="divide-y md:hidden">
				{Array.from({ length: count }, (_, i) => i + 1).flatMap(d => on(d).map(x => <li key={x.id}><button type="button" onClick={() => onOpen(x.id)} className="flex min-h-12 w-full items-center gap-3 text-start text-sm"><strong className="w-8 tabular-nums">{d}</strong>{x.title}</button></li>))}
			</ul>
			{!items.some(i => i.scheduled_for || i.published_at) && <p className="mt-3 text-sm text-muted-foreground">مفيش حاجة في التقويم. افتح أي محتوى موافق عليه وحدد ميعاده.</p>}
		</Panel>
	);
}

export default function Content({ o, go, job }) {
	const q = useMkt('content');
	const act = useAct();
	const [view, setView] = useState('list');
	const [kind, setKind] = useState('all');
	const [status, setStatus] = useState('all');
	const [openId, setOpenId] = useState(null);
	const [gen, setGen] = useState(null);
	const running = job('content')?.status === 'running';
	const hasPlan = o.journey[2].status === 'done';
	const canWrite = hasPlan && (o.project.isDemo || o.aiConfigured);

	return (
		<Load q={q}>
			{items => {
				const list = items.filter(i => (kind === 'all' || i.kind === kind) && (status === 'all' || i.status === status));
				const open = items.find(i => i.id === openId);
				return (
					<>
						<div className="flex flex-wrap items-center justify-between gap-3">
							<Choices label="طريقة العرض" options={[['list', 'القائمة'], ['calendar', 'التقويم']]} value={view} onChange={setView} />
							<div className="flex flex-wrap gap-2">
								<Btn icon={Plus} onClick={() => act.mutate({ path: 'content', body: { kind: 'post', title: 'بوست جديد', body: '' } }, { onSuccess: r => setOpenId(r.id) })}>اكتب بنفسك</Btn>
								<Btn kind="main" icon={Sparkles} busy={running} disabled={!canWrite} onClick={() => setGen({ kinds: ['ad_copy', 'post'], count: 6, note: '' })}>اكتبلي محتوى</Btn>
							</div>
						</div>
						{!canWrite && <Note tone="warn" action={!hasPlan ? <Btn small onClick={() => go('plan')}>افتح الخطة</Btn> : undefined}>{!hasPlan ? 'المحتوى بيطلع من الخطة. اعمل الخطة الأول.' : 'الكتابة التلقائية محتاجة مفتاح Claude على السيرفر. تقدر تكتب بنفسك دلوقتي.'}</Note>}
						<JobSteps job={job('content')} />
						{view === 'calendar' ? <Calendar items={items} o={o} onOpen={setOpenId} /> : (
							<Panel actions={items.length > 0 && <Btn small icon={Download} onClick={() => download('المحتوى.txt', list.map(i => `[${kindName(i.kind)}، ${STATUS[i.status][0]}]\n${asText(i)}`).join('\n\n------\n\n'))}>صدّر المعروض</Btn>} title={`${list.length} قطعة`}>
								{items.length ? (
									<>
										<div className="mb-3 grid gap-3 sm:grid-cols-2">
											<Pick aria-label="النوع" value={kind} onChange={e => setKind(e.target.value)} options={[['all', 'كل الأنواع'], ...KINDS]} />
											<Pick aria-label="الحالة" value={status} onChange={e => setStatus(e.target.value)} options={[['all', 'كل الحالات'], ...Object.entries(STATUS).filter(([k]) => k !== 'publishing').map(([k, v]) => [k, v[0]])]} />
										</div>
										<ul className="divide-y">
											{list.map(i => (
												<li key={i.id}>
													<button type="button" onClick={() => setOpenId(i.id)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-2 py-3 text-start hover:bg-muted">
														<span className="min-w-0 flex-1 basis-60"><span className="block font-medium">{i.title}</span><span className="line-clamp-1 text-sm text-muted-foreground">{i.body || 'لسه فاضي'}</span></span>
														<span className="text-xs text-muted-foreground">{kindName(i.kind)}</span>
														<Tag tone={STATUS[i.status][1]}>{STATUS[i.status][0]}</Tag>
													</button>
												</li>
											))}
										</ul>
										{!list.length && <Empty title="مفيش محتوى بالاختيار ده" action={<Btn onClick={() => { setKind('all'); setStatus('all'); }}>اعرض الكل</Btn>} />}
									</>
								) : <Empty title="لسه مفيش محتوى" text="ابدأ بنصين إعلان مختلفين في الفكرة، وبوست واحد." />}
							</Panel>
						)}
						{open && <ItemDialog key={`${open.id}${open.updated_at}`} item={open} o={o} onClose={() => setOpenId(null)} />}
						<Modal open={Boolean(gen)} onClose={() => setGen(null)} title="اكتبلي محتوى" description="هيتكتب من خطتك، وينزل مسودات تراجعها.">
							{gen && (
								<form className="space-y-4" onSubmit={e => { e.preventDefault(); act.mutate({ path: 'content/generate', body: gen }, { onSuccess: () => setGen(null) }); }}>
									<Choices multi label="الأنواع" options={KINDS} value={gen.kinds} onChange={kinds => setGen({ ...gen, kinds })} />
									<Field label="العدد (1 لـ 12)">{id => <Input id={id} type="number" min={1} max={12} value={gen.count} onChange={e => setGen({ ...gen, count: Number(e.target.value) })} />}</Field>
									<Field label="ملاحظة (اختياري)">{id => <Area id={id} maxLength={1000} value={gen.note} onChange={e => setGen({ ...gen, note: e.target.value })} placeholder="مثلاً: ركّز على التوصيل للشغل" />}</Field>
									<div className="flex justify-end"><Btn type="submit" kind="main" busy={act.isPending} disabled={!gen.kinds.length}>اكتب</Btn></div>
								</form>
							)}
						</Modal>
					</>
				);
			}}
		</Load>
	);
}

'use client';

import { useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, Copy, Download, List, Plus, Send, Sparkles, Trash2 } from 'lucide-react';
import { copy, dateTime, download, useAct, useMkt } from '../_lib/api';
import { L, intlLocale } from '../_lib/i18n';
import { Area, Btn, Choices, Confirm, Empty, Field, fwd, Input, JobSteps, Load, Modal, Note, Panel, Pick, Segment, Tag } from '../_components/ui';

const kinds = () => [['ad_copy', L('نص إعلان', 'Ad copy')], ['post', L('بوست', 'Post')], ['video_script', L('سكريبت فيديو', 'Video script')], ['image_brief', L('وصف صورة', 'Image brief')], ['landing', L('صفحة هبوط', 'Landing page')], ['whatsapp', L('رسالة واتساب', 'WhatsApp message')], ['email', L('إيميل', 'Email')]];
const kindName = k => kinds().find(x => x[0] === k)?.[1] || k;
export const contentStatus = () => ({ draft: [L('مسودة', 'Draft'), 'info'], review: [L('محتاج مراجعة', 'Needs review'), 'warn'], approved: [L('موافق عليه', 'Approved'), 'ok'], scheduled: [L('اتجدول', 'Scheduled'), 'ok'], publishing: [L('بيتنشر', 'Publishing'), 'warn'], published: [L('اتنشر', 'Published'), 'ok'] });

const asText = i => [i.title, i.meta?.headline && `${L('العنوان', 'Headline')}: ${i.meta.headline}`, i.body, ...(i.meta?.scenes || []).map(s => L(`${s.seconds} ثانية | الصورة: ${s.visual} | الصوت: ${s.voice}`, `${s.seconds} s | Picture: ${s.visual} | Voice: ${s.voice}`)), i.meta?.cta && `${L('الخطوة', 'Call to action')}: ${i.meta.cta}`].filter(Boolean).join('\n');

/** Roughly how it will look. Named as a preview, because each platform changes details. */
function Preview({ item, brand }) {
	const { meta = {} } = item;
	if (item.kind === 'whatsapp') return <div className="rounded-xl bg-[#e7ddd3] p-4 dark:bg-[#0b141a]"><p className="ms-auto max-w-[85%] whitespace-pre-wrap rounded-lg bg-[#d9fdd3] p-3 text-sm leading-6 text-black dark:bg-[#005c4b] dark:text-white">{item.body}</p></div>;
	if (item.kind === 'video_script')
		return (
			<ol className="space-y-2 text-sm leading-6">
				{(meta.scenes || []).map((s, i) => <li key={i} className="rounded-lg border p-3"><strong className="tabular-nums" dir="ltr">{s.seconds}</strong><p>{L('الصورة:', 'Picture:')} {s.visual}</p><p className="text-muted-foreground">{L('الصوت:', 'Voice:')} {s.voice}</p></li>)}
				{!meta.scenes?.length && <li className="whitespace-pre-wrap">{item.body}</li>}
			</ol>
		);
	if (['ad_copy', 'post'].includes(item.kind))
		return (
			<div className="mx-auto max-w-sm overflow-hidden rounded-xl border bg-card">
				<div className="p-3 text-sm"><strong>{brand}</strong>{item.kind === 'ad_copy' && <span className="block text-xs text-muted-foreground">{L('ممول', 'Sponsored')}</span>}</div>
				<p className="whitespace-pre-wrap px-3 pb-3 text-sm leading-6">{item.body}</p>
				{/* eslint-disable-next-line @next/next/no-img-element */}
				{meta.image_url ? <img src={meta.image_url} alt="" className="aspect-square w-full object-cover" referrerPolicy="no-referrer" /> : <div className="grid aspect-video place-items-center bg-muted text-xs text-muted-foreground">{L('لسه مفيش صورة', 'No picture yet')}</div>}
				{(meta.headline || meta.cta) && <div className="flex items-center justify-between gap-2 border-t p-3 text-sm"><strong className="min-w-0">{meta.headline}</strong>{meta.cta && <span className="shrink-0 rounded-md bg-muted px-3 py-1.5">{meta.cta}</span>}</div>}
			</div>
		);
	return <div className="whitespace-pre-wrap rounded-lg border bg-card p-4 text-sm leading-7">{meta.headline && <strong className="mb-2 block text-lg">{meta.headline}</strong>}{item.body}</div>;
}

function ItemDialog({ item, o, onClose }) {
	const act = useAct();
	const STATUS = contentStatus();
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
		<Modal wide open onClose={onClose} title={item.title} description={`${kindName(item.kind)}${item.angle ? L(`، الفكرة: ${item.angle}`, `, idea: ${item.angle}`) : ''}`}>
			<div className="flex flex-wrap items-center gap-2">
				<Tag tone={tone}>{label}</Tag>
				{item.scheduled_for && <span className="text-sm text-muted-foreground">{L('الميعاد:', 'Scheduled for:')} {dateTime(item.scheduled_for)}</span>}
				{item.published_at && <span className="text-sm text-muted-foreground">{L('اتنشر:', 'Published:')} {dateTime(item.published_at)}</span>}
			</div>
			<div className="grid gap-5 md:grid-cols-2">
				<div className="min-w-0 space-y-4">
					<Field label={L('العنوان الداخلي', 'Internal title')}>{id => <Input id={id} disabled={locked} value={title} maxLength={300} onChange={e => setTitle(e.target.value)} />}</Field>
					<Field label={L('النص', 'Text')}>{id => <Area id={id} rows={8} disabled={locked} value={body} onChange={e => setBody(e.target.value)} />}</Field>
					{['ad_copy', 'landing', 'email'].includes(item.kind) && <Field label={L('العنوان الظاهر', 'Visible headline')}>{id => <Input id={id} disabled={locked} value={meta.headline} maxLength={200} onChange={e => setMeta({ ...meta, headline: e.target.value })} />}</Field>}
					{item.kind !== 'image_brief' && <Field label={L('الخطوة المطلوبة من القارئ', 'What the reader should do')}>{id => <Input id={id} disabled={locked} value={meta.cta} maxLength={200} onChange={e => setMeta({ ...meta, cta: e.target.value })} />}</Field>}
					{['ad_copy', 'post'].includes(item.kind) && <Field label={L('لينك الصورة', 'Picture link')} what={L('عنوان صورة مرفوعة على النت.', 'The address of a picture that is online.')} why={L('المنصة بتسحب الصورة من اللينك.', 'The platform takes the picture from the link.')} where={L('ارفعها على موقعك. لإنستجرام لازم تبقى JPEG ومفتوحة للكل.', 'Upload it to your website. For Instagram it must be a public JPEG.')}>{id => <Input id={id} dir="ltr" type="url" disabled={locked} placeholder="https://" value={meta.image_url} onChange={e => setMeta({ ...meta, image_url: e.target.value })} />}</Field>}
				</div>
				<div className="min-w-0 space-y-4">
					<div><p className="mb-2 text-sm font-medium">{L('معاينة تقريبية', 'Rough preview')}</p><Preview item={view} brand={o.project.brief.product || o.project.name} /></div>
					<div className="space-y-2">
						<p className="text-sm font-medium">{L('الفحص قبل الموافقة', 'Check before approval')}</p>
						{dirty ? <Note>{L('احفظ التعديل عشان نفحصه من جديد.', 'Save your change so we can check it again.')}</Note> : item.checks.length ? item.checks.map(x => <Note key={x.code} tone={x.level === 'block' ? 'danger' : 'warn'}>{x.message}</Note>) : <Note tone="ok">{L('مفيش ملاحظات. الفحص ده بيمسك المخالفات الواضحة بس، والقرار النهائي للمنصة.', 'No remarks. This check catches only obvious problems; the platform has the final say.')}</Note>}
					</div>
				</div>
			</div>
			<div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
				<div className="flex flex-wrap gap-2">
					<Btn small icon={Copy} onClick={() => copy(asText(view))}>{L('نسخ', 'Copy')}</Btn>
					{!locked && <Btn small kind="quiet" icon={Trash2} onClick={() => setAsk({ title: L('تمسح المحتوى ده؟', 'Delete this content?'), text: L('مش هتقدر ترجعه.', 'You cannot get it back.'), yes: L('امسح', 'Delete'), onYes: () => act.mutate({ method: 'delete', path: `content/${item.id}`, success: L('اتمسح', 'Deleted') }, { onSuccess: onClose }) })}>{L('امسح', 'Delete')}</Btn>}
				</div>
				<div className="flex flex-wrap items-center gap-2">
					{dirty && <Btn kind="main" busy={act.isPending} onClick={() => act.mutate({ method: 'patch', path: `content/${item.id}`, body: { title, body, meta }, success: item.status === 'draft' ? L('اتحفظ', 'Saved') : L('اتحفظ، ورجع مسودة عشان تراجعه تاني', 'Saved, and back to draft so you can review it again') })}>{L('احفظ التعديل', 'Save changes')}</Btn>}
					{!dirty && item.status === 'draft' && <Btn kind="main" busy={act.isPending} onClick={() => move('review', {}, L('بقى جاهز للمراجعة', 'Ready for review'))}>{L('جاهز للمراجعة', 'Ready for review')}</Btn>}
					{!dirty && item.status === 'review' && <><Btn onClick={() => move('draft')}>{L('رجّعه مسودة', 'Back to draft')}</Btn><Btn kind="main" busy={act.isPending} disabled={item.checks.some(x => x.level === 'block')} onClick={() => move('approved', {}, L('وافقت عليه', 'Approved'))}>{L('موافق', 'Approve')}</Btn></>}
					{!dirty && ['approved', 'scheduled'].includes(item.status) && (
						<>
							{item.kind === 'post' && <Btn icon={Send} onClick={() => setAsk({ title: L('تنشر البوست على إنستجرام دلوقتي؟', 'Publish the post on Instagram now?'), text: o.project.isDemo ? L('تجريبي: مش هينزل على أي حساب.', 'Practice: it will not go to any account.') : L('هينزل للكل فوراً على الحساب المتوصل، بالنص والصورة اللي في المعاينة.', 'It goes public at once on the connected account, with the text and picture in the preview.'), yes: L('انشر', 'Publish'), kind: 'main', onYes: () => act.mutate({ path: `content/${item.id}/publish`, body: { confirm: true }, success: o.project.isDemo ? L('اتعلّم كمنشور (تجريبي)', 'Marked as published (practice)') : L('اتنشر', 'Published') }, { onSettled: () => setAsk(null) }) })}>{L('انشر على إنستجرام', 'Publish on Instagram')}</Btn>}
							<Btn onClick={() => move('published', {}, L('اتسجل إنه اتنشر', 'Marked as published'))}>{L('نشرته بنفسي', 'I published it myself')}</Btn>
							{item.status === 'scheduled' ? <Btn onClick={() => move('approved', {}, L('شيلنا الميعاد', 'Date removed'))}>{L('شيل الميعاد', 'Remove the date')}</Btn> : <form className="flex items-center gap-2" onSubmit={e => { e.preventDefault(); move('scheduled', { when: new Date(when).toISOString() }, L('اتحط في التقويم', 'Added to the calendar')); }}><Input type="datetime-local" aria-label={L('ميعاد النشر', 'Publishing date')} value={when} onChange={e => setWhen(e.target.value)} className="w-auto" /><Btn type="submit" disabled={!when} busy={act.isPending}>{L('جدول', 'Schedule')}</Btn></form>}
						</>
					)}
				</div>
			</div>
			{item.status === 'scheduled' && <p className="text-xs text-muted-foreground">{L('الجدولة تذكير ليك في التقويم. مش بننشر لوحدنا.', 'Scheduling is a reminder in your calendar. We never publish on our own.')}</p>}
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
	const title = new Intl.DateTimeFormat(intlLocale(), { month: 'long', year: 'numeric' }).format(month);
	// Saturday 1 Jan 2000 onwards gives the seven day names in this language.
	const weekdays = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(intlLocale(), { weekday: 'short' }).format(new Date(2000, 0, 1 + i, 12)));
	return (
		<Panel title={title} actions={<><Btn small onClick={() => shift(-1)} aria-label={L('الشهر اللي فات', 'Previous month')}><ChevronLeft className={`size-4 ${fwd}`} aria-hidden /></Btn><Btn small onClick={() => shift(1)} aria-label={L('الشهر الجاي', 'Next month')}><ChevronRight className={`size-4 ${fwd}`} aria-hidden /></Btn></>}>
			<div className="hidden grid-cols-7 gap-px overflow-hidden rounded-xl border bg-border text-sm md:grid">
				{weekdays.map(d => <div key={d} className="bg-muted p-2 text-center text-xs font-medium">{d}</div>)}
				{Array.from({ length: lead }, (_, i) => <div key={`e${i}`} className="bg-card" />)}
				{Array.from({ length: count }, (_, i) => (
					<div key={i} className="min-h-24 bg-card p-1.5">
						<span className="text-xs text-muted-foreground">{i + 1}</span>
						{on(i + 1).map(x => <button key={x.id} type="button" onClick={() => onOpen(x.id)} className="mt-1 block w-full truncate rounded bg-muted px-1.5 py-1 text-start text-xs hover:underline">{x.title}</button>)}
					</div>
				))}
				{Array.from({ length: (7 - ((lead + count) % 7)) % 7 }, (_, i) => <div key={`t${i}`} className="bg-card" />)}
			</div>
			<ul className="divide-y md:hidden">
				{Array.from({ length: count }, (_, i) => i + 1).flatMap(d => on(d).map(x => <li key={x.id}><button type="button" onClick={() => onOpen(x.id)} className="flex min-h-12 w-full items-center gap-3 text-start text-sm"><strong className="w-8 tabular-nums">{d}</strong>{x.title}</button></li>))}
			</ul>
			{!items.some(i => i.scheduled_for || i.published_at) && <p className="mt-3 text-sm text-muted-foreground">{L('مفيش حاجة في التقويم. افتح أي محتوى موافق عليه وحدد ميعاده.', 'Nothing in the calendar. Open any approved content and pick its date.')}</p>}
		</Panel>
	);
}

export default function Content({ o, go, job }) {
	const q = useMkt('content');
	const act = useAct();
	const KINDS = kinds();
	const STATUS = contentStatus();
	const [view, setView] = useState('list');
	const [kind, setKind] = useState('all');
	const [status, setStatus] = useState('all');
	const [openId, setOpenId] = useState(null);
	const [gen, setGen] = useState(null);
	const [draft, setDraft] = useState(null);
	const running = job('content')?.status === 'running';
	const hasPlan = o.journey.find(s => s.id === 'strategy')?.status === 'done';
	// Writing content for you is the assistant's job, so that button only shows when it is connected.
	const ai = o.project.isDemo || o.aiConfigured;

	return (
		<Load q={q}>
			{items => {
				const list = items.filter(i => (kind === 'all' || i.kind === kind) && (status === 'all' || i.status === status));
				const open = items.find(i => i.id === openId);
				return (
					<>
						<div className="flex flex-wrap items-center justify-between gap-3">
							<Segment label={L('طريقة العرض', 'View')} options={[['list', <span key="l" className="inline-flex items-center gap-1.5"><List className="size-4" aria-hidden />{L('القائمة', 'List')}</span>], ['calendar', <span key="c" className="inline-flex items-center gap-1.5"><CalendarDays className="size-4" aria-hidden />{L('التقويم', 'Calendar')}</span>]]} value={view} onChange={setView} />
							<div className="flex flex-wrap gap-2">
								<Btn kind={ai && hasPlan ? 'plain' : 'main'} icon={Plus} onClick={() => setDraft({ kind: 'post', title: '' })}>{L('اكتب بنفسك', 'Write it yourself')}</Btn>
								{ai && <Btn kind="main" icon={Sparkles} busy={running} disabled={!hasPlan} onClick={() => setGen({ kinds: ['ad_copy', 'post'], count: 6, note: '' })}>{L('اكتبلي محتوى', 'Write content for me')}</Btn>}
							</div>
						</div>
						{ai && !hasPlan && <Note action={<Btn small onClick={() => go('plan')}>{L('افتح الخطة', 'Open the plan')}</Btn>}>{L('الكتابة التلقائية بتطلع من الخطة. اعمل الخطة الأول، أو اكتب بنفسك دلوقتي.', 'Automatic writing comes from the plan. Make the plan first, or write it yourself now.')}</Note>}
						<JobSteps job={job('content')} />
						{view === 'calendar' ? <Calendar items={items} o={o} onOpen={setOpenId} /> : (
							<Panel actions={items.length > 0 && <Btn small icon={Download} onClick={() => download(L('المحتوى.txt', 'content.txt'), list.map(i => `[${kindName(i.kind)}${L('، ', ', ')}${STATUS[i.status][0]}]\n${asText(i)}`).join('\n\n------\n\n'))}>{L('صدّر المعروض', 'Export what is shown')}</Btn>} title={L(`${list.length} قطعة`, `${list.length} item(s)`)}>
								{items.length ? (
									<>
										<div className="mb-3 grid gap-3 sm:grid-cols-2">
											<Pick aria-label={L('النوع', 'Type')} value={kind} onChange={setKind} options={[['all', L('كل الأنواع', 'All types')], ...KINDS]} />
											<Pick aria-label={L('الحالة', 'Status')} value={status} onChange={setStatus} options={[['all', L('كل الحالات', 'All statuses')], ...Object.entries(STATUS).filter(([k]) => k !== 'publishing').map(([k, v]) => [k, v[0]])]} />
										</div>
										<ul className="divide-y">
											{list.map(i => (
												<li key={i.id}>
													<button type="button" onClick={() => setOpenId(i.id)} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-2 py-3 text-start hover:bg-muted">
														<span className="min-w-0 flex-1 basis-60"><span className="block font-medium">{i.title}</span><span className="line-clamp-1 text-sm text-muted-foreground">{i.body || L('لسه فاضي', 'Still empty')}</span></span>
														<span className="text-xs text-muted-foreground">{kindName(i.kind)}</span>
														<Tag tone={STATUS[i.status][1]}>{STATUS[i.status][0]}</Tag>
													</button>
												</li>
											))}
										</ul>
										{!list.length && <Empty title={L('مفيش محتوى بالاختيار ده', 'Nothing matches this filter')} action={<Btn onClick={() => { setKind('all'); setStatus('all'); }}>{L('اعرض الكل', 'Show all')}</Btn>} />}
									</>
								) : <Empty title={L('لسه مفيش محتوى', 'No content yet')} text={L('ابدأ بنصين إعلان مختلفين في الفكرة، وبوست واحد.', 'Start with two ad texts with different ideas, and one post.')} />}
							</Panel>
						)}
						{open && <ItemDialog key={`${open.id}${open.updated_at}`} item={open} o={o} onClose={() => setOpenId(null)} />}
						<Modal open={Boolean(draft)} onClose={() => setDraft(null)} title={L('محتوى جديد', 'New content')} description={L('اختار النوع واكتب عنوان، وبعدها تكتب النص.', 'Pick the type and a title, then write the text.')}>
							{draft && (
								<form className="space-y-4" onSubmit={e => { e.preventDefault(); act.mutate({ path: 'content', body: { kind: draft.kind, title: draft.title.trim(), body: '' } }, { onSuccess: r => { setDraft(null); setOpenId(r.id); } }); }}>
									<Field label={L('النوع', 'Type')}>{id => <Pick id={id} value={draft.kind} onChange={v => setDraft({ ...draft, kind: v })} options={KINDS} />}</Field>
									<Field label={L('العنوان الداخلي', 'Internal title')} required>{id => <Input id={id} autoFocus value={draft.title} maxLength={300} onChange={e => setDraft({ ...draft, title: e.target.value })} placeholder={L('مثلاً: إعلان فكرة الوقت', 'For example: time-saving ad')} />}</Field>
									<div className="flex justify-end"><Btn type="submit" kind="main" busy={act.isPending} disabled={!draft.title.trim()}>{L('ابدأ الكتابة', 'Start writing')}</Btn></div>
								</form>
							)}
						</Modal>
						<Modal open={Boolean(gen)} onClose={() => setGen(null)} title={L('اكتبلي محتوى', 'Write content for me')} description={L('هيتكتب من خطتك، وينزل مسودات تراجعها.', 'It is written from your plan and arrives as drafts for you to review.')}>
							{gen && (
								<form className="space-y-4" onSubmit={e => { e.preventDefault(); act.mutate({ path: 'content/generate', body: gen }, { onSuccess: () => setGen(null) }); }}>
									<Choices multi label={L('الأنواع', 'Types')} options={KINDS} value={gen.kinds} onChange={k => setGen({ ...gen, kinds: k })} />
									<Field label={L('العدد (1 لـ 12)', 'How many (1 to 12)')}>{id => <Input id={id} type="number" min={1} max={12} value={gen.count} onChange={e => setGen({ ...gen, count: Number(e.target.value) })} />}</Field>
									<Field label={L('ملاحظة (اختياري)', 'Note (optional)')}>{id => <Area id={id} maxLength={1000} value={gen.note} onChange={e => setGen({ ...gen, note: e.target.value })} placeholder={L('مثلاً: ركّز على التوصيل للشغل', 'For example: focus on delivery to the office')} />}</Field>
									<div className="flex justify-end"><Btn type="submit" kind="main" busy={act.isPending} disabled={!gen.kinds.length}>{L('اكتب', 'Write')}</Btn></div>
								</form>
							)}
						</Modal>
					</>
				);
			}}
		</Load>
	);
}

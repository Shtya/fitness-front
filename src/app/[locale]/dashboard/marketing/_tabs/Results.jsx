'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, FileText, Minus, RefreshCw } from 'lucide-react';
import { dateTime, day, money, num, pct, useAct, useMkt } from '../_lib/api';
import { L } from '../_lib/i18n';
import { ApprovalDialog } from './Campaigns';
import { Btn, Choices, Empty, Field, Fold, Input, JobSteps, Load, Note, Panel, Segment, Tag, Term } from '../_components/ui';

const confidence = () => ({ none: [L('مفيش بيانات', 'No data'), 'info'], low: [L('بيانات قليلة', 'Little data'), 'warn'], medium: [L('ثقة متوسطة', 'Medium confidence'), 'info'], high: [L('ثقة عالية', 'High confidence'), 'ok'] });
const actions = () => ({ fix: L('صلّح', 'Fix'), pause: L('وقّف', 'Pause'), raise: L('زوّد', 'Raise'), wait: L('استنى', 'Wait'), keep: L('سيبها', 'Keep') });

/** `good` says which direction is good news; null means the change alone says nothing. */
function Change({ now, before, good }) {
	if (before === null || before === undefined || now === null || now === undefined) return <span className="text-xs text-muted-foreground">{L('مفيش فترة قبلها نقارن بيها', 'No earlier period to compare')}</span>;
	if (!before) return <span className="text-xs text-muted-foreground">{L('قبلها كان صفر', 'It was zero before')}</span>;
	const diff = Math.round(((now - before) / before) * 100);
	const Icon = diff > 0 ? ArrowUp : diff < 0 ? ArrowDown : Minus;
	const tone = !diff || !good ? 'text-muted-foreground' : (diff > 0) === (good === 'up') ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400';
	return <span className={`inline-flex items-center gap-1 text-xs ${tone}`}><Icon className="size-3.5" aria-hidden />{diff ? L(`${diff > 0 ? 'أعلى' : 'أقل'} ${Math.abs(diff)}% من الفترة اللي قبلها`, `${Math.abs(diff)}% ${diff > 0 ? 'higher' : 'lower'} than the period before`) : L('زي الفترة اللي قبلها', 'Same as the period before')}</span>;
}

/** One measure per chart and one colour. Time runs left to right, the way the ad managers draw it. */
function Bars({ data, value, format, title }) {
	const [at, setAt] = useState(null);
	const max = Math.max(...data.map(value), 1);
	const shown = at === null ? null : data[at];
	return (
		<figure className="min-w-0">
			<figcaption className="mb-2 flex flex-wrap justify-between gap-2 text-sm">
				<span className="font-medium">{title}</span>
				<span className="tabular-nums text-muted-foreground" aria-live="polite">{shown ? `${day(shown.day)}: ${format(value(shown))}` : `${L('أعلى يوم:', 'Highest day:')} ${format(max === 1 && !data.some(value) ? 0 : max)}`}</span>
			</figcaption>
			<div dir="ltr" className="flex h-32 items-end gap-0.5 border-b" onPointerLeave={() => setAt(null)}>
				{data.map((d, i) => (
					<button key={d.day} type="button" aria-label={`${day(d.day)}: ${format(value(d))}`} onPointerEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} className="flex h-full min-w-0 flex-1 items-end justify-center focus-visible:outline-2 focus-visible:outline-[var(--color-primary-600)]">
						<span className={`block w-full max-w-6 rounded-t bg-[var(--color-primary-600)] ${at !== null && at !== i ? 'opacity-40' : ''}`} style={{ height: value(d) ? `max(2px, ${(value(d) / max) * 100}%)` : 0 }} />
					</button>
				))}
			</div>
			<div dir="ltr" className="mt-1 flex justify-between text-xs text-muted-foreground"><span>{day(data[0].day)}</span><span>{day(data[data.length - 1].day)}</span></div>
		</figure>
	);
}

function Recommendation({ r, onApproval }) {
	const act = useAct();
	const [no, setNo] = useState(false);
	const [note, setNote] = useState('');
	const p = r.payload;
	const CONFIDENCE = confidence(), ACTIONS = actions();
	const decide = accept => act.mutate({ path: `recommendations/${r.id}`, body: { accept, note } }, { onSuccess: res => { if (res.outcome?.type === 'approval') onApproval(res.outcome); } });
	const effect = p.action === 'pause' && p.campaignId ? L('لو وافقت: الحملة هتقف فوراً.', 'If you accept: the campaign stops at once.') : p.action === 'raise' && p.campaignId ? L('لو وافقت: هتشوف شاشة موافقة بالميزانية الجديدة قبل أي تغيير.', 'If you accept: you will see an approval screen with the new budget before anything changes.') : L('لو وافقت: هتنزلك مهمة النهارده. مفيش حاجة هتتغير على المنصة.', 'If you accept: a task is added for today. Nothing changes on the platform.');
	return (
		<li className="py-4 first:pt-0 last:pb-0">
			<div className="mb-2 flex flex-wrap items-center gap-2"><Tag>{ACTIONS[p.action]}</Tag><Tag tone={CONFIDENCE[p.confidence][1]}>{CONFIDENCE[p.confidence][0]}</Tag><span className="text-sm text-muted-foreground">{p.campaign}</span></div>
			<h3 className="font-semibold">{p.problem}</h3>
			<dl className="mt-2 grid gap-2 text-sm leading-6 md:grid-cols-3">
				{[[L('الدليل', 'Evidence'), p.evidence], [L('الاقتراح', 'Suggestion'), p.suggestion], [L('المخاطرة', 'Risk'), p.risk]].map(([k, v]) => <div key={k}><dt className="font-medium">{k}</dt><dd className="text-muted-foreground">{v}</dd></div>)}
			</dl>
			<p className="mt-2 text-xs text-muted-foreground">{L(`مبني على ${num(p.dataSize.days)} يوم، و${num(p.dataSize.clicks)} ضغطة، و${num(p.dataSize.purchases)} بيعة. المراجعة الجاية ${day(p.reviewOn)}.`, `Based on ${num(p.dataSize.days)} days, ${num(p.dataSize.clicks)} clicks and ${num(p.dataSize.purchases)} sales. Next review ${day(p.reviewOn)}.`)} {effect}</p>
			{no && <div className="mt-3 max-w-md"><Field label={L('ليه لأ؟ (اختياري، بيتسجل في الدروس)', 'Why not? (optional, saved in your lessons)')}>{id => <Input id={id} value={note} maxLength={1000} onChange={e => setNote(e.target.value)} />}</Field></div>}
			<div className="mt-3 flex flex-wrap gap-2">
				{no ? <><Btn small busy={act.isPending} onClick={() => decide(false)}>{L('سجّل الرفض', 'Record the decline')}</Btn><Btn small kind="quiet" onClick={() => setNo(false)}>{L('رجوع', 'Back')}</Btn></> : <><Btn small kind="main" busy={act.isPending} onClick={() => decide(true)}>{L('موافق', 'Accept')}</Btn><Btn small onClick={() => setNo(true)}>{L('لأ', 'Decline')}</Btn></>}
			</div>
		</li>
	);
}

function Notes({ notes, decided }) {
	const act = useAct();
	const [kind, setKind] = useState('worked');
	const [title, setTitle] = useState('');
	return (
		<Panel title={L('سجل الدروس', 'Lessons log')} hint={L('إيه نجح وإيه فشل. ارجعله قبل أي حملة جديدة.', 'What worked and what failed. Read it before any new campaign.')}>
			<form className="mb-4 flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); act.mutate({ path: 'results/notes', body: { kind, title }, success: L('اتسجل', 'Saved') }, { onSuccess: () => setTitle('') }); }}>
				<Choices label={L('النوع', 'Type')} options={[['worked', L('نجح', 'Worked')], ['failed', L('فشل', 'Failed')]]} value={kind} onChange={setKind} />
				<Input aria-label={L('اتعلمت إيه؟', 'What did you learn?')} placeholder={L('اتعلمت إيه؟', 'What did you learn?')} value={title} maxLength={500} onChange={e => setTitle(e.target.value)} className="min-w-48 flex-1" />
				<Btn type="submit" busy={act.isPending} disabled={!title.trim()}>{L('سجّل', 'Save')}</Btn>
			</form>
			<ul className="divide-y text-sm leading-6">
				{notes.map(n => <li key={n.id} className="flex items-start gap-3 py-2"><Tag tone={n.kind === 'worked' ? 'ok' : 'danger'}>{n.kind === 'worked' ? L('نجح', 'Worked') : L('فشل', 'Failed')}</Tag><span className="min-w-0 flex-1">{n.title}</span><span className="text-xs text-muted-foreground">{day(n.created_at)}</span></li>)}
				{decided.map(r => <li key={r.id} className="flex items-start gap-3 py-2"><Tag>{r.status === 'accepted' ? L('وافقت', 'Accepted') : L('رفضت', 'Declined')}</Tag><span className="min-w-0 flex-1">{r.payload.problem}{r.note && <span className="block text-muted-foreground">{L('السبب:', 'Reason:')} {r.note}</span>}</span><span className="text-xs text-muted-foreground">{day(r.decided_at)}</span></li>)}
			</ul>
			{!notes.length && !decided.length && <p className="text-sm text-muted-foreground">{L('لسه مفيش دروس متسجلة.', 'No lessons recorded yet.')}</p>}
		</Panel>
	);
}

function Report({ o, job, hasData }) {
	const act = useAct();
	if (!o.project.isDemo && !o.aiConfigured) return null;
	const last = job('report');
	const r = last?.status === 'done' ? last.result : null;
	return (
		<Panel title={L('التقرير الأسبوعي', 'Weekly report')} hint={r ? L(`من ${day(r.from)} لـ ${day(r.to)}. الأرقام محسوبة بالكود، والمساعد بيشرحها بس.`, `From ${day(r.from)} to ${day(r.to)}. Numbers are computed by code; the assistant only explains them.`) : L('شرح بسيط لآخر 7 أيام.', 'A plain explanation of the last 7 days.')} actions={<Btn small icon={FileText} busy={last?.status === 'running' || act.isPending} disabled={!hasData} onClick={() => act.mutate({ path: 'results/report' })}>{r ? L('اكتبه تاني', 'Write it again') : L('اكتب التقرير', 'Write the report')}</Btn>}>
			<JobSteps job={last} />
			{r ? (
				<div className="space-y-4 text-sm leading-7">
					<p className="text-base font-semibold">{r.report.headline}</p>
					<div className="grid gap-4 md:grid-cols-3">{[[L('حصل إيه', 'What happened'), r.report.what_happened], [L('ليه', 'Why'), r.report.why], [L('الأسبوع الجاي', 'Next week'), r.report.next_week]].map(([t, l]) => <div key={t}><h4 className="font-semibold">{t}</h4><ul className="list-disc ps-5">{l.map((x, i) => <li key={i}>{x}</li>)}</ul></div>)}</div>
					<Note>{L('الدرس:', 'Lesson:')} {r.report.lesson}</Note>
				</div>
			) : !hasData ? <p className="text-sm text-muted-foreground">{L('التقرير محتاج أسبوع فيه إعلانات شغالة.', 'The report needs a week with running ads.')}</p> : null}
		</Panel>
	);
}

export default function Results({ o, go, job }) {
	const [days, setDays] = useState(7);
	const q = useMkt(`results?days=${days}`, { placeholderData: x => x });
	const act = useAct();
	const [approval, setApproval] = useState(null);
	const sync = <Btn small icon={RefreshCw} busy={act.isPending} onClick={() => act.mutate({ path: 'results/sync' })}>{L('حدّث دلوقتي', 'Refresh now')}</Btn>;
	return (
		<Load q={q}>
			{r => {
				const c = r.currency;
				const CONFIDENCE = confidence(), ACTIONS = actions();
				const t = r.current.totals, x = r.current.rates, b = r.previous;
				const max = r.economics?.maxCpaMinor || null;
				const chat = r.salesSource !== 'platform';
				const open = r.recommendations.filter(y => y.status === 'open');
				const cards = [
					{ title: L('الصرف', 'Spent'), value: money(t.spendMinor, c), now: t.spendMinor, before: b?.totals.spendMinor, good: null, say: L('اللي المنصة حسبته في الفترة دي.', 'What the platform counted in this period.') },
					{ title: <Term k="lead">{L('العملاء المحتملين', 'Leads')}</Term>, value: num(t.leads), now: t.leads, before: b?.totals.leads, good: 'up', say: t.leads ? L('ناس بدأت كلام معاك أو سابت بياناتها.', 'People who started a chat or left their details.') : L('لسه محدش كلمك من الإعلانات.', 'Nobody has contacted you from the ads yet.') },
					{ title: <Term k="CPL">{L('تكلفة العميل', 'Cost per lead')}</Term>, value: money(x.costPerLeadMinor, c), now: x.costPerLeadMinor, before: b?.rates.costPerLeadMinor, good: 'down', say: L('الحكم الحقيقي على تكلفة البيعة، مش العميل المحتمل.', 'The real verdict is the cost per sale, not per lead.') },
					{ title: L('المبيعات', 'Sales'), value: num(t.purchases), now: t.purchases, before: b?.totals.purchases, good: 'up', say: x.cpaMinor === null ? L('مفيش بيعة متسجلة، فمش قادرين نحكم.', 'No sale recorded, so we cannot judge.') : !max ? L(`البيعة بـ${money(x.cpaMinor, c)}. اكتب السعر والتكلفة عشان نقولك ده كويس ولا لأ.`, `A sale costs ${money(x.cpaMinor, c)}. Enter the price and cost so we can tell you whether that is good.`) : x.cpaMinor <= max ? L(`كويس: البيعة بـ${money(x.cpaMinor, c)}، أقل من حدك (${money(max, c)}).`, `Good: a sale costs ${money(x.cpaMinor, c)}, below your limit (${money(max, c)}).`) : L(`وحش: البيعة بـ${money(x.cpaMinor, c)}، أعلى من حدك (${money(max, c)}).`, `Bad: a sale costs ${money(x.cpaMinor, c)}, above your limit (${money(max, c)}).`) },
				];
				const steps = [[L('ظهور', 'Views'), t.impressions], [L('ضغطة', 'Clicks'), t.clicks], ...(chat ? [] : [[L('فتح الصفحة', 'Page opened'), t.landingViews]]), ...(t.leads || chat ? [[L('عميل محتمل', 'Leads'), t.leads]] : []), [L('بيعة', 'Sales'), t.purchases]];
				// The weakest step is only named when there is enough behind it to mean something.
				const falls = steps.slice(1).map(([name, n], i) => ({ name, from: steps[i][0], pct: steps[i][1] ? Math.round((n / steps[i][1]) * 1000) / 10 : null }));
				return (
					<>
						<div className="flex flex-wrap items-center justify-between gap-3">
							<Segment label={L('الفترة', 'Period')} options={[[7, L('7 أيام', '7 days')], [14, L('14 يوم', '14 days')], [30, L('30 يوم', '30 days')]]} value={days} onChange={setDays} />
							<div className="flex flex-wrap items-center gap-3"><span className="text-xs text-muted-foreground">{r.lastSyncAt ? `${L('آخر تحديث', 'Last update')} ${dateTime(r.lastSyncAt)}` : L('لسه ما حدثناش الأرقام', 'Numbers not refreshed yet')}{L('، بتوقيت ', ', time zone ')}{r.timezone}</span>{r.connected && sync}</div>
						</div>
						{r.errors.map(e => <Note key={e.provider} tone="warn" action={<Btn small onClick={() => go('connect')}>{L('افتح الربط', 'Open Connect')}</Btn>}>{L(`آخر تحديث من ${e.provider} فشل، فدي آخر أرقام حقيقية وصلت. السبب:`, `The last update from ${e.provider} failed, so these are the last real numbers we got. Reason:`)} {e.message}</Note>)}
						{act.data?.failed?.map(f => <Note key={f.provider} tone="danger">{f.provider}: {f.message}</Note>)}
						{r.otherCurrencies.length > 0 && <Note tone="warn">{L(`في أرقام بعملة تانية (${r.otherCurrencies.join('، ')}) مش محسوبة هنا. وحّد العملة في الإعدادات.`, `Some numbers are in another currency (${r.otherCurrencies.join(', ')}) and are not counted here. Use one currency in the settings.`)}</Note>}
						{!r.hasData ? (
							<Panel><Empty unlinked={!r.connected} title={r.connected ? L('لسه مفيش بيانات كفاية', 'Not enough data yet') : L('مفيش حساب إعلانات متوصل', 'No ad account connected')} text={r.connected ? L('مفيش ظهور ولا صرف في الفترة دي. لو الحملة شغالة، استنى يوم وحدّث.', 'No views or spend in this period. If a campaign is running, wait a day and refresh.') : L('وصّل ميتا للقراءة بس، والأرقام هتنزل هنا كل يوم. مش هنقدر نصرف ولا نعدل حاجة.', 'Connect Meta read-only and numbers arrive here every day. We cannot spend or change anything.')} action={r.connected ? sync : <Btn kind="main" onClick={() => go('connect')}>{L('وصّل ميتا', 'Connect Meta')}</Btn>} /></Panel>
						) : (
							<>
								<div className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2 lg:grid-cols-4">
									{cards.map((k, i) => <div key={i} className="space-y-1.5 bg-card p-4"><p className="text-sm text-muted-foreground">{k.title}</p><p className="text-2xl font-semibold tabular-nums">{k.value}</p><Change now={k.now} before={k.before} good={k.good} /><p className="text-xs leading-5 text-muted-foreground">{k.say}</p></div>)}
								</div>
								<Note>{r.confidence === 'low' ? L('البيانات لسه قليلة، فالأرقام دي للمتابعة مش للحكم.', 'There is little data yet, so these numbers are for watching, not judging.') : `${L('درجة الثقة:', 'Confidence:')} ${CONFIDENCE[r.confidence][0]}.`}{r.salesSource === 'leads' && L(' المبيعات هنا من لوحة العملاء (كل اللي علمت عليه "اشترى")، ومنهم اللي ممكن ما جاش من إعلان.', ' Sales here come from the leads board (everyone you marked "Bought"), and some may not have come from an ad.')}{x.profitMinor !== null && <> {L('المكسب بعد الإعلانات:', 'Profit after ads:')} <strong>{money(x.profitMinor, c)}</strong>.</>}</Note>
							</>
						)}
						{open.length > 0 && <Panel title={L('محتاج قرارك', 'Needs your decision')}><ul className="divide-y">{open.map(y => <Recommendation key={y.id} r={y} onApproval={setApproval} />)}</ul></Panel>}
						{r.hasData && (
							<>
								<Panel title={L('كل يوم', 'Day by day')}><div className="grid gap-6 md:grid-cols-2"><Bars data={r.daily} value={d => d.spendMinor} format={v => money(v, c)} title={L('الصرف', 'Spent')} /><Bars data={r.daily} value={d => d.leads} format={num} title={L('العملاء المحتملين', 'Leads')} /></div>
									<div className="mt-4"><Fold title={L('نفس الأرقام في جدول', 'The same numbers as a table')}><div className="overflow-x-auto"><table className="w-full text-sm tabular-nums"><thead><tr className="text-start text-muted-foreground"><th className="p-2 text-start font-medium">{L('اليوم', 'Day')}</th><th className="p-2 text-start font-medium">{L('الصرف', 'Spent')}</th><th className="p-2 text-start font-medium">{L('عملاء', 'Leads')}</th><th className="p-2 text-start font-medium">{L('مبيعات', 'Sales')}</th></tr></thead><tbody>{r.daily.map(d => <tr key={d.day} className="border-t"><td className="p-2">{day(d.day)}</td><td className="p-2">{money(d.spendMinor, c)}</td><td className="p-2">{num(d.leads)}</td><td className="p-2">{num(d.purchases)}</td></tr>)}</tbody></table></div></Fold></div>
								</Panel>
								<Panel title={<Term k="funnel">{L('الناس بتقف فين؟', 'Where do people stop?')}</Term>}>
									<ol className="space-y-3">
										{steps.map(([name, n], i) => <li key={name}><div className="flex flex-wrap items-baseline justify-between gap-2 text-sm"><span className="font-medium">{name}</span><span className="tabular-nums">{num(n)}{i > 0 && falls[i - 1].pct !== null && <span className="text-muted-foreground"> ({falls[i - 1].pct}% {L('من', 'of')} {falls[i - 1].from})</span>}</span></div></li>)}
									</ol>
									<p className="mt-3 text-xs text-muted-foreground"><Term k="CTR">{L('نسبة الضغط', 'Click rate')}</Term> {pct(x.ctrPct)}{L('، ', ', ')}<Term k="CPC">{L('الضغطة', 'cost per click')}</Term> {money(x.cpcMinor, c)}{L('، ', ', ')}<Term k="CPM">{L('ألف ظهور', 'per 1,000 views')}</Term> {money(x.cpmMinor, c)}{L('، ', ', ')}<Term k="ROAS">{L('العائد', 'return')}</Term> {x.roas === null ? L('مفيش بيانات', 'no data') : x.roas}.</p>
								</Panel>
								<Panel title={L('كل حملة', 'Each campaign')}>
									<ul className="divide-y">{r.campaigns.map(k => <li key={k.provider + k.ref} className="py-3"><div className="flex flex-wrap items-center gap-2"><strong className="min-w-0">{k.name}</strong>{k.inLearning && <Tag><Term k="learning">{L('بتتعلم', 'Learning')}</Term></Tag>}<Tag>{ACTIONS[k.advice.action]}</Tag></div><p className="mt-1 text-sm leading-6 text-muted-foreground">{L(`صرفت ${money(k.totals.spendMinor, c)}، ${num(k.totals.clicks)} ضغطة (${pct(k.rates.ctrPct)})، ${num(k.totals.leads)} عميل، ${num(k.totals.purchases)} بيعة${k.rates.cpaMinor !== null ? ` بـ${money(k.rates.cpaMinor, c)} للواحدة` : ''}.`, `Spent ${money(k.totals.spendMinor, c)}, ${num(k.totals.clicks)} clicks (${pct(k.rates.ctrPct)}), ${num(k.totals.leads)} leads, ${num(k.totals.purchases)} sales${k.rates.cpaMinor !== null ? ` at ${money(k.rates.cpaMinor, c)} each` : ''}.`)} {k.advice.problem}</p></li>)}</ul>
								</Panel>
							</>
						)}
						<Report o={o} job={job} hasData={r.hasData} />
						<Notes notes={r.notes} decided={r.recommendations.filter(y => ['accepted', 'rejected'].includes(y.status))} />
						{approval && <ApprovalDialog data={approval} onClose={() => setApproval(null)} />}
					</>
				);
			}}
		</Load>
	);
}

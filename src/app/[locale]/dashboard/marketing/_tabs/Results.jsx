'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, FileText, Minus, RefreshCw } from 'lucide-react';
import { dateTime, day, money, num, pct, useAct, useMkt } from '../_lib/api';
import { ApprovalDialog } from './Campaigns';
import { Btn, Choices, Empty, Field, Fold, Input, JobSteps, Load, Note, Panel, Tag, Term } from '../_components/ui';

const CONFIDENCE = { none: ['مفيش بيانات', 'info'], low: ['بيانات قليلة', 'warn'], medium: ['ثقة متوسطة', 'info'], high: ['ثقة عالية', 'ok'] };
const ACTIONS = { fix: 'صلّح', pause: 'وقّف', raise: 'زوّد', wait: 'استنى', keep: 'سيبها' };

/** `good` says which direction is good news; null means the change alone says nothing. */
function Change({ now, before, good }) {
	if (before === null || before === undefined || now === null || now === undefined) return <span className="text-xs text-muted-foreground">مفيش فترة قبلها نقارن بيها</span>;
	if (!before) return <span className="text-xs text-muted-foreground">قبلها كان صفر</span>;
	const diff = Math.round(((now - before) / before) * 100);
	const Icon = diff > 0 ? ArrowUp : diff < 0 ? ArrowDown : Minus;
	const tone = !diff || !good ? 'text-muted-foreground' : (diff > 0) === (good === 'up') ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400';
	return <span className={`inline-flex items-center gap-1 text-xs ${tone}`}><Icon className="size-3.5" aria-hidden />{diff ? `${diff > 0 ? 'أعلى' : 'أقل'} ${Math.abs(diff)}% من الفترة اللي قبلها` : 'زي الفترة اللي قبلها'}</span>;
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
				<span className="tabular-nums text-muted-foreground" aria-live="polite">{shown ? `${day(shown.day)}: ${format(value(shown))}` : `أعلى يوم: ${format(max === 1 && !data.some(value) ? 0 : max)}`}</span>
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
	const decide = accept => act.mutate({ path: `recommendations/${r.id}`, body: { accept, note } }, { onSuccess: res => { if (res.outcome?.type === 'approval') onApproval(res.outcome); } });
	const effect = p.action === 'pause' && p.campaignId ? 'لو وافقت: الحملة هتقف فوراً.' : p.action === 'raise' && p.campaignId ? 'لو وافقت: هتشوف شاشة موافقة بالميزانية الجديدة قبل أي تغيير.' : 'لو وافقت: هتنزلك مهمة النهارده. مفيش حاجة هتتغير على المنصة.';
	return (
		<li className="py-4 first:pt-0 last:pb-0">
			<div className="mb-2 flex flex-wrap items-center gap-2"><Tag>{ACTIONS[p.action]}</Tag><Tag tone={CONFIDENCE[p.confidence][1]}>{CONFIDENCE[p.confidence][0]}</Tag><span className="text-sm text-muted-foreground">{p.campaign}</span></div>
			<h3 className="font-semibold">{p.problem}</h3>
			<dl className="mt-2 grid gap-2 text-sm leading-6 md:grid-cols-3">
				{[['الدليل', p.evidence], ['الاقتراح', p.suggestion], ['المخاطرة', p.risk]].map(([k, v]) => <div key={k}><dt className="font-medium">{k}</dt><dd className="text-muted-foreground">{v}</dd></div>)}
			</dl>
			<p className="mt-2 text-xs text-muted-foreground">مبني على {num(p.dataSize.days)} يوم، و{num(p.dataSize.clicks)} ضغطة، و{num(p.dataSize.purchases)} بيعة. المراجعة الجاية {day(p.reviewOn)}. {effect}</p>
			{no && <div className="mt-3 max-w-md"><Field label="ليه لأ؟ (اختياري، بيتسجل في الدروس)">{id => <Input id={id} value={note} maxLength={1000} onChange={e => setNote(e.target.value)} />}</Field></div>}
			<div className="mt-3 flex flex-wrap gap-2">
				{no ? <><Btn small busy={act.isPending} onClick={() => decide(false)}>سجّل الرفض</Btn><Btn small kind="quiet" onClick={() => setNo(false)}>رجوع</Btn></> : <><Btn small kind="main" busy={act.isPending} onClick={() => decide(true)}>موافق</Btn><Btn small onClick={() => setNo(true)}>لأ</Btn></>}
			</div>
		</li>
	);
}

function Notes({ notes, decided }) {
	const act = useAct();
	const [kind, setKind] = useState('worked');
	const [title, setTitle] = useState('');
	return (
		<Panel title="سجل الدروس" hint="إيه نجح وإيه فشل. ارجعله قبل أي حملة جديدة.">
			<form className="mb-4 flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); act.mutate({ path: 'results/notes', body: { kind, title }, success: 'اتسجل' }, { onSuccess: () => setTitle('') }); }}>
				<Choices label="النوع" options={[['worked', 'نجح'], ['failed', 'فشل']]} value={kind} onChange={setKind} />
				<Input aria-label="اتعلمت إيه؟" placeholder="اتعلمت إيه؟" value={title} maxLength={500} onChange={e => setTitle(e.target.value)} className="min-w-48 flex-1" />
				<Btn type="submit" busy={act.isPending} disabled={!title.trim()}>سجّل</Btn>
			</form>
			<ul className="divide-y text-sm leading-6">
				{notes.map(n => <li key={n.id} className="flex items-start gap-3 py-2"><Tag tone={n.kind === 'worked' ? 'ok' : 'danger'}>{n.kind === 'worked' ? 'نجح' : 'فشل'}</Tag><span className="min-w-0 flex-1">{n.title}</span><span className="text-xs text-muted-foreground">{day(n.created_at)}</span></li>)}
				{decided.map(r => <li key={r.id} className="flex items-start gap-3 py-2"><Tag>{r.status === 'accepted' ? 'وافقت' : 'رفضت'}</Tag><span className="min-w-0 flex-1">{r.payload.problem}{r.note && <span className="block text-muted-foreground">السبب: {r.note}</span>}</span><span className="text-xs text-muted-foreground">{day(r.decided_at)}</span></li>)}
			</ul>
			{!notes.length && !decided.length && <p className="text-sm text-muted-foreground">لسه مفيش دروس متسجلة.</p>}
		</Panel>
	);
}

function Report({ o, job, hasData }) {
	const act = useAct();
	const last = job('report');
	const r = last?.status === 'done' ? last.result : null;
	return (
		<Panel title="التقرير الأسبوعي" hint={r ? `من ${day(r.from)} لـ ${day(r.to)}. الأرقام محسوبة بالكود، والمساعد بيشرحها بس.` : 'شرح بالعربي البسيط لآخر 7 أيام.'} actions={<Btn small icon={FileText} busy={last?.status === 'running' || act.isPending} disabled={!hasData || (!o.project.isDemo && !o.aiConfigured)} onClick={() => act.mutate({ path: 'results/report' })}>{r ? 'اكتبه تاني' : 'اكتب التقرير'}</Btn>}>
			<JobSteps job={last} />
			{r ? (
				<div className="space-y-4 text-sm leading-7">
					<p className="text-base font-semibold">{r.report.headline}</p>
					<div className="grid gap-4 md:grid-cols-3">{[['حصل إيه', r.report.what_happened], ['ليه', r.report.why], ['الأسبوع الجاي', r.report.next_week]].map(([t, l]) => <div key={t}><h4 className="font-semibold">{t}</h4><ul className="list-disc ps-5">{l.map((x, i) => <li key={i}>{x}</li>)}</ul></div>)}</div>
					<Note>الدرس: {r.report.lesson}</Note>
				</div>
			) : !hasData ? <p className="text-sm text-muted-foreground">التقرير محتاج أسبوع فيه إعلانات شغالة.</p> : !o.project.isDemo && !o.aiConfigured ? <p className="text-sm text-muted-foreground">التقرير محتاج مفتاح Claude على السيرفر.</p> : null}
		</Panel>
	);
}

export default function Results({ o, go, job }) {
	const [days, setDays] = useState(7);
	const q = useMkt(`results?days=${days}`, { placeholderData: x => x });
	const act = useAct();
	const [approval, setApproval] = useState(null);
	const sync = <Btn small icon={RefreshCw} busy={act.isPending} onClick={() => act.mutate({ path: 'results/sync' }, { onSuccess: r => r })}>حدّث دلوقتي</Btn>;
	return (
		<Load q={q}>
			{r => {
				const c = r.currency;
				const t = r.current.totals, x = r.current.rates, b = r.previous;
				const max = r.economics?.maxCpaMinor || null;
				const chat = r.salesSource !== 'platform';
				const open = r.recommendations.filter(y => y.status === 'open');
				const cards = [
					{ title: 'الصرف', value: money(t.spendMinor, c), now: t.spendMinor, before: b?.totals.spendMinor, good: null, say: 'اللي المنصة حسبته في الفترة دي.' },
					{ title: <Term k="lead">العملاء المحتملين</Term>, value: num(t.leads), now: t.leads, before: b?.totals.leads, good: 'up', say: t.leads ? 'ناس بدأت كلام معاك أو سابت بياناتها.' : 'لسه محدش كلمك من الإعلانات.' },
					{ title: <Term k="CPL">تكلفة العميل</Term>, value: money(x.costPerLeadMinor, c), now: x.costPerLeadMinor, before: b?.rates.costPerLeadMinor, good: 'down', say: 'الحكم الحقيقي على تكلفة البيعة، مش العميل المحتمل.' },
					{ title: 'المبيعات', value: num(t.purchases), now: t.purchases, before: b?.totals.purchases, good: 'up', say: x.cpaMinor === null ? 'مفيش بيعة متسجلة، فمش قادرين نحكم.' : !max ? `البيعة بـ${money(x.cpaMinor, c)}. اكتب السعر والتكلفة عشان نقولك ده كويس ولا لأ.` : x.cpaMinor <= max ? `كويس: البيعة بـ${money(x.cpaMinor, c)}، أقل من حدك (${money(max, c)}).` : `وحش: البيعة بـ${money(x.cpaMinor, c)}، أعلى من حدك (${money(max, c)}).` },
				];
				const steps = [['ظهور', t.impressions], ['ضغطة', t.clicks], ...(chat ? [] : [['فتح الصفحة', t.landingViews]]), ...(t.leads || chat ? [['عميل محتمل', t.leads]] : []), ['بيعة', t.purchases]];
				// The weakest step is only named when there is enough behind it to mean something.
				const falls = steps.slice(1).map(([name, n], i) => ({ name, from: steps[i][0], pct: steps[i][1] ? Math.round((n / steps[i][1]) * 1000) / 10 : null }));
				return (
					<>
						<div className="flex flex-wrap items-center justify-between gap-3">
							<Choices label="الفترة" options={[[7, '7 أيام'], [14, '14 يوم'], [30, '30 يوم']]} value={days} onChange={setDays} />
							<div className="flex flex-wrap items-center gap-3"><span className="text-xs text-muted-foreground">{r.lastSyncAt ? `آخر تحديث ${dateTime(r.lastSyncAt)}` : 'لسه ما حدثناش الأرقام'}، بتوقيت {r.timezone}</span>{r.connected && sync}</div>
						</div>
						{r.errors.map(e => <Note key={e.provider} tone="warn" action={<Btn small onClick={() => go('connect')}>افتح الربط</Btn>}>آخر تحديث من {e.provider} فشل، فدي آخر أرقام حقيقية وصلت. السبب: {e.message}</Note>)}
						{act.data?.failed?.map(f => <Note key={f.provider} tone="danger">{f.provider}: {f.message}</Note>)}
						{r.otherCurrencies.length > 0 && <Note tone="warn">في أرقام بعملة تانية ({r.otherCurrencies.join('، ')}) مش محسوبة هنا. وحّد العملة في الإعدادات.</Note>}
						{!r.hasData ? (
							<Panel><Empty unlinked={!r.connected} title={r.connected ? 'لسه مفيش بيانات كفاية' : 'مفيش حساب إعلانات متوصل'} text={r.connected ? 'مفيش ظهور ولا صرف في الفترة دي. لو الحملة شغالة، استنى يوم وحدّث.' : 'وصّل ميتا للقراءة بس، والأرقام هتنزل هنا كل يوم. مش هنقدر نصرف ولا نعدل حاجة.'} action={r.connected ? sync : <Btn kind="main" onClick={() => go('connect')}>وصّل ميتا</Btn>} /></Panel>
						) : (
							<>
								<div className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2 lg:grid-cols-4">
									{cards.map((k, i) => <div key={i} className="space-y-1.5 bg-background p-4"><p className="text-sm text-muted-foreground">{k.title}</p><p className="text-2xl font-semibold tabular-nums">{k.value}</p><Change now={k.now} before={k.before} good={k.good} /><p className="text-xs leading-5 text-muted-foreground">{k.say}</p></div>)}
								</div>
								<Note>{r.confidence === 'low' ? 'البيانات لسه قليلة، فالأرقام دي للمتابعة مش للحكم.' : `درجة الثقة: ${CONFIDENCE[r.confidence][0]}.`}{r.salesSource === 'leads' && ' المبيعات هنا من لوحة العملاء (كل اللي علمت عليه "اشترى")، ومنهم اللي ممكن ما جاش من إعلان.'}{x.profitMinor !== null && <> المكسب بعد الإعلانات: <strong>{money(x.profitMinor, c)}</strong>.</>}</Note>
							</>
						)}
						{open.length > 0 && <Panel title="محتاج قرارك"><ul className="divide-y">{open.map(y => <Recommendation key={y.id} r={y} onApproval={setApproval} />)}</ul></Panel>}
						{r.hasData && (
							<>
								<Panel title="كل يوم"><div className="grid gap-6 md:grid-cols-2"><Bars data={r.daily} value={d => d.spendMinor} format={v => money(v, c)} title="الصرف" /><Bars data={r.daily} value={d => d.leads} format={num} title="العملاء المحتملين" /></div>
									<div className="mt-4"><Fold title="نفس الأرقام في جدول"><div className="overflow-x-auto"><table className="w-full text-sm tabular-nums"><thead><tr className="text-start text-muted-foreground"><th className="p-2 text-start font-medium">اليوم</th><th className="p-2 text-start font-medium">الصرف</th><th className="p-2 text-start font-medium">عملاء</th><th className="p-2 text-start font-medium">مبيعات</th></tr></thead><tbody>{r.daily.map(d => <tr key={d.day} className="border-t"><td className="p-2">{day(d.day)}</td><td className="p-2">{money(d.spendMinor, c)}</td><td className="p-2">{num(d.leads)}</td><td className="p-2">{num(d.purchases)}</td></tr>)}</tbody></table></div></Fold></div>
								</Panel>
								<Panel title={<Term k="funnel">الناس بتقف فين؟</Term>}>
									<ol className="space-y-3">
										{steps.map(([name, n], i) => <li key={name}><div className="flex flex-wrap items-baseline justify-between gap-2 text-sm"><span className="font-medium">{name}</span><span className="tabular-nums">{num(n)}{i > 0 && falls[i - 1].pct !== null && <span className="text-muted-foreground"> ({falls[i - 1].pct}% من {falls[i - 1].from})</span>}</span></div></li>)}
									</ol>
									<p className="mt-3 text-xs text-muted-foreground"><Term k="CTR">نسبة الضغط</Term> {pct(x.ctrPct)}، <Term k="CPC">الضغطة</Term> بـ{money(x.cpcMinor, c)}، <Term k="CPM">ألف ظهور</Term> بـ{money(x.cpmMinor, c)}، <Term k="ROAS">العائد</Term> {x.roas === null ? 'مفيش بيانات' : x.roas}.</p>
								</Panel>
								<Panel title="كل حملة">
									<ul className="divide-y">{r.campaigns.map(k => <li key={k.provider + k.ref} className="py-3"><div className="flex flex-wrap items-center gap-2"><strong className="min-w-0">{k.name}</strong>{k.inLearning && <Tag><Term k="learning">بتتعلم</Term></Tag>}<Tag>{ACTIONS[k.advice.action]}</Tag></div><p className="mt-1 text-sm leading-6 text-muted-foreground">صرفت {money(k.totals.spendMinor, c)}، {num(k.totals.clicks)} ضغطة ({pct(k.rates.ctrPct)})، {num(k.totals.leads)} عميل، {num(k.totals.purchases)} بيعة{k.rates.cpaMinor !== null && ` بـ${money(k.rates.cpaMinor, c)} للواحدة`}. {k.advice.problem}</p></li>)}</ul>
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

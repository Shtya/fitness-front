'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, Clock, Pause, Play, Plus, ShieldCheck, Trash2, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { dateTime, day, money, readError, useAct, useMkt } from '../_lib/api';
import { L } from '../_lib/i18n';
import { Btn, Choices, Confirm, Empty, Field, Fold, fwd, Input, Load, Modal, Note, Out, Panel, Tag, Term } from '../_components/ui';
import { countries, MoneyBox } from './Project';

const goals = () => [['messages', L('محادثات واتساب', 'WhatsApp chats')], ['sales', L('مبيعات على الموقع', 'Website sales')], ['leads', L('بيانات عملاء من الموقع', 'Leads from the website')], ['traffic', L('زيارات للموقع', 'Website visits')]];
const goalName = g => goals().find(x => x[0] === g)?.[1] || g;
const campaignStatus = () => ({ draft: [L('مسودة', 'Draft'), 'info'], creating: [L('بتتعمل', 'Being created'), 'warn'], paused: [L('متوقفة', 'Paused'), 'info'], launching: [L('بتشتغل دلوقتي', 'Starting'), 'warn'], active: [L('شغالة', 'Running'), 'ok'] });
const steps = () => [L('الهدف', 'Goal'), L('الجمهور', 'Audience'), L('الميزانية', 'Budget'), L('الإعلانات', 'Ads'), L('مراجعة', 'Review')];

function Wizard({ o, go, initial, onClose }) {
	const act = useAct();
	const content = useMkt('content');
	const COUNTRIES = countries();
	const STEPS = steps();
	const { brief, economics } = o.project;
	const c = o.settings.currency;
	const suggested = brief.saleHappensOn === 'site' ? 'sales' : 'messages';
	const monthly = brief.monthlyBudgetMinor || 0;
	const hint = monthly ? Math.floor(monthly / 30 / 100) * 100 : null;
	const [step, setStep] = useState(0);
	const [d, setD] = useState(() => initial ? {
		name: initial.name, objective: initial.objective, ...initial.config, dailyBudgetMinor: initial.daily_budget_minor, startsOn: initial.starts_on, endsOn: initial.ends_on, contentIds: initial.ads.map(a => a.content_item_id).filter(Boolean),
	} : { name: `${brief.product || L('حملة', 'Campaign')} ${o.today}`.slice(0, 120), objective: suggested, countries: brief.countryCodes.length ? brief.countryCodes : ['EG'], ageMin: 22, ageMax: 50, dailyBudgetMinor: hint, startsOn: null, endsOn: null, link: brief.saleLink, contentIds: [], replyReady: false });
	const set = patch => setD(x => ({ ...x, ...patch }));
	const chat = d.objective === 'messages';
	const ads = (content.data || []).filter(i => i.kind === 'ad_copy' && ['approved', 'scheduled', 'published'].includes(i.status));
	const valid = [
		Boolean(d.objective && d.name.trim() && (chat || /^https:\/\/\S+\.\S+/.test(d.link))),
		d.countries.length > 0 && d.ageMin >= 18 && d.ageMax <= 65 && d.ageMin <= d.ageMax,
		d.dailyBudgetMinor > 0 && (!d.endsOn || d.endsOn >= (d.startsOn || o.today)),
		d.contentIds.length > 0,
		true,
	];
	const worst = Math.ceil((d.dailyBudgetMinor || 0) * (1 + o.settings.platformOverspendPct / 100));
	const save = () => act.mutate({ method: initial ? 'put' : 'post', path: initial ? `campaigns/${initial.id}` : 'campaigns', body: d, success: L('الحملة اتحفظت مسودة. لسه ما وصلتش للمنصة.', 'Saved as a draft. Nothing has reached the platform yet.') }, { onSuccess: r => onClose(r.id) });

	return (
		<Panel title={initial ? L('تعديل الحملة', 'Edit campaign') : L('حملة جديدة', 'New campaign')} actions={<Btn small kind="quiet" onClick={() => onClose()}>{L('إلغاء', 'Cancel')}</Btn>}>
			<ol className="mb-6 grid grid-cols-5 gap-2">
				{STEPS.map((s, i) => (
					<li key={s} aria-current={i === step ? 'step' : undefined} className="min-w-0">
						<div className={cn('h-1.5 rounded-full', i < step ? 'bg-emerald-500' : i === step ? 'bg-[var(--color-primary-600)]' : 'bg-muted')} />
						<p className={cn('mt-1.5 flex items-center gap-1 truncate text-xs', i === step ? 'font-semibold text-foreground' : 'text-muted-foreground')}>{i < step && <Check className="size-3.5 shrink-0 text-emerald-600" aria-hidden />}{i + 1}. {s}</p>
					</li>
				))}
			</ol>
			<div className="min-h-56 space-y-4">
				{step === 0 && (
					<>
						<Choices label={L('الهدف', 'Goal')} options={goals()} value={d.objective} onChange={objective => set({ objective })} />
						<Note>{L('ترشيحنا:', 'Our suggestion:')} <strong>{goalName(suggested)}</strong>. {brief.saleHappensOn === 'site' ? L('لأن البيع عندك على الموقع. محتاج القياس يكون شغال الأول.', 'Because you sell on a website. Tracking must work first.') : L('لأن البيع عندك بيتم في كلام مع العميل.', 'Because your sales happen in conversation.')}{d.objective !== suggested && d.objective === 'traffic' && L(' الزيارات أرخص، بس مش معناها بيع.', ' Visits are cheaper, but they do not mean sales.')}</Note>
						{!chat && <Field label={L('لينك الصفحة', 'Page link')} required hint={L('هنزود عليه كلمات UTM لوحدنا عشان نعرف الزيارة جت منين.', 'We add UTM words to it so we know where visits came from.')}>{id => <Input id={id} dir="ltr" type="url" value={d.link} onChange={e => set({ link: e.target.value.trim() })} placeholder="https://" />}</Field>}
						<Field label={L('اسم الحملة (ليك إنت بس)', 'Campaign name (only for you)')}>{id => <Input id={id} value={d.name} maxLength={120} onChange={e => set({ name: e.target.value })} />}</Field>
					</>
				)}
				{step === 1 && (
					<>
						<Field label={L('البلاد', 'Countries')} what={L('الأماكن اللي الإعلان يظهر فيها.', 'Where the ad is shown.')} why={L('كل ضغطة من مكان مش بتوصله فلوس ضايعة.', 'Every click from a place you do not deliver to is wasted money.')}>{() => <Choices multi label={L('البلاد', 'Countries')} options={COUNTRIES} value={d.countries} onChange={list => set({ countries: list })} />}</Field>
						<div className="grid max-w-sm grid-cols-2 gap-4">
							<Field label={L('من سن', 'From age')}>{id => <Input id={id} type="number" min={18} max={65} value={d.ageMin} onChange={e => set({ ageMin: Number(e.target.value) })} />}</Field>
							<Field label={L('لحد سن', 'To age')}>{id => <Input id={id} type="number" min={18} max={65} value={d.ageMax} onChange={e => set({ ageMax: Number(e.target.value) })} />}</Field>
						</div>
						<Note>{L('ترشيحنا: سيب', 'Our suggestion: keep the')} <Term k="audience">{L('الجمهور', 'audience')}</Term> {L('واسع. النص نفسه هو اللي بيختار الناس، والتضييق الزيادة بيغلّي الإعلان.', 'broad. The text itself picks the people, and narrowing too much makes the ad more expensive.')}</Note>
					</>
				)}
				{step === 2 && (
					<>
						<Field label={L('الميزانية في اليوم', 'Daily budget')} required what={L('المبلغ اللي المنصة تصرفه في اليوم الواحد.', 'What the platform spends in one day.')} why={L('ده اللي بيتحكم في الصرف كله.', 'This controls all the spending.')}>{id => <MoneyBox id={id} currency={c} value={d.dailyBudgetMinor} onChange={dailyBudgetMinor => set({ dailyBudgetMinor })} />}</Field>
						{hint && <Note>{L(`ترشيحنا: ${money(hint, c)} في اليوم، من ميزانيتك الشهرية ${money(monthly, c)}.`, `Our suggestion: ${money(hint, c)} a day, from your monthly budget of ${money(monthly, c)}.`)}</Note>}
						{d.dailyBudgetMinor > 0 && <p className="text-sm leading-6">{L('ممكن يوصل في يوم واحد لـ', 'One day can reach ')}<strong>{money(worst, c)}</strong>{L(`، لأن المنصة ممكن تزود ${o.settings.platformOverspendPct}% في الأيام الحلوة.`, `, because the platform may spend ${o.settings.platformOverspendPct}% more on good days.`)}</p>}
						{o.settings.dailyCapMinor ? worst > o.settings.dailyCapMinor && <Note tone="danger">{L(`ده أعلى من سقفك اليومي (${money(o.settings.dailyCapMinor, c)}). السيرفر هيرفض الحملة.`, `That is above your daily cap (${money(o.settings.dailyCapMinor, c)}). The server will refuse the campaign.`)}</Note> : <Note tone="warn" action={<Btn small onClick={() => go('connect')}>{L('حدد السقف', 'Set the cap')}</Btn>}>{L('لسه ما حددتش سقف الصرف. الحملة مش هتتعمل من غيره.', 'You have not set a spending cap yet. The campaign cannot be created without it.')}</Note>}
						{economics?.maxCpaMinor > 0 && d.dailyBudgetMinor > 0 && d.dailyBudgetMinor * 7 < economics.maxCpaMinor * o.settings.eventsPerAdSetWeek && d.objective === 'sales' && <Note tone="warn">{L(`الميزانية دي قليلة على هدف المبيعات. تقدير: ${Math.floor((d.dailyBudgetMinor * 7) / economics.maxCpaMinor)} بيعة في الأسبوع، والمجموعة محتاجة حوالي ${o.settings.eventsPerAdSetWeek} عشان تستقر.`, `This budget is small for a sales goal. Estimate: ${Math.floor((d.dailyBudgetMinor * 7) / economics.maxCpaMinor)} sales a week, while an ad set needs about ${o.settings.eventsPerAdSetWeek} to settle.`)}</Note>}
						<Fold title={L('إعدادات متقدمة', 'Advanced settings')}>
							<div className="grid gap-4 sm:grid-cols-2">
								<Field label={L('تبدأ يوم (اختياري)', 'Starts on (optional)')}>{id => <Input id={id} type="date" min={o.today} value={d.startsOn || ''} onChange={e => set({ startsOn: e.target.value || null })} />}</Field>
								<Field label={L('تخلص يوم (اختياري)', 'Ends on (optional)')}>{id => <Input id={id} type="date" min={d.startsOn || o.today} value={d.endsOn || ''} onChange={e => set({ endsOn: e.target.value || null })} />}</Field>
							</div>
							<p className="mt-3 text-sm text-muted-foreground">{L('الحملة فيها', 'The campaign has one')} <Term k="adset">{L('مجموعة إعلانية', 'ad set')}</Term> {L('واحدة. ده الأنسب للبداية.', '. That suits a start best.')}</p>
						</Fold>
					</>
				)}
				{step === 3 && (
					<Load q={content}>
						{() => ads.length ? (
							<>
								<Note>{L('ترشيحنا: إعلانين بفكرتين مختلفتين. أقصى عدد 5.', 'Our suggestion: two ads with two different ideas. At most 5.')}</Note>
								<ul className="space-y-2">
									{ads.map(i => {
										const on = d.contentIds.includes(i.id);
										return (
											<li key={i.id}>
												<label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${on ? 'border-[var(--color-primary-600)] bg-[color-mix(in_srgb,var(--color-primary-600)_6%,transparent)]' : 'hover:bg-muted'}`}>
													<input type="checkbox" className="mt-1.5 size-5 accent-[var(--color-primary-600)]" checked={on} disabled={!on && d.contentIds.length >= 5} onChange={() => set({ contentIds: on ? d.contentIds.filter(x => x !== i.id) : [...d.contentIds, i.id] })} />
													<span className="min-w-0 text-sm leading-6"><strong className="block">{i.title}</strong><span className="whitespace-pre-line text-muted-foreground">{i.body}</span>{!i.meta?.image_url && !o.project.isDemo && <span className="block text-amber-700 dark:text-amber-300">{L('من غير صورة', 'No picture')}</span>}</span>
												</label>
											</li>
										);
									})}
								</ul>
							</>
						) : <Empty title={L('مفيش نصوص إعلانات موافق عليها', 'No approved ad texts')} text={L('الإعلان لازم يتراجع ويتوافق عليه في المحتوى الأول.', 'An ad must be reviewed and approved in Content first.')} action={<Btn onClick={() => go('content')}>{L('افتح المحتوى', 'Open Content')}</Btn>} />}
					</Load>
				)}
				{step === 4 && (
					<>
						<dl className="divide-y text-sm">
							{[[L('الهدف', 'Goal'), goalName(d.objective)], [L('البلاد', 'Countries'), d.countries.map(x => COUNTRIES.find(y => y[0] === x)?.[1]).join(L('، ', ', '))], [L('السن', 'Age'), L(`من ${d.ageMin} لـ ${d.ageMax}`, `${d.ageMin} to ${d.ageMax}`)], [L('في اليوم', 'Per day'), L(`${money(d.dailyBudgetMinor, c)}، وبحد أقصى ${money(worst, c)}`, `${money(d.dailyBudgetMinor, c)}, at most ${money(worst, c)}`)], [L('المدة', 'Dates'), `${d.startsOn ? day(d.startsOn) : L('من وقت التشغيل', 'From start')} ${L('لحد', 'until')} ${d.endsOn ? day(d.endsOn) : L('ما توقفها', 'you stop it')}`], [L('الإعلانات', 'Ads'), `${d.contentIds.length}`]].map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-muted-foreground">{k}</dt><dd className="text-end font-medium">{v}</dd></div>)}
						</dl>
						<label className="flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm leading-6"><input type="checkbox" className="mt-1 size-5 accent-[var(--color-primary-600)]" checked={d.replyReady} onChange={e => set({ replyReady: e.target.checked })} /><span>{L('في حد هيرد على العملاء كل يوم، ومحضر أول رد.', 'Someone will answer customers every day, and the first reply is ready.')}</span></label>
					</>
				)}
			</div>
			<div className="mt-5 flex justify-between gap-2 border-t pt-4">
				<Btn disabled={step === 0} onClick={() => setStep(step - 1)}><ArrowLeft className={`size-4 ${fwd}`} aria-hidden />{L('السابق', 'Back')}</Btn>
				{step < 4 ? <Btn kind="main" disabled={!valid[step]} onClick={() => setStep(step + 1)}>{L('التالي', 'Next')}<ArrowRight className={`size-4 ${fwd}`} aria-hidden /></Btn> : <Btn kind="main" busy={act.isPending} disabled={!valid.every(Boolean)} onClick={save}>{L('احفظ المسودة', 'Save draft')}</Btn>}
			</div>
		</Panel>
	);
}

function Checks({ id, go }) {
	const q = useMkt(`campaigns/${id}/checks`, { staleTime: 0 });
	return (
		<div>
			<h4 className="mb-2 text-sm font-semibold">{L('الفحص قبل الإطلاق', 'Checks before launch')}</h4>
			<Load q={q} lines={1}>
				{list => (
					<ul className="divide-y">
						{list.map(x => (
							<li key={x.code} className="flex items-start gap-3 py-2 text-sm leading-6">
								{x.ok ? <CheckCircle2 className="mt-1 size-4 shrink-0 text-emerald-600" aria-label={L('تمام', 'OK')} /> : x.blocking ? <XCircle className="mt-1 size-4 shrink-0 text-red-600" aria-label={L('لازم يتصلح', 'Must be fixed')} /> : <Clock className="mt-1 size-4 shrink-0 text-amber-600" aria-label={L('تنبيه', 'Warning')} />}
								<span className="min-w-0 flex-1"><strong>{x.title}</strong><span className="block text-muted-foreground">{x.detail}</span></span>
								{!x.ok && <Btn small kind="quiet" onClick={() => go(['ads', 'images'].includes(x.code) ? 'content' : 'connect')}>{L('صلّح', 'Fix')}</Btn>}
							</li>
						))}
					</ul>
				)}
			</Load>
		</div>
	);
}

/** Everything the owner needs to know before money moves, in one screen. */
export function ApprovalDialog({ data, onClose }) {
	const act = useAct();
	const [error, setError] = useState('');
	const { approval, money: spend, spendCapSet, checks = [] } = data;
	const p = approval.payload;
	const c = p.currency;
	const launch = approval.action === 'launch';
	const demo = p.account === 'demo_account';
	const row = (k, v) => <div className="flex justify-between gap-4 py-2.5"><dt className="text-muted-foreground">{k}</dt><dd className="text-end font-semibold tabular-nums">{v}</dd></div>;
	return (
		<Modal wide open onClose={onClose} title={launch ? L('هتشغّل الحملة دي؟', 'Start this campaign?') : L('هتغيّر الميزانية؟', 'Change the budget?')} description={demo ? L('تجريبي: مفيش فلوس حقيقية هتتصرف.', 'Practice: no real money will be spent.') : launch ? L('أول ما توافق، الإعلانات هتظهر للناس والصرف هيبدأ من وسيلة الدفع اللي على الحساب.', 'As soon as you approve, the ads are shown and spending starts from the account\'s payment method.') : L('التغيير بيتنفذ فوراً على المنصة.', 'The change is applied on the platform at once.')}>
			<dl className="divide-y text-sm">
				{row(L('الحملة', 'Campaign'), p.name)}
				{row(L('على حساب', 'Account'), `${p.accountName} (${p.account})`)}
				{!launch && row(L('الميزانية دلوقتي', 'Budget now'), money(p.oldDailyMinor, c))}
				{row(launch ? L('في اليوم', 'Per day') : L('الميزانية الجديدة', 'New budget'), money(p.dailyMinor, c))}
				{row(L('أقصى صرف في اليوم لكل الحملات', 'Most per day for all campaigns'), money(spend.maxDayMinor, c))}
				{row(L('أقصى صرف متوقع لآخر الشهر', 'Most expected by month end'), `${money(spend.maxMonthMinor, c)} ${L('(تقدير)', '(estimate)')}`)}
				{row(L('سقفك', 'Your caps'), L(`${money(spend.dailyCapMinor, c)} في اليوم، ${money(spend.monthlyCapMinor, c)} في الشهر`, `${money(spend.dailyCapMinor, c)} a day, ${money(spend.monthlyCapMinor, c)} a month`))}
				{row(L('هتقف يوم', 'Stops on'), p.endsOn ? day(p.endsOn) : L('لما توقفها بنفسك', 'When you stop it'))}
			</dl>
			{launch && (
				<Fold title={L(`الإعلانات اللي هتظهر (${p.ads.length})`, `Ads that will be shown (${p.ads.length})`)} open>
					<ul className="space-y-3 text-sm leading-6">{p.ads.map(a => <li key={a.id} className="border-s-2 ps-3">{a.headline && <strong className="block">{a.headline}</strong>}<span className="whitespace-pre-line">{a.text}</span></li>)}</ul>
				</Fold>
			)}
			{checks.filter(x => !x.ok).map(x => <Note key={x.code} tone="warn">{x.title}: {x.detail}</Note>)}
			{spendCapSet === false && !demo && <Note tone="warn">{L('حساب ميتا نفسه مفيهوش حد صرف. ده خط دفاع تاني مهم: افتح إعدادات الدفع في مدير الإعلانات وحدد حد صرف للحساب.', 'The Meta account itself has no spending limit. That is an important second safeguard: open the payment settings in Ads Manager and set an account spending limit.')}</Note>}
			{error && <Note tone="danger">{error}</Note>}
			<p className="text-xs text-muted-foreground">{L('الموافقة دي لمرة واحدة وصالحة لحد', 'This approval is for one use and valid until')} {dateTime(approval.expires_at)}. {L('لو أي تفصيلة اتغيرت هنطلبها منك تاني.', 'If any detail changes we will ask you again.')}</p>
			<div className="flex flex-wrap justify-end gap-2 border-t pt-4">
				<Btn onClick={() => act.mutate({ path: `approvals/${approval.id}/reject`, success: L('مفيش حاجة اتغيرت', 'Nothing was changed') }, { onSettled: onClose })}>{L('لأ، مش دلوقتي', 'No, not now')}</Btn>
				<Btn kind="main" icon={launch ? Play : ShieldCheck} busy={act.isPending && act.variables?.path.endsWith('approve')} onClick={() => { setError(''); act.mutate({ path: `approvals/${approval.id}/approve`, quiet: true, success: launch ? L('الحملة شغالة', 'The campaign is running') : L('الميزانية اتغيرت', 'Budget changed') }, { onSuccess: onClose, onError: e => { const x = readError(e); setError([x.message, x.detail].filter(Boolean).join(' ')); } }); }}>{launch ? L('وافق وشغّل', 'Approve and start') : L('وافق وغيّر', 'Approve and change')}</Btn>
			</div>
		</Modal>
	);
}

function Budget({ x, onClose, onProposed }) {
	const act = useAct();
	const [value, setValue] = useState(x.daily_budget_minor);
	return (
		<Modal open onClose={onClose} title={L('تغيير الميزانية اليومية', 'Change the daily budget')} description={L(`دلوقتي ${money(x.daily_budget_minor, x.currency)}. هتشوف شاشة موافقة قبل أي تغيير.`, `Now ${money(x.daily_budget_minor, x.currency)}. You will see an approval screen before anything changes.`)}>
			<MoneyBox aria-label={L('الميزانية الجديدة', 'New budget')} currency={x.currency} value={value} onChange={setValue} />
			<div className="flex justify-end"><Btn kind="main" busy={act.isPending} disabled={!value || value === x.daily_budget_minor} onClick={() => act.mutate({ path: `campaigns/${x.id}/propose`, body: { action: 'budget', dailyBudgetMinor: value } }, { onSuccess: r => { onClose(); onProposed(r); } })}>{L('راجع التغيير', 'Review the change')}</Btn></div>
		</Modal>
	);
}

function Card({ x, go, onEdit, onApproval }) {
	const act = useAct();
	const STATUS = campaignStatus();
	const [open, setOpen] = useState(['draft', 'paused'].includes(x.status) && !x.launched_at);
	const [ask, setAsk] = useState(null);
	const [budget, setBudget] = useState(false);
	const [label, tone] = STATUS[x.status] || STATUS.draft;
	const path = `campaigns/${x.id}`;
	const busy = p => act.isPending && act.variables?.path === `${path}/${p}`;
	return (
		<Panel>
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="min-w-0">
					<div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{x.name}</h3><Tag tone={tone}>{label}</Tag></div>
					<p className="mt-1 text-sm text-muted-foreground">{goalName(x.objective)}{L('، ', ', ')}{L(`${money(x.daily_budget_minor, x.currency)} في اليوم`, `${money(x.daily_budget_minor, x.currency)} a day`)}{x.launched_at ? L(`، اشتغلت ${day(x.launched_at)}`, `, started ${day(x.launched_at)}`) : ''}</p>
					<p className="text-xs text-muted-foreground">{L('رقمها على المنصة:', 'Platform ID:')} <span dir="ltr">{x.platform_id || L('لسه ما اتعملتش', 'not created yet')}</span>{L('، ', ', ')}{L('التوقيت:', 'time zone:')} <span dir="ltr">{x.timezone}</span></p>
				</div>
				<div className="flex flex-wrap gap-2">
					{x.status === 'draft' && <><Btn small onClick={() => onEdit(x)}>{L('عدّل', 'Edit')}</Btn><Btn small kind="quiet" icon={Trash2} onClick={() => setAsk({ title: L('تمسح المسودة؟', 'Delete the draft?'), text: L('لسه ما وصلتش للمنصة، فمفيش حاجة هتتأثر هناك.', 'It never reached the platform, so nothing changes there.'), yes: L('امسح', 'Delete'), onYes: () => act.mutate({ method: 'delete', path, success: L('اتمسحت', 'Deleted') }) })}>{L('امسح', 'Delete')}</Btn><Btn kind="main" small busy={busy('create-paused')} onClick={() => act.mutate({ path: `${path}/create-paused`, success: L('اتعملت متوقفة. مش بتصرف حاجة.', 'Created paused. It spends nothing.') })}>{L('أنشئ متوقفة', 'Create paused')}</Btn></>}
					{x.status === 'paused' && <Btn kind="main" small icon={Play} busy={busy('propose')} onClick={() => act.mutate({ path: `${path}/propose`, body: { action: 'launch' } }, { onSuccess: onApproval })}>{L('راجع وشغّل', 'Review and start')}</Btn>}
					{['active', 'launching'].includes(x.status) && <><Btn small onClick={() => setBudget(true)}>{L('غيّر الميزانية', 'Change budget')}</Btn><Btn small kind="dangerPlain" icon={Pause} busy={busy('pause')} onClick={() => act.mutate({ path: `${path}/pause`, success: L('اتوقفت', 'Paused') })}>{L('وقّف', 'Pause')}</Btn></>}
				</div>
			</div>
			{x.last_error && <Note tone="danger" className="mt-3">{x.last_error}</Note>}
			<button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="mt-3 min-h-9 text-sm underline underline-offset-4">{open ? L('اخفي التفاصيل', 'Hide details') : L('التفاصيل', 'Details')}</button>
			{open && (
				<div className="mt-2 grid gap-6 border-t pt-4 md:grid-cols-2">
					<div><h4 className="mb-2 text-sm font-semibold">{L('الإعلانات', 'Ads')}</h4><ul className="space-y-3 text-sm leading-6">{x.ads.map(a => <li key={a.id}><strong>{a.name}</strong><span className="block whitespace-pre-line text-muted-foreground">{a.config.text}</span></li>)}</ul></div>
					{!x.launched_at && <Checks id={x.id} go={go} />}
				</div>
			)}
			<Confirm ask={ask} onClose={() => setAsk(null)} busy={act.isPending} />
			{budget && <Budget x={x} onClose={() => setBudget(false)} onProposed={onApproval} />}
		</Panel>
	);
}

export default function Campaigns({ o, go }) {
	const q = useMkt('campaigns');
	const act = useAct();
	const [wizard, setWizard] = useState(null);
	const [approval, setApproval] = useState(null);
	const caps = o.settings.dailyCapMinor && o.settings.monthlyCapMinor;
	if (wizard) return <Wizard o={o} go={go} initial={wizard.edit} onClose={() => setWizard(null)} />;
	return (
		<Load q={q}>
			{list => (
				<>
					{!o.writeEnabled && <Note tone="warn" action={<Btn small onClick={() => go('connect')}>{L('افتح الربط', 'Open Connect')}</Btn>}>{L('الربط مش مسموحله يعمل حملات لسه. تقدر تجهز المسودة، بس عشان تتعمل على ميتا لازم تفعّل صلاحية التعديل.', 'The connection may not create campaigns yet. You can prepare the draft, but to create it on Meta you must turn on edit permission.')}</Note>}
					{!caps && <Note tone="warn" action={<Btn small onClick={() => go('connect')}>{L('حدد السقف', 'Set the cap')}</Btn>}>{L('حدد', 'Set the daily and monthly')} <Term k="budgetCap">{L('سقف الصرف', 'spending cap')}</Term> {L('اليومي والشهري الأول. مفيش حملة هتتعمل من غيره.', 'first. No campaign can be created without it.')}</Note>}
					<div className="flex flex-wrap items-center justify-between gap-3">
						<ol className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
							{[L('مسودة', 'Draft'), <Term key="p" k="paused">{L('متوقفة على المنصة', 'Paused on the platform')}</Term>, L('موافقتك', 'Your approval'), L('تشتغل', 'Running')].map((s, i) => <li key={i} className="flex items-center gap-2">{i > 0 && <ArrowRight className={`size-3.5 ${fwd}`} aria-hidden />}<span className="rounded-full bg-muted px-2.5 py-1">{s}</span></li>)}
						</ol>
						<Btn kind="main" icon={Plus} onClick={() => setWizard({})}>{L('حملة جديدة', 'New campaign')}</Btn>
					</div>
					{list.length ? list.map(x => <Card key={x.id} x={x} go={go} onEdit={edit => setWizard({ edit })} onApproval={setApproval} />) : <Panel><Empty title={L('لسه مفيش حملات', 'No campaigns yet')} text={L('المعالج هياخدك في 5 خطوات. ولا مليم هيتصرف قبل موافقتك.', 'The wizard takes you through 5 steps. Not a cent is spent before you approve.')} action={<Btn kind="main" icon={Plus} onClick={() => setWizard({})}>{L('جهّز أول حملة', 'Prepare your first campaign')}</Btn>} /></Panel>}
					{!o.project.isDemo && <Fold title={L('خط دفاع تاني: حد صرف من ميتا نفسها', 'Second safeguard: a spending limit at Meta itself')}><div className="space-y-2 text-sm leading-7"><p>{L('السقف اللي هنا بيمنع أي حملة معمولة من التطبيق ده. حد الصرف في ميتا بيوقف الحساب كله، حتى لو الحملة معمولة من مكان تاني.', 'The cap here blocks any campaign made from this app. A spending limit at Meta stops the whole account, even for campaigns made elsewhere.')}</p><p>{L('افتح مدير الإعلانات، وروح لإعدادات الدفع بتاعة الحساب، وحدد حد صرف للحساب. لما الحساب يوصل له، كل الإعلانات بتقف.', 'Open Ads Manager, go to the account\'s payment settings, and set an account spending limit. When the account reaches it, every ad stops.')}</p><Out href="https://business.facebook.com/billing_hub/accounts/">{L('افتح إعدادات الدفع عند ميتا', 'Open Meta payment settings')}</Out></div></Fold>}
					{approval && <ApprovalDialog data={approval} onClose={() => { setApproval(null); act.reset(); }} />}
				</>
			)}
		</Load>
	);
}

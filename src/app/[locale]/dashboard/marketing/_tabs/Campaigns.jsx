'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Clock, Pause, Play, Plus, ShieldCheck, Trash2, XCircle } from 'lucide-react';
import { dateTime, day, fromMinor, money, readError, toMinor, useAct, useMkt } from '../_lib/api';
import { Btn, Choices, Confirm, Empty, Field, Fold, Input, Load, Modal, Note, Out, Panel, Tag, Term } from '../_components/ui';
import { COUNTRIES, MoneyBox } from './Project';

const GOALS = [['messages', 'محادثات واتساب'], ['sales', 'مبيعات على الموقع'], ['leads', 'بيانات عملاء من الموقع'], ['traffic', 'زيارات للموقع']];
const goalName = g => GOALS.find(x => x[0] === g)?.[1] || g;
const STATUS = { draft: ['مسودة', 'info'], creating: ['بتتعمل', 'warn'], paused: ['متوقفة', 'info'], launching: ['بتشتغل دلوقتي', 'warn'], active: ['شغالة', 'ok'] };
const STEPS = ['الهدف', 'الجمهور', 'الميزانية', 'الإعلانات', 'مراجعة'];

function Wizard({ o, go, initial, onClose }) {
	const act = useAct();
	const content = useMkt('content');
	const { brief, economics } = o.project;
	const c = o.settings.currency;
	const suggested = brief.saleHappensOn === 'site' ? 'sales' : 'messages';
	const monthly = brief.monthlyBudgetMinor || 0;
	const hint = monthly ? Math.floor(monthly / 30 / 100) * 100 : null;
	const [step, setStep] = useState(0);
	const [d, setD] = useState(() => initial ? {
		name: initial.name, objective: initial.objective, ...initial.config, dailyBudgetMinor: initial.daily_budget_minor, startsOn: initial.starts_on, endsOn: initial.ends_on, contentIds: initial.ads.map(a => a.content_item_id).filter(Boolean),
	} : { name: `${brief.product || 'حملة'} ${o.today}`.slice(0, 120), objective: suggested, countries: brief.countryCodes.length ? brief.countryCodes : ['EG'], ageMin: 22, ageMax: 50, dailyBudgetMinor: hint, startsOn: null, endsOn: null, link: brief.saleLink, contentIds: [], replyReady: false });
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
	const save = () => act.mutate({ method: initial ? 'put' : 'post', path: initial ? `campaigns/${initial.id}` : 'campaigns', body: d, success: 'الحملة اتحفظت مسودة. لسه ما وصلتش للمنصة.' }, { onSuccess: r => onClose(r.id) });

	return (
		<Panel title={initial ? 'تعديل الحملة' : 'حملة جديدة'} actions={<Btn small kind="quiet" onClick={() => onClose()}>إلغاء</Btn>}>
			<ol className="mb-5 flex flex-wrap gap-x-4 gap-y-2 text-sm">
				{STEPS.map((s, i) => <li key={s} aria-current={i === step ? 'step' : undefined} className={i === step ? 'font-semibold' : 'text-muted-foreground'}>{i + 1}. {s}{i < step ? ' ✓' : ''}</li>)}
			</ol>
			<div className="min-h-56 space-y-4">
				{step === 0 && (
					<>
						<Choices label="الهدف" options={GOALS} value={d.objective} onChange={objective => set({ objective })} />
						<Note>ترشيحنا: <strong>{goalName(suggested)}</strong>. {brief.saleHappensOn === 'site' ? 'لأن البيع عندك على الموقع. محتاج القياس يكون شغال الأول.' : 'لأن البيع عندك بيتم في كلام مع العميل.'}{d.objective !== suggested && d.objective === 'traffic' && ' الزيارات أرخص، بس مش معناها بيع.'}</Note>
						{!chat && <Field label="لينك الصفحة" required hint="هنزود عليه كلمات UTM لوحدنا عشان نعرف الزيارة جت منين.">{id => <Input id={id} dir="ltr" type="url" value={d.link} onChange={e => set({ link: e.target.value.trim() })} placeholder="https://" />}</Field>}
						<Field label="اسم الحملة (ليك إنت بس)">{id => <Input id={id} value={d.name} maxLength={120} onChange={e => set({ name: e.target.value })} />}</Field>
					</>
				)}
				{step === 1 && (
					<>
						<Field label="البلاد" what="الأماكن اللي الإعلان يظهر فيها." why="كل ضغطة من مكان مش بتوصله فلوس ضايعة.">{() => <Choices multi label="البلاد" options={COUNTRIES} value={d.countries} onChange={countries => set({ countries })} />}</Field>
						<div className="grid max-w-sm grid-cols-2 gap-4">
							<Field label="من سن">{id => <Input id={id} type="number" min={18} max={65} value={d.ageMin} onChange={e => set({ ageMin: Number(e.target.value) })} />}</Field>
							<Field label="لحد سن">{id => <Input id={id} type="number" min={18} max={65} value={d.ageMax} onChange={e => set({ ageMax: Number(e.target.value) })} />}</Field>
						</div>
						<Note>ترشيحنا: سيب <Term k="audience">الجمهور</Term> واسع. النص نفسه هو اللي بيختار الناس، والتضييق الزيادة بيغلّي الإعلان.</Note>
					</>
				)}
				{step === 2 && (
					<>
						<Field label="الميزانية في اليوم" required what="المبلغ اللي المنصة تصرفه في اليوم الواحد." why="ده اللي بيتحكم في الصرف كله.">{id => <MoneyBox id={id} currency={c} value={d.dailyBudgetMinor} onChange={dailyBudgetMinor => set({ dailyBudgetMinor })} />}</Field>
						{hint && <Note>ترشيحنا: {money(hint, c)} في اليوم، من ميزانيتك الشهرية {money(monthly, c)}.</Note>}
						{d.dailyBudgetMinor > 0 && <p className="text-sm leading-6">ممكن يوصل في يوم واحد لـ<strong>{money(worst, c)}</strong>، لأن المنصة ممكن تزود {o.settings.platformOverspendPct}% في الأيام الحلوة.</p>}
						{o.settings.dailyCapMinor ? worst > o.settings.dailyCapMinor && <Note tone="danger">ده أعلى من سقفك اليومي ({money(o.settings.dailyCapMinor, c)}). السيرفر هيرفض الحملة.</Note> : <Note tone="warn" action={<Btn small onClick={() => go('connect')}>حدد السقف</Btn>}>لسه ما حددتش سقف الصرف. الحملة مش هتتعمل من غيره.</Note>}
						{economics?.maxCpaMinor > 0 && d.dailyBudgetMinor > 0 && d.dailyBudgetMinor * 7 < economics.maxCpaMinor * o.settings.eventsPerAdSetWeek && d.objective === 'sales' && <Note tone="warn">الميزانية دي قليلة على هدف المبيعات. تقدير: {Math.floor((d.dailyBudgetMinor * 7) / economics.maxCpaMinor)} بيعة في الأسبوع، والمجموعة محتاجة حوالي {o.settings.eventsPerAdSetWeek} عشان تستقر.</Note>}
						<Fold title="إعدادات متقدمة">
							<div className="grid gap-4 sm:grid-cols-2">
								<Field label="تبدأ يوم (اختياري)">{id => <Input id={id} type="date" min={o.today} value={d.startsOn || ''} onChange={e => set({ startsOn: e.target.value || null })} />}</Field>
								<Field label="تخلص يوم (اختياري)">{id => <Input id={id} type="date" min={d.startsOn || o.today} value={d.endsOn || ''} onChange={e => set({ endsOn: e.target.value || null })} />}</Field>
							</div>
							<p className="mt-3 text-sm text-muted-foreground">الحملة فيها <Term k="adset">مجموعة إعلانية</Term> واحدة. ده الأنسب للبداية.</p>
						</Fold>
					</>
				)}
				{step === 3 && (
					<Load q={content}>
						{() => ads.length ? (
							<>
								<Note>ترشيحنا: إعلانين بفكرتين مختلفتين. أقصى عدد 5.</Note>
								<ul className="space-y-2">
									{ads.map(i => {
										const on = d.contentIds.includes(i.id);
										return (
											<li key={i.id}>
												<label className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${on ? 'border-[var(--color-primary-600)]' : 'hover:bg-muted'}`}>
													<input type="checkbox" className="mt-1.5 size-5 accent-[var(--color-primary-600)]" checked={on} disabled={!on && d.contentIds.length >= 5} onChange={() => set({ contentIds: on ? d.contentIds.filter(x => x !== i.id) : [...d.contentIds, i.id] })} />
													<span className="min-w-0 text-sm leading-6"><strong className="block">{i.title}</strong><span className="whitespace-pre-line text-muted-foreground">{i.body}</span>{!i.meta?.image_url && !o.project.isDemo && <span className="block text-amber-700 dark:text-amber-300">من غير صورة</span>}</span>
												</label>
											</li>
										);
									})}
								</ul>
							</>
						) : <Empty title="مفيش نصوص إعلانات موافق عليها" text="الإعلان لازم يتراجع ويتوافق عليه في المحتوى الأول." action={<Btn onClick={() => go('content')}>افتح المحتوى</Btn>} />}
					</Load>
				)}
				{step === 4 && (
					<>
						<dl className="divide-y text-sm">
							{[['الهدف', goalName(d.objective)], ['البلاد', d.countries.map(x => COUNTRIES.find(y => y[0] === x)?.[1]).join('، ')], ['السن', `من ${d.ageMin} لـ ${d.ageMax}`], ['في اليوم', `${money(d.dailyBudgetMinor, c)}، وبحد أقصى ${money(worst, c)}`], ['المدة', `${d.startsOn ? day(d.startsOn) : 'من وقت التشغيل'} لحد ${d.endsOn ? day(d.endsOn) : 'ما توقفها'}`], ['الإعلانات', `${d.contentIds.length}`]].map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2.5"><dt className="text-muted-foreground">{k}</dt><dd className="text-end font-medium">{v}</dd></div>)}
						</dl>
						<label className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm leading-6"><input type="checkbox" className="mt-1 size-5 accent-[var(--color-primary-600)]" checked={d.replyReady} onChange={e => set({ replyReady: e.target.checked })} /><span>في حد هيرد على العملاء كل يوم، ومحضر أول رد.</span></label>
					</>
				)}
			</div>
			<div className="mt-5 flex justify-between gap-2 border-t pt-4">
				<Btn icon={ArrowRight} disabled={step === 0} onClick={() => setStep(step - 1)}>السابق</Btn>
				{step < 4 ? <Btn kind="main" disabled={!valid[step]} onClick={() => setStep(step + 1)}>التالي<ArrowLeft className="size-4" aria-hidden /></Btn> : <Btn kind="main" busy={act.isPending} disabled={!valid.every(Boolean)} onClick={save}>احفظ المسودة</Btn>}
			</div>
		</Panel>
	);
}

function Checks({ id, go }) {
	const q = useMkt(`campaigns/${id}/checks`, { staleTime: 0 });
	return (
		<div>
			<h4 className="mb-2 text-sm font-semibold">الفحص قبل الإطلاق</h4>
			<Load q={q} lines={1}>
				{list => (
					<ul className="divide-y">
						{list.map(x => (
							<li key={x.code} className="flex items-start gap-3 py-2 text-sm leading-6">
								{x.ok ? <CheckCircle2 className="mt-1 size-4 shrink-0 text-emerald-600" aria-label="تمام" /> : x.blocking ? <XCircle className="mt-1 size-4 shrink-0 text-red-600" aria-label="لازم يتصلح" /> : <Clock className="mt-1 size-4 shrink-0 text-amber-600" aria-label="تنبيه" />}
								<span className="min-w-0 flex-1"><strong>{x.title}</strong><span className="block text-muted-foreground">{x.detail}</span></span>
								{!x.ok && <Btn small kind="quiet" onClick={() => go(['ads', 'images'].includes(x.code) ? 'content' : 'connect')}>صلّح</Btn>}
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
		<Modal wide open onClose={onClose} title={launch ? 'هتشغّل الحملة دي؟' : 'هتغيّر الميزانية؟'} description={demo ? 'تجريبي: مفيش فلوس حقيقية هتتصرف.' : launch ? 'أول ما توافق، الإعلانات هتظهر للناس والصرف هيبدأ من وسيلة الدفع اللي على الحساب.' : 'التغيير بيتنفذ فوراً على المنصة.'}>
			<dl className="divide-y text-sm">
				{row('الحملة', p.name)}
				{row('على حساب', `${p.accountName} (${p.account})`)}
				{!launch && row('الميزانية دلوقتي', money(p.oldDailyMinor, c))}
				{row(launch ? 'في اليوم' : 'الميزانية الجديدة', money(p.dailyMinor, c))}
				{row('أقصى صرف في اليوم لكل الحملات', money(spend.maxDayMinor, c))}
				{row('أقصى صرف متوقع لآخر الشهر', `${money(spend.maxMonthMinor, c)} (تقدير)`)}
				{row('سقفك', `${money(spend.dailyCapMinor, c)} في اليوم، ${money(spend.monthlyCapMinor, c)} في الشهر`)}
				{row('هتقف يوم', p.endsOn ? day(p.endsOn) : 'لما توقفها بنفسك')}
			</dl>
			{launch && (
				<Fold title={`الإعلانات اللي هتظهر (${p.ads.length})`} open>
					<ul className="space-y-3 text-sm leading-6">{p.ads.map(a => <li key={a.id} className="border-s-2 ps-3">{a.headline && <strong className="block">{a.headline}</strong>}<span className="whitespace-pre-line">{a.text}</span></li>)}</ul>
				</Fold>
			)}
			{checks.filter(x => !x.ok).map(x => <Note key={x.code} tone="warn">{x.title}: {x.detail}</Note>)}
			{spendCapSet === false && !demo && <Note tone="warn">حساب ميتا نفسه مفيهوش حد صرف. ده خط دفاع تاني مهم: افتح إعدادات الدفع في مدير الإعلانات وحدد حد صرف للحساب.</Note>}
			{error && <Note tone="danger">{error}</Note>}
			<p className="text-xs text-muted-foreground">الموافقة دي لمرة واحدة وصالحة لحد {dateTime(approval.expires_at)}. لو أي تفصيلة اتغيرت هنطلبها منك تاني.</p>
			<div className="flex flex-wrap justify-end gap-2 border-t pt-4">
				<Btn onClick={() => act.mutate({ path: `approvals/${approval.id}/reject`, success: 'مفيش حاجة اتغيرت' }, { onSettled: onClose })}>لأ، مش دلوقتي</Btn>
				<Btn kind="main" icon={launch ? Play : ShieldCheck} busy={act.isPending && act.variables?.path.endsWith('approve')} onClick={() => { setError(''); act.mutate({ path: `approvals/${approval.id}/approve`, quiet: true, success: launch ? 'الحملة شغالة' : 'الميزانية اتغيرت' }, { onSuccess: onClose, onError: e => { const x = readError(e); setError([x.message, x.detail].filter(Boolean).join(' ')); } }); }}>{launch ? 'وافق وشغّل' : 'وافق وغيّر'}</Btn>
			</div>
		</Modal>
	);
}

function Budget({ x, onClose, onProposed }) {
	const act = useAct();
	const [value, setValue] = useState(x.daily_budget_minor);
	return (
		<Modal open onClose={onClose} title="تغيير الميزانية اليومية" description={`دلوقتي ${money(x.daily_budget_minor, x.currency)}. هتشوف شاشة موافقة قبل أي تغيير.`}>
			<MoneyBox aria-label="الميزانية الجديدة" currency={x.currency} value={value} onChange={setValue} />
			<div className="flex justify-end"><Btn kind="main" busy={act.isPending} disabled={!value || value === x.daily_budget_minor} onClick={() => act.mutate({ path: `campaigns/${x.id}/propose`, body: { action: 'budget', dailyBudgetMinor: value } }, { onSuccess: r => { onClose(); onProposed(r); } })}>راجع التغيير</Btn></div>
		</Modal>
	);
}

function Card({ x, o, go, onEdit, onApproval }) {
	const act = useAct();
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
					<p className="mt-1 text-sm text-muted-foreground">{goalName(x.objective)}، {money(x.daily_budget_minor, x.currency)} في اليوم{x.launched_at ? `، اشتغلت ${day(x.launched_at)}` : ''}</p>
					<p className="text-xs text-muted-foreground">رقمها على المنصة: <span dir="ltr">{x.platform_id || 'لسه ما اتعملتش'}</span>، التوقيت: <span dir="ltr">{x.timezone}</span></p>
				</div>
				<div className="flex flex-wrap gap-2">
					{x.status === 'draft' && <><Btn small onClick={() => onEdit(x)}>عدّل</Btn><Btn small kind="quiet" icon={Trash2} onClick={() => setAsk({ title: 'تمسح المسودة؟', text: 'لسه ما وصلتش للمنصة، فمفيش حاجة هتتأثر هناك.', yes: 'امسح', onYes: () => act.mutate({ method: 'delete', path, success: 'اتمسحت' }) })}>امسح</Btn><Btn kind="main" small busy={busy('create-paused')} onClick={() => act.mutate({ path: `${path}/create-paused`, success: 'اتعملت متوقفة. مش بتصرف حاجة.' })}>أنشئ متوقفة</Btn></>}
					{x.status === 'paused' && <Btn kind="main" small icon={Play} busy={busy('propose')} onClick={() => act.mutate({ path: `${path}/propose`, body: { action: 'launch' } }, { onSuccess: onApproval })}>راجع وشغّل</Btn>}
					{['active', 'launching'].includes(x.status) && <><Btn small onClick={() => setBudget(true)}>غيّر الميزانية</Btn><Btn small kind="dangerPlain" icon={Pause} busy={busy('pause')} onClick={() => act.mutate({ path: `${path}/pause`, success: 'اتوقفت' })}>وقّف</Btn></>}
				</div>
			</div>
			{x.last_error && <Note tone="danger" className="mt-3">{x.last_error}</Note>}
			<button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="mt-3 min-h-9 text-sm underline underline-offset-4">{open ? 'اخفي التفاصيل' : 'التفاصيل'}</button>
			{open && (
				<div className="mt-2 grid gap-6 border-t pt-4 md:grid-cols-2">
					<div><h4 className="mb-2 text-sm font-semibold">الإعلانات</h4><ul className="space-y-3 text-sm leading-6">{x.ads.map(a => <li key={a.id}><strong>{a.name}</strong><span className="block whitespace-pre-line text-muted-foreground">{a.config.text}</span></li>)}</ul></div>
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
					{!o.writeEnabled && <Note tone="warn" action={<Btn small onClick={() => go('connect')}>افتح الربط</Btn>}>الربط مش مسموحله يعمل حملات لسه. تقدر تجهز المسودة، بس عشان تتعمل على ميتا لازم تفعّل صلاحية التعديل.</Note>}
					{!caps && <Note tone="warn" action={<Btn small onClick={() => go('connect')}>حدد السقف</Btn>}>حدد <Term k="budgetCap">سقف الصرف</Term> اليومي والشهري الأول. مفيش حملة هتتعمل من غيره.</Note>}
					<div className="flex flex-wrap items-center justify-between gap-3">
						<p className="text-sm text-muted-foreground">مسودة، بعدها <Term k="paused">متوقفة</Term> على المنصة، بعدها موافقتك، وبعدها تشتغل.</p>
						<Btn kind="main" icon={Plus} onClick={() => setWizard({})}>حملة جديدة</Btn>
					</div>
					{list.length ? list.map(x => <Card key={x.id} x={x} o={o} go={go} onEdit={edit => setWizard({ edit })} onApproval={setApproval} />) : <Panel><Empty title="لسه مفيش حملات" text="المعالج هياخدك في 5 خطوات. ولا مليم هيتصرف قبل موافقتك." action={<Btn kind="main" icon={Plus} onClick={() => setWizard({})}>جهّز أول حملة</Btn>} /></Panel>}
					{!o.project.isDemo && <Fold title="خط دفاع تاني: حد صرف من ميتا نفسها"><div className="space-y-2 text-sm leading-7"><p>السقف اللي هنا بيمنع أي حملة معمولة من التطبيق ده. حد الصرف في ميتا بيوقف الحساب كله، حتى لو الحملة معمولة من مكان تاني.</p><p>افتح مدير الإعلانات، وروح لإعدادات الدفع بتاعة الحساب، وحدد حد صرف للحساب. لما الحساب يوصل له، كل الإعلانات بتقف.</p><Out href="https://business.facebook.com/billing_hub/accounts/">افتح إعدادات الدفع عند ميتا</Out></div></Fold>}
					{approval && <ApprovalDialog data={approval} onClose={() => { setApproval(null); act.reset(); }} />}
				</>
			)}
		</Load>
	);
}

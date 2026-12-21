'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Loader2, Plus, Search, Trash2 } from 'lucide-react';
import { currencyName, fromMinor, money, num, toMinor, useAct, useMkt } from '../_lib/api';
import { Area, Btn, Choices, Empty, Field, Input, JobSteps, Load, Note, Out, Panel, Pick, Tag, Term } from '../_components/ui';

export const COUNTRIES = [['EG', 'مصر'], ['SA', 'السعودية'], ['AE', 'الإمارات'], ['KW', 'الكويت'], ['QA', 'قطر'], ['BH', 'البحرين'], ['OM', 'عمان'], ['JO', 'الأردن'], ['MA', 'المغرب'], ['DZ', 'الجزائر'], ['TN', 'تونس'], ['LY', 'ليبيا'], ['IQ', 'العراق']];

/** One question per screen. Each has an example and a way out for "I don't know". */
const QUESTIONS = [
	{ key: 'product', q: 'اسم المنتج أو الخدمة؟', example: 'اشتراك وجبات بيتي', help: 'اكتبه زي ما بتقوله لحد من صحابك. لو عندك أكتر من منتج، ابدأ بأكتر واحد بيتباع.', type: 'text' },
	{ key: 'what', q: 'بيعمل إيه للعميل في جملة؟', example: 'أكل بيتي جاهز بيوصل كل يوم للشغل', help: 'كمّل الجملة: "بيساعد ... إنه ... من غير ما ...".', type: 'area' },
	{ key: 'buyer', q: 'مين بيشتريه؟', example: 'موظفين في القاهرة ما بيلحقوش يطبخوا', help: 'افتكر آخر 3 ناس اشتروا. إيه المشترك بينهم؟ لو لسه ما بعتش، مين أول 3 ناس هتكلمهم؟', type: 'area' },
	{ key: 'country', q: 'بتبيع فين؟', example: 'مصر: القاهرة والجيزة', help: 'اكتب الأماكن اللي تقدر توصل لها فعلاً دلوقتي.', type: 'place' },
	{ key: 'price', q: 'السعر والتكلفة؟', help: 'التكلفة = كل اللي بتدفعه عشان تسلم بيعة واحدة: المنتج والتغليف والتوصيل والعمولة. لو مش متأكد، اكتب رقم أعلى شوية.', type: 'price' },
	{ key: 'monthlyBudgetMinor', q: 'ميزانية الإعلانات في الشهر؟', example: '9000', help: 'المبلغ اللي لو راح كله مش هيأثر عليك. لو مفيش، اكتب 0 ونبدأ بمحتوى مجاني.', type: 'money' },
	{ key: 'saleHappensOn', q: 'البيع بيتم فين؟', help: 'المكان اللي العميل بيقولك فيه "تمام، عايزه".', type: 'choice', options: [['chat', 'واتساب أو رسايل'], ['site', 'موقع'], ['call', 'مكالمة'], ['meeting', 'مقابلة']] },
	{ key: 'assets', q: 'عندك إيه دلوقتي؟', help: 'مش لازم يكون عندك حاجة. ده بس عشان نعرف نبدأ منين.', type: 'multi', options: [['facebook', 'صفحة فيسبوك'], ['instagram', 'إنستجرام بيزنس'], ['site', 'موقع'], ['ads', 'حساب إعلانات'], ['none', 'ولا حاجة']] },
	{ key: 'proof', q: 'معاك إيه يثبت كلامك؟ (اختياري)', example: 'شهادة صحية، أو 40 طلب الشهر اللي فات', help: 'حقيقي بس. لو مفيش سيبها فاضية، ومش هنخترع حاجة.', type: 'area', optional: true },
	{ key: 'tone', q: 'نكتب المحتوى بإيه؟', help: 'المصري أقرب للناس في مصر. الفصحى أحسن لو بتبيع في أكتر من بلد.', type: 'choice', options: [['egyptian', 'مصري بسيط'], ['fusha', 'فصحى سهلة']] },
];

function answered(b, q) {
	if (q.type === 'price') return b.priceMinor !== null && b.costMinor !== null;
	if (q.type === 'multi') return b[q.key].length > 0;
	return b[q.key] !== null && String(b[q.key]).trim() !== '';
}

function MoneyBox({ id, value, onChange, currency, ...props }) {
	const [text, setText] = useState(fromMinor(value));
	const bad = text.trim() !== '' && toMinor(text) === null;
	return (
		<div>
			<div className="flex items-center gap-2">
				<Input id={id} inputMode="decimal" value={text} aria-invalid={bad} className="max-w-48 tabular-nums" {...props} onChange={e => { setText(e.target.value); const v = toMinor(e.target.value); if (v !== null || !e.target.value.trim()) onChange(v); }} />
				<span className="text-sm text-muted-foreground">{currencyName(currency)}</span>
			</div>
			{bad && <p className="mt-1 text-sm text-red-700 dark:text-red-300">اكتب رقم بس، زي 1200</p>}
		</div>
	);
}
export { MoneyBox };

function Questions({ o }) {
	const act = useAct();
	const c = o.settings.currency;
	const [brief, setBrief] = useState(o.project.brief);
	const [at, setAt] = useState(() => Math.max(0, QUESTIONS.findIndex(q => !q.optional && !answered(o.project.brief, q))));
	const [stuck, setStuck] = useState(false);
	const [saved, setSaved] = useState('saved');
	const timer = useRef(null);
	const waiting = useRef(null);
	const q = QUESTIONS[at];

	const flush = () => {
		clearTimeout(timer.current);
		const body = waiting.current;
		if (!body) return;
		waiting.current = null;
		setSaved('saving');
		act.mutate({ method: 'put', path: 'project', body: { brief: body } }, { onSuccess: () => setSaved('saved'), onError: () => { setSaved('error'); waiting.current = { ...body, ...waiting.current }; } });
	};
	const flushRef = useRef(flush);
	flushRef.current = flush;
	useEffect(() => () => flushRef.current(), []);
	const set = patch => {
		setBrief(b => ({ ...b, ...patch }));
		waiting.current = { ...waiting.current, ...patch };
		setSaved('saving');
		clearTimeout(timer.current);
		timer.current = setTimeout(() => flushRef.current(), 900);
	};
	const move = n => { flush(); setStuck(false); setAt(n); };

	return (
		<Panel
			title={`سؤال ${at + 1} من ${QUESTIONS.length}`}
			actions={<span role="status" className="flex items-center gap-1.5 text-xs text-muted-foreground">{saved === 'saving' ? <><Loader2 className="size-3.5 animate-spin" />بيتحفظ</> : saved === 'error' ? <button type="button" className="text-red-700 underline dark:text-red-300" onClick={flush}>ما اتحفظش، جرّب تاني</button> : <><Check className="size-3.5" />محفوظ</>}</span>}
		>
			<div key={q.key} className="min-h-52 space-y-3">
				<h3 className="text-xl font-semibold" id="mkt-q">{q.q}</h3>
				{q.type === 'text' && <Input aria-labelledby="mkt-q" maxLength={200} value={brief[q.key]} onChange={e => set({ [q.key]: e.target.value })} placeholder={`مثلاً: ${q.example}`} />}
				{q.type === 'area' && <Area aria-labelledby="mkt-q" maxLength={1500} value={brief[q.key]} onChange={e => set({ [q.key]: e.target.value })} placeholder={`مثلاً: ${q.example}`} />}
				{q.type === 'place' && (
					<div className="space-y-3">
						<Choices multi label="البلاد" options={COUNTRIES} value={brief.countryCodes} onChange={v => set({ countryCodes: v, country: brief.country || COUNTRIES.filter(x => v.includes(x[0])).map(x => x[1]).join('، ') })} />
						<Field label="المدن أو المناطق">{id => <Input id={id} maxLength={200} value={brief.country} onChange={e => set({ country: e.target.value })} placeholder={`مثلاً: ${q.example}`} />}</Field>
					</div>
				)}
				{q.type === 'price' && (
					<div className="grid gap-4 sm:grid-cols-2">
						<Field label="سعر البيع">{id => <MoneyBox id={id} currency={c} value={brief.priceMinor} onChange={v => set({ priceMinor: v })} />}</Field>
						<Field label="تكلفة البيعة الواحدة" what="كل اللي بتدفعه عشان تسلم البيعة." why="عشان نحسب المكسب الحقيقي." where="من فواتيرك: المنتج والتغليف والتوصيل والعمولة.">{id => <MoneyBox id={id} currency={c} value={brief.costMinor} onChange={v => set({ costMinor: v })} />}</Field>
					</div>
				)}
				{q.type === 'money' && <MoneyBox aria-labelledby="mkt-q" currency={c} value={brief[q.key]} onChange={v => set({ [q.key]: v })} placeholder={q.example} />}
				{q.type === 'choice' && <Choices label={q.q} options={q.options} value={brief[q.key]} onChange={v => set({ [q.key]: v })} />}
				{q.type === 'multi' && <Choices multi label={q.q} options={q.options} value={brief[q.key]} onChange={v => set({ [q.key]: v.includes('none') && !brief[q.key].includes('none') ? ['none'] : v.filter(x => x !== 'none') })} />}
				{q.key === 'saleHappensOn' && brief.saleHappensOn === 'site' && <Field label="لينك صفحة البيع" hint="لازم يبدأ بـ https://">{id => <Input id={id} dir="ltr" type="url" value={brief.saleLink} onChange={e => /^(https?:\/\/\S+\.\S+)?$/.test(e.target.value) ? set({ saleLink: e.target.value }) : setBrief(b => ({ ...b, saleLink: e.target.value }))} placeholder="https://" />}</Field>}
				{stuck ? <Note>{q.help}</Note> : <Btn small kind="quiet" onClick={() => setStuck(true)}>مش عارف، ساعدني</Btn>}
			</div>
			<div className="mt-4 flex items-center justify-between gap-2 border-t pt-4">
				<Btn icon={ArrowRight} disabled={at === 0} onClick={() => move(at - 1)}>السابق</Btn>
				<div className="hidden justify-center sm:flex" aria-label="كل الأسئلة">
					{QUESTIONS.map((x, i) => <button key={x.key} type="button" aria-label={`سؤال ${i + 1}: ${x.q}${answered(brief, x) ? '، متجاوب' : ''}`} aria-current={i === at} onClick={() => move(i)} className="grid h-8 w-5 place-items-center"><span className={`block h-2 rounded-full transition-all ${i === at ? 'w-4 bg-[var(--color-primary-600)]' : answered(brief, x) ? 'w-2 bg-emerald-600' : 'w-2 bg-border'}`} /></button>)}
				</div>
				<Btn kind="main" disabled={at === QUESTIONS.length - 1} onClick={() => move(at + 1)}>التالي<ArrowLeft className="size-4" aria-hidden /></Btn>
			</div>
		</Panel>
	);
}

function Calculator({ o, go }) {
	const { economics: e, capacity, brief } = o.project;
	const c = o.settings.currency;
	if (!e) return <Panel title="حاسبة المكسب"><Empty title="محتاجين السعر والتكلفة" text="أول ما تكتبهم هنحسبلك المكسب وأقصى مبلغ تدفعه في إعلانات عشان تجيب بيعة." /></Panel>;
	const row = (label, value, strong) => <div className="flex items-baseline justify-between gap-3 py-2"><dt className={strong ? 'font-semibold' : 'text-muted-foreground'}>{label}</dt><dd className={`tabular-nums ${strong ? 'text-lg font-semibold' : ''}`}>{value}</dd></div>;
	return (
		<Panel title="حاسبة المكسب">
			<dl className="divide-y">
				{row('السعر', money(brief.priceMinor, c))}
				{row('ناقص التكلفة', money(brief.costMinor, c))}
				{row('المكسب من البيعة', money(e.profitMinor, c), true)}
				{row(<Term k="maxCpa">أقصى تكلفة إعلان للبيعة</Term>, money(e.maxCpaMinor, c), true)}
			</dl>
			{e.profitMinor <= 0 ? (
				<Note tone="danger" className="mt-3">السعر أقل من التكلفة أو قدها. أي إعلان دلوقتي هيزود الخسارة. زوّد السعر أو قلل التكلفة الأول.</Note>
			) : (
				<p className="mt-3 text-sm leading-6 text-muted-foreground">محسوبة على {o.settings.cpaSharePct}% من المكسب. <button type="button" className="underline underline-offset-4" onClick={() => go('connect')}>غيّر النسبة</button></p>
			)}
			{capacity?.tooSmall && brief.monthlyBudgetMinor > 0 && (
				<Note tone="warn" className="mt-3">
					<strong className="block">الميزانية قليلة على هدف المبيعات.</strong>
					تقدير: هتجيب حوالي {num(capacity.expectedResultsPerWeek)} بيعة في الأسبوع لو البيعة بأقصى تكلفة عندك، والمجموعة الإعلانية محتاجة حوالي {o.settings.eventsPerAdSetWeek}. ابدأ بمجموعة واحدة، أو بهدف أقرب زي "بدء محادثة" (وده مش بيعة)، أو بمحتوى مجاني.
				</Note>
			)}
			{capacity && !capacity.tooSmall && <Note className="mt-3">ميزانيتك تكفي {capacity.maxAdSets} <Term k="adset">مجموعة إعلانية</Term> بالكتير.</Note>}
		</Panel>
	);
}

const KINDS = [['competitor', 'المنافسين'], ['pain', 'مشاكل العملاء'], ['objection', 'الاعتراضات'], ['note', 'ملاحظات']];
function Research({ o, job }) {
	const q = useMkt('research');
	const act = useAct();
	const [form, setForm] = useState(null);
	const running = job('research')?.status === 'running';
	return (
		<Panel
			title="البحث"
			hint="منافسين، ومشاكل الناس بكلامهم، وليه بيترددوا. كل نتيجة من النت معاها مصدرها."
			actions={<><Btn small icon={Plus} onClick={() => setForm({ kind: 'pain', title: '', body: '', source_url: '' })}>ضيف بنفسك</Btn>{!o.project.isDemo && <Btn small kind="main" icon={Search} busy={running || (act.isPending && act.variables?.path === 'research/run')} disabled={!o.aiConfigured} onClick={() => act.mutate({ path: 'research/run' })}>ابحث في النت</Btn>}</>}
		>
			{!o.project.isDemo && !o.aiConfigured && <Note tone="warn" className="mb-4">البحث التلقائي محتاج مفتاح Claude على السيرفر. تقدر تضيف اللي تعرفه بنفسك دلوقتي.</Note>}
			<JobSteps job={job('research')} />
			{form && (
				<form className="mb-4 space-y-3 rounded-lg border p-4" onSubmit={e => { e.preventDefault(); act.mutate({ path: 'research', body: form, success: 'اتضافت' }, { onSuccess: () => setForm(null) }); }}>
					<Field label="النوع">{id => <Pick id={id} options={KINDS} value={form.kind} onChange={e => setForm({ ...form, kind: e.target.value })} />}</Field>
					<Field label="العنوان" required>{id => <Input id={id} value={form.title} maxLength={300} onChange={e => setForm({ ...form, title: e.target.value })} />}</Field>
					<Field label="التفاصيل">{id => <Area id={id} value={form.body} maxLength={4000} onChange={e => setForm({ ...form, body: e.target.value })} />}</Field>
					<Field label="لينك المصدر (اختياري)">{id => <Input id={id} dir="ltr" type="url" value={form.source_url} onChange={e => setForm({ ...form, source_url: e.target.value })} />}</Field>
					<div className="flex justify-end gap-2"><Btn onClick={() => setForm(null)}>إلغاء</Btn><Btn type="submit" kind="main" busy={act.isPending} disabled={!form.title.trim()}>ضيف</Btn></div>
				</form>
			)}
			<Load q={q}>
				{items => (items.some(i => KINDS.some(k => k[0] === i.kind)) ? (
					<div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
						{KINDS.map(([kind, label]) => {
							const list = items.filter(i => i.kind === kind);
							return list.length > 0 && (
								<div key={kind}>
									<h3 className="mb-2 text-sm font-semibold">{label} ({list.length})</h3>
									<ul className="divide-y">
										{list.map(i => (
											<li key={i.id} className="flex items-start gap-2 py-3">
												<div className="min-w-0 flex-1 text-sm leading-6">
													<p className="font-medium">{i.title}</p>
													{i.body && <p className="whitespace-pre-line text-muted-foreground">{i.body}</p>}
													{i.source_url ? <Out href={i.source_url} className="mt-1 max-w-full"><span className="truncate" dir="ltr">{i.source_url.replace(/^https?:\/\/(www\.)?/, '').slice(0, 50)}</span></Out> : <Tag>{i.source_type === 'demo' ? 'تجريبي' : i.source_type === 'ai' ? 'تحليل المساعد' : 'كتبتها بنفسك'}</Tag>}
												</div>
												<button type="button" aria-label={`امسح ${i.title}`} onClick={() => act.mutate({ method: 'delete', path: `research/${i.id}`, success: 'اتمسحت' })} className="grid size-10 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted"><Trash2 className="size-4" /></button>
											</li>
										))}
									</ul>
								</div>
							);
						})}
					</div>
				) : <Empty title="لسه مفيش بحث" text="ضيف منافس واحد ومشكلة سمعتها من عميل، أو خلينا ندور في النت." />)}
			</Load>
		</Panel>
	);
}

function AdLibrary({ o }) {
	const act = useAct();
	const [term, setTerm] = useState(o.project.brief.product || '');
	const [text, setText] = useState('');
	const [result, setResult] = useState(null);
	const country = o.project.brief.countryCodes[0] || 'EG';
	const link = `https://www.facebook.com/ads/library/?active_status=active&ad_type=all&country=${country}&q=${encodeURIComponent(term)}`;
	const LABELS = [['hook', 'بيشد إزاي'], ['promise', 'بيوعد بإيه'], ['proof', 'دليله'], ['weakness', 'نقطة ضعفه'], ['idea_for_us', 'فكرة ليك']];
	return (
		<Panel title="إعلانات المنافسين" hint="افتح مكتبة إعلانات ميتا، واختار إعلان عجبك، والصق نصه هنا. إحنا مش بنسحب الإعلانات تلقائي، لأن ميتا مش بتسمح بده لإعلانات منطقتنا.">
			<div className="flex flex-wrap items-end gap-3">
				<div className="min-w-48 flex-1"><Field label="كلمة البحث">{id => <Input id={id} value={term} onChange={e => setTerm(e.target.value)} />}</Field></div>
				<Out href={link} className="min-h-11">افتح المكتبة</Out>
			</div>
			<div className="mt-4 space-y-3">
				<Field label="نص الإعلان">{id => <Area id={id} value={text} maxLength={8000} onChange={e => setText(e.target.value)} />}</Field>
				<Btn busy={act.isPending} disabled={text.trim().length < 20 || (!o.project.isDemo && !o.aiConfigured)} onClick={() => act.mutate({ path: 'research/analyse-ad', body: { text } }, { onSuccess: setResult })}>حلّل الإعلان</Btn>
				{result && <dl className="space-y-3 rounded-lg bg-muted p-4 text-sm leading-6">{LABELS.map(([k, l]) => <div key={k}><dt className="font-semibold">{l}</dt><dd>{result[k]}</dd></div>)}</dl>}
			</div>
		</Panel>
	);
}

export default function Project({ o, go, job }) {
	return (
		<>
			<div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
				<Questions o={o} />
				<Calculator o={o} go={go} />
			</div>
			<Research o={o} job={job} />
			<AdLibrary o={o} />
		</>
	);
}

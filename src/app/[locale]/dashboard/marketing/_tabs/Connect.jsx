'use client';

import { useState } from 'react';
import { Check, CheckCircle2, Copy, RotateCcw, Unplug, X, XCircle } from 'lucide-react';
import { baseImg } from '@/utils/axios';
import { Link } from '@/i18n/navigation';
import { GUIDES, REVIEWED, SETTINGS } from '../_data/connect-guides';
import { copy, currencyName, dateTime, fromMinor, money, num, toMinor, useAct, useMkt } from '../_lib/api';
import { purchaseSnippet, trackingSnippet } from '../_lib/snippet';
import { Btn, Confirm, Empty, Field, Fold, Input, Load, Modal, Note, Out, Panel, Pick, Tag, Term } from '../_components/ui';

const STATE = { connected: ['متوصل', 'ok'], saved: ['محفوظ ولسه ما اتجربش', 'warn'], error: ['فيه مشكلة', 'danger'], disconnected: ['مش متوصل', 'info'] };

function Steps({ test }) {
	if (!test) return null;
	return (
		<div className="space-y-2 rounded-lg border p-3 text-sm leading-6">
			<p className="text-xs text-muted-foreground">آخر اختبار: {dateTime(test.at)}</p>
			{test.steps.map(s => <div key={s.name} className="flex items-start gap-2">{s.ok ? <CheckCircle2 className="mt-1 size-4 shrink-0 text-emerald-600" aria-label="نجح" /> : <XCircle className="mt-1 size-4 shrink-0 text-red-600" aria-label="فشل" />}<span className="min-w-0 break-words"><strong>{s.name}:</strong> {s.detail}{!s.ok && s.fix && <span className="block font-medium">اعمل إيه: {s.fix}</span>}</span></div>)}
		</div>
	);
}

function Wizard({ g, p, onClose }) {
	const act = useAct();
	const [values, setValues] = useState(() => Object.fromEntries(g.fields.map(f => [f.key, f.secret ? '' : p.config[f.key] || ''])));
	const [ready, setReady] = useState([]);
	const [result, setResult] = useState(null);
	const missing = g.fields.filter(f => f.required && !values[f.key].trim() && !(f.secret && p.savedSecrets.includes(f.key)));
	return (
		<Modal wide open onClose={onClose} title={`ربط ${g.name}`} description={`اتراجع على الصفحات الرسمية يوم ${REVIEWED}. أسماء الزراير عند المنصة ممكن تختلف شوية.`}>
			{g.unverified && <Note tone="warn">{g.unverified}</Note>}
			<div className="grid gap-4 text-sm leading-6 sm:grid-cols-2">
				<div><h3 className="mb-1 font-semibold">هنقدر</h3><ul className="space-y-1">{g.can.map(x => <li key={x} className="flex gap-2"><Check className="mt-1 size-4 shrink-0 text-emerald-600" aria-hidden />{x}</li>)}</ul></div>
				<div><h3 className="mb-1 font-semibold">مش هنقدر</h3><ul className="space-y-1">{g.cannot.map(x => <li key={x} className="flex gap-2"><X className="mt-1 size-4 shrink-0 text-red-600" aria-hidden />{x}</li>)}</ul></div>
			</div>
			<div><h3 className="mb-2 font-semibold">محتاج قبل ما تبدأ</h3>{g.need.map(x => <label key={x} className="flex min-h-10 cursor-pointer items-center gap-3 text-sm"><input type="checkbox" className="size-5 accent-[var(--color-primary-600)]" checked={ready.includes(x)} onChange={e => setReady(e.target.checked ? [...ready, x] : ready.filter(y => y !== x))} />{x}</label>)}</div>
			<ol className="space-y-3 text-sm leading-6">{g.steps.map((s, i) => <li key={i} className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">{i + 1}</span><span>{s.text}{s.link && <span className="block"><Out href={s.link}>افتح الصفحة</Out></span>}</span></li>)}</ol>
			<form autoComplete="off" className="space-y-4 border-t pt-4" onSubmit={e => { e.preventDefault(); setResult(null); act.mutate({ method: 'put', path: `connections/${p.provider}`, body: values }, { onSuccess: r => { setResult(r); setValues(v => ({ ...v, ...Object.fromEntries(g.fields.filter(f => f.secret).map(f => [f.key, ''])) })); } }); }}>
				<div className="grid gap-4 sm:grid-cols-2">
					{g.fields.map(f => <Field key={f.key} label={f.label} required={f.required} what={f.what} where={f.where} link={f.link} hint={f.secret && p.savedSecrets.includes(f.key) ? 'محفوظ. سيبه فاضي لو مش هتغيره.' : undefined}>{id => <Input id={id} dir="ltr" type={f.secret ? 'password' : 'text'} autoComplete={f.secret ? 'new-password' : 'off'} spellCheck={false} value={values[f.key]} onChange={e => setValues({ ...values, [f.key]: e.target.value })} />}</Field>)}
				</div>
				<p className="text-xs leading-5 text-muted-foreground">المفاتيح بتروح للسيرفر، وتتشفر، ومش بترجع للمتصفح تاني. ما تبعتهاش لحد في شات.</p>
				{result && <Steps test={result.lastTest} />}
				{result?.status === 'connected' && <Note tone="ok">الربط شغال للقراءة. اضغط "حدّث دلوقتي" في النتايج عشان الأرقام تنزل.</Note>}
				<div className="flex justify-end gap-2"><Btn onClick={onClose}>{result?.status === 'connected' ? 'تمام' : 'إلغاء'}</Btn><Btn type="submit" kind="main" busy={act.isPending} disabled={missing.length > 0}>احفظ واختبر</Btn></div>
			</form>
		</Modal>
	);
}

function Platform({ p, go }) {
	const act = useAct();
	const g = GUIDES[p.provider];
	const [open, setOpen] = useState(false);
	const [ask, setAsk] = useState(null);
	const [label, tone] = STATE[p.status] || STATE.disconnected;
	const linked = p.status !== 'disconnected';
	return (
		<Panel title={g.name} actions={<Tag tone={tone}>{label}</Tag>}>
			<div className="space-y-3 text-sm leading-6">
				<p className="text-muted-foreground">{linked ? `الصلاحية: ${p.writeEnabled ? 'قراءة وإنشاء حملات بموافقتك' : 'قراءة بس'}. ${p.lastSyncAt ? `آخر أرقام: ${dateTime(p.lastSyncAt)}.` : 'لسه ما جبناش أرقام.'}` : g.can[0] + (g.readOnly ? '. قراءة بس.' : '. بنبدأ بالقراءة بس.')}</p>
				{p.lastError && <Note tone="danger">{p.lastError}</Note>}
				{linked && <Steps test={p.lastTest} />}
				<div className="flex flex-wrap gap-2">
					<Btn small kind={linked ? 'plain' : 'main'} onClick={() => setOpen(true)}>{linked ? 'عدّل البيانات' : 'ابدأ الربط'}</Btn>
					{linked && <Btn small busy={act.isPending && act.variables?.path.endsWith('/test')} onClick={() => act.mutate({ path: `connections/${p.provider}/test` })}>اختبر الربط</Btn>}
					{linked && <Btn small kind="quiet" icon={Unplug} onClick={() => setAsk({ title: `تفصل ${g.name}؟`, text: 'المفاتيح هتتمسح من السيرفر. الأرقام القديمة هتفضل.', yes: 'افصل', onYes: () => act.mutate({ method: 'delete', path: `connections/${p.provider}`, success: 'اتفصل' }, { onSettled: () => setAsk(null) }) })}>افصل</Btn>}
				</div>
				{p.provider === 'meta' && p.status === 'connected' && (
					<div className="rounded-lg border p-3">
						<p className="font-medium">صلاحية التعديل</p>
						<p className="mb-3 text-muted-foreground">خطوة منفصلة. بتسمح للتطبيق يعمل حملات متوقفة، ويشغلها بموافقتك على كل واحدة. محتاجة المفتاح يكون معاه ads_management.</p>
						{p.writeEnabled ? <Btn small busy={act.isPending} onClick={() => act.mutate({ path: 'connections/meta/write', body: { enabled: false }, success: 'رجعنا للقراءة بس' })}>رجّعها قراءة بس</Btn> : <Btn small onClick={() => setAsk({ title: 'تسمح للتطبيق يعمل حملات؟', text: 'هنجرب الصلاحية على ميتا من غير ما نعمل أي حملة. وبعدها أي تشغيل أو زيادة ميزانية هيفضل محتاج موافقتك.', yes: 'اسمح', kind: 'main', onYes: () => act.mutate({ path: 'connections/meta/write', body: { enabled: true }, success: 'اتفعلت' }, { onSettled: () => setAsk(null) }) })}>فعّل صلاحية التعديل</Btn>}
					</div>
				)}
			</div>
			{open && <Wizard g={g} p={p} onClose={() => setOpen(false)} />}
			<Confirm ask={ask} onClose={() => setAsk(null)} busy={act.isPending} />
		</Panel>
	);
}

function SettingsForm({ o }) {
	const act = useAct();
	const [draft, setDraft] = useState({});
	const [bad, setBad] = useState([]);
	const s = o.settings;
	const shown = f => draft[f.key] ?? (f.money ? fromMinor(s[f.key]) : String(s[f.key] ?? ''));
	const save = e => {
		e.preventDefault();
		const body = {}, wrong = [];
		for (const f of SETTINGS) {
			if (draft[f.key] === undefined) continue;
			if (f.options) body[f.key] = draft[f.key];
			else if (f.money) { body[f.key] = toMinor(draft[f.key]); if (body[f.key] === null && draft[f.key].trim()) wrong.push(f.key); }
			else { body[f.key] = Number(draft[f.key]); if (!draft[f.key].trim() || !Number.isFinite(body[f.key])) wrong.push(f.key); }
		}
		setBad(wrong);
		if (!wrong.length) act.mutate({ method: 'put', path: 'settings', body, success: 'اتحفظت' }, { onSuccess: () => setDraft({}) });
	};
	const box = f => (
		<Field key={f.key} label={f.label} what={f.what} hint={f.money ? currencyName(s.currency) : f.unit} error={bad.includes(f.key) ? 'اكتب رقم بس' : undefined}>
			{id => f.options ? <Pick id={id} value={shown(f)} disabled={o.project.isDemo} onChange={e => setDraft({ ...draft, [f.key]: e.target.value })} options={f.options.map(x => [x, `${currencyName(x)} (${x})`])} /> : <Input id={id} inputMode="decimal" className="tabular-nums" disabled={o.project.isDemo && f.money} value={shown(f)} onChange={e => setDraft({ ...draft, [f.key]: e.target.value })} />}
		</Field>
	);
	return (
		<Panel title="الإعدادات وسقف الصرف" hint="السيرفر نفسه بيرفض أي حاجة تعدي السقف، مش المساعد.">
			<form onSubmit={save} className="space-y-4">
				{o.project.isDemo && <Note>سقف المشروع التجريبي ثابت. افتح مشروعك الحقيقي عشان تحدد سقفك.</Note>}
				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{SETTINGS.filter(f => f.main).map(box)}</div>
				<Fold title="حدود القرارات (متقدم)"><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{SETTINGS.filter(f => !f.main).map(box)}</div></Fold>
				<div className="flex justify-end gap-2">{Object.keys(draft).length > 0 && <Btn icon={RotateCcw} onClick={() => { setDraft({}); setBad([]); }}>تراجع</Btn>}<Btn type="submit" kind="main" busy={act.isPending} disabled={!Object.keys(draft).length}>احفظ</Btn></div>
			</form>
		</Panel>
	);
}

const SENT = { sent: 'وصل لميتا', no_consent: 'من غير موافقة، فما اتبعتش', no_pixel: 'مفيش رقم Pixel', no_test_code: 'تجربة، ومفيش كود تجربة', failed: 'ميتا رفضته', received: 'وصل عندنا' };
function Tracking({ t, o }) {
	const currency = o.settings.currency;
	if (!t.publicKey) return <Panel title="القياس على الموقع"><Empty title="المشروع التجريبي مالوش كود قياس" text="افتح مشروعك الحقيقي وهتلاقي الكود هنا." /></Panel>;
	const code = trackingSnippet({ endpoint: `${baseImg}/api/v1/marketing-track/${t.publicKey}`, pixelId: t.pixelId });
	const block = (text, name) => <div className="relative"><pre dir="ltr" tabIndex={0} aria-label={name} className="max-h-48 overflow-auto rounded-lg border bg-muted p-3 pt-12 text-start text-xs leading-5">{text}</pre><Btn small icon={Copy} className="absolute end-2 top-2" onClick={() => copy(text)}>نسخ</Btn></div>;
	return (
		<Panel title="القياس على الموقع" hint={<>محتاجه لو البيع على موقع. بيشتغل من المتصفح (<Term k="pixel" />) ومن السيرفر (<Term k="capi" />) بنفس الرقم، فالحدث بيتحسب مرة واحدة.</>}>
			<ol className="space-y-5 text-sm leading-6">
				<li><strong>1. حط الكود ده في كل صفحات موقعك، قبل &lt;/head&gt;</strong>{!t.pixelId && <p className="text-muted-foreground">لسه مفيش رقم Pixel. الزيارات هتتعد هنا بس، ومش هتوصل لميتا.</p>}<div className="mt-2">{block(code, 'كود القياس')}</div></li>
				<li><strong>2. حط ده في صفحة "تم الطلب"</strong><p className="text-muted-foreground">غيّر رقم الطلب والقيمة من موقعك.</p><div className="mt-2">{block(purchaseSnippet(currency), 'كود الشراء')}</div></li>
				<li><strong>3. اربط رسالة الموافقة</strong><p className="text-muted-foreground">لما الزائر يوافق، نادي <code dir="ltr">mktConsent(true)</code>. قبل الموافقة مش بنبعت أي بيانات لميتا.</p></li>
				<li><strong>4. جرّب</strong><p className="text-muted-foreground">حط "كود تجربة الأحداث" في ربط ميتا، وافتح موقعك وزود على اللينك <code dir="ltr">?mkt_test=1</code>. التجربة دي بتبعت من السيرفر بس، والحدث بيظهر تحت. قبل التشغيل الحقيقي امسح كود التجربة.</p></li>
			</ol>
			<div className="mt-5 border-t pt-4">
				<h3 className="mb-2 text-sm font-semibold">آخر الأحداث ({num(t.received)} وصلوا)</h3>
				{t.events.length ? <ul className="divide-y text-sm">{t.events.slice(0, 10).map(e => <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2"><strong dir="ltr">{e.event_name}</strong>{e.is_test && <Tag>تجربة</Tag>}<Tag tone={e.sent_status === 'sent' ? 'ok' : e.sent_status === 'failed' ? 'danger' : 'info'}>{SENT[e.sent_status] || e.sent_status}</Tag><span className="text-xs text-muted-foreground">{dateTime(e.created_at)}</span>{e.detail?.error && <span className="w-full text-xs text-red-700 dark:text-red-300">{e.detail.error}</span>}</li>)}</ul> : <p className="text-sm text-muted-foreground">لسه مفيش أي حدث. أول ما تفتح موقعك بعد تركيب الكود، هيظهر هنا.</p>}
			</div>
		</Panel>
	);
}

function Seo({ o }) {
	const act = useAct();
	const [url, setUrl] = useState(o.project.isDemo ? '' : o.project.brief.saleLink);
	const r = act.data;
	return (
		<Panel title={<>فحص صفحة لـ<Term k="seo">جوجل</Term></>} hint="بنفتح صفحة واحدة ونقولك ناقصها إيه. مجاني ومن غير ربط.">
			<form className="flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); act.mutate({ path: 'seo', body: { url } }); }}><Input dir="ltr" type="url" aria-label="لينك الصفحة" placeholder="https://" value={url} onChange={e => setUrl(e.target.value)} className="min-w-52 flex-1" /><Btn type="submit" busy={act.isPending} disabled={!url.trim()}>افحص</Btn></form>
			{r?.checks && <div className="mt-4"><p className="mb-2 text-sm font-medium">{r.passed} من {r.total} تمام</p><ul className="grid gap-x-6 gap-y-2 text-sm leading-6 md:grid-cols-2">{[...r.checks].sort((a, b) => a.ok - b.ok).map(x => <li key={x.code} className="flex items-start gap-2">{x.ok ? <CheckCircle2 className="mt-1 size-4 shrink-0 text-emerald-600" aria-label="تمام" /> : <XCircle className="mt-1 size-4 shrink-0 text-red-600" aria-label="ناقص" />}<span className="min-w-0 break-words"><strong>{x.title}</strong><span className="block text-muted-foreground">{x.detail}</span></span></li>)}</ul></div>}
		</Panel>
	);
}

const ACTIONS = { 'project.create': 'مشروع جديد', 'settings.update': 'تعديل الإعدادات', 'content.approved': 'موافقة على محتوى', 'content.published': 'محتوى اتنشر', 'content.instagram_publish': 'نشر على إنستجرام', 'campaign.create_paused': 'حملة اتعملت متوقفة', 'campaign.launch': 'تشغيل حملة', 'campaign.budget': 'تغيير ميزانية', 'campaign.pause': 'إيقاف حملة', 'campaign.stop_all': 'وقف كل حاجة', 'campaign.delete_draft': 'مسح مسودة', 'campaign.changed_outside': 'اتغيرت من بره التطبيق', 'approval.reject.launch': 'رفض تشغيل', 'approval.reject.budget': 'رفض ميزانية', 'recommendation.accept': 'موافقة على توصية', 'recommendation.reject': 'رفض توصية', 'integration.save': 'حفظ ربط', 'integration.write': 'صلاحية التعديل', 'integration.disconnect': 'فصل ربط', 'lead.delete': 'مسح بيانات عميل' };
const WHO = { platform: 'المنصة', 'spend-guard': 'حارس الصرف' };
function Audit() {
	const q = useMkt('audit');
	const brief = v => (v ? Object.entries(v).map(([k, x]) => `${k}: ${typeof x === 'object' ? JSON.stringify(x) : k.endsWith('Minor') ? x / 100 : x}`).join('، ') : '');
	return <Load q={q}>{list => list.length ? <ul className="divide-y text-sm leading-6">{list.map(a => <li key={a.id} className="py-2"><strong>{ACTIONS[a.action] || a.action}</strong>{a.target && a.action !== 'lead.delete' && ` : ${a.target}`}<span className="block break-words text-xs text-muted-foreground">{dateTime(a.at)}، {WHO[a.actor] || 'إنت'}{a.before && `، قبل: ${brief(a.before)}`}{a.after && `، بعد: ${brief(a.after)}`}</span></li>)}</ul> : <p className="text-sm text-muted-foreground">لسه مفيش حاجة متسجلة.</p>}</Load>;
}

export default function Connect({ o, go }) {
	const q = useMkt('connections');
	const act = useAct();
	const [ask, setAsk] = useState(null);
	return (
		<>
			<SettingsForm o={o} />
			<Load q={q}>
				{d => {
					const ai = d.usage;
					return (
						<>
							{o.project.isDemo && <Note>الربط بيخص مشاريعك الحقيقية. المشروع التجريبي مش بيستخدمه.</Note>}
							<div className="grid items-start gap-4 lg:grid-cols-2">
								{d.platforms.map(p => <Platform key={p.provider} p={p} go={go} />)}
								<Panel title="واتساب" actions={<Tag tone={d.whatsapp.connected ? 'ok' : 'info'}>{d.whatsapp.connected ? 'متوصل' : 'مش متوصل'}</Tag>}>
									<div className="space-y-3 text-sm leading-6"><p className="text-muted-foreground">بنستخدم ربط واتساب الرسمي من ميتا الموجود عندك في صفحة "واتساب الرسمي". أدوات واتساب غير الرسمية ممكن تقفل رقمك، فمش بنستخدمها هنا.</p>{d.whatsapp.number && <p dir="ltr" className="text-end">{d.whatsapp.number}</p>}<p className="text-muted-foreground">لما عميل ييجي من إعلان، رقم الضغطة بيتحفظ مع أول رسالة. من تبويب العملاء تجيبهم كلهم.</p><Link href="/dashboard/meta-whatsapp" className="inline-flex min-h-9 items-center rounded-lg border px-3 font-medium hover:bg-muted">افتح صفحة واتساب الرسمي</Link></div>
								</Panel>
								<Panel title="المساعد (Claude)" actions={<Tag tone={d.claude.configured ? 'ok' : 'warn'}>{d.claude.configured ? 'متوصل' : 'محتاج مفتاح'}</Tag>}>
									<div className="space-y-3 text-sm leading-6">
										{d.claude.configured ? <><div className="flex justify-between gap-3"><span>استهلاك الشهر ده</span><strong className="tabular-nums" dir="ltr">${ai.costUsd.toFixed(2)} / ${o.settings.aiMonthlyCapUsd}</strong></div><p className="text-muted-foreground">{num(ai.calls)} طلب. الرقم محسوب من أسعار Claude المعلنة، والفاتورة الحقيقية عند Anthropic.</p>{ai.byPurpose.length > 0 && <ul className="text-xs text-muted-foreground">{ai.byPurpose.map(b => <li key={b.purpose} className="flex justify-between"><span>{{ research: 'البحث', strategy: 'الخطة', content: 'المحتوى', report: 'التقرير', assistant: 'الأسئلة', reply: 'الردود', ad_analysis: 'تحليل إعلان' }[b.purpose] || b.purpose}</span><span dir="ltr">${b.cost_usd.toFixed(3)}</span></li>)}</ul>}</> : <ol className="list-decimal space-y-1 ps-5"><li>اعمل مفتاح من <Out href="https://platform.claude.com/settings/keys">Claude Console</Out>.</li><li>حطه في ملف <code dir="ltr">.env</code> بتاع الـ backend: <code dir="ltr">ANTHROPIC_API_KEY=...</code></li><li>شغّل السيرفر تاني.</li></ol>}
									</div>
								</Panel>
							</div>
							<Tracking t={d.tracking} o={o} />
						</>
					);
				}}
			</Load>
			<Seo o={o} />
			<Fold title="سجل كل اللي حصل"><Audit /></Fold>
			<Panel title="المشروع التجريبي" hint="لو لعبت فيه كتير وعايز تبدأ من الأول."><Btn icon={RotateCcw} onClick={() => setAsk({ title: 'تبدأ التجريبي من الأول؟', text: 'هيتمسح المشروع التجريبي بس ويرجع زي أول مرة. مشاريعك الحقيقية مش هتتأثر.', yes: 'ابدأ من الأول', onYes: () => act.mutate({ path: 'projects/reset-demo', success: 'رجع زي الأول' }, { onSuccess: () => { setAsk(null); go('home'); } }) })}>ابدأ من الأول</Btn></Panel>
			<Confirm ask={ask} onClose={() => setAsk(null)} busy={act.isPending} />
		</>
	);
}

'use client';

import { useState } from 'react';
import { Check, CheckCircle2, Copy, RotateCcw, Unplug, X, XCircle } from 'lucide-react';
import { baseImg } from '@/utils/axios';
import { Link } from '@/i18n/navigation';
import { guides, reviewed, settingsFields } from '../_data/connect-guides';
import { copy, currencyName, dateTime, fromMinor, num, toMinor, useAct, useMkt } from '../_lib/api';
import { L } from '../_lib/i18n';
import { purchaseSnippet, trackingSnippet } from '../_lib/snippet';
import { Btn, Confirm, Empty, Field, Fold, Input, Load, Modal, Note, Out, Panel, Pick, Tag, Term } from '../_components/ui';

const connState = () => ({ connected: [L('متوصل', 'Connected'), 'ok'], saved: [L('محفوظ ولسه ما اتجربش', 'Saved, not tested yet'), 'warn'], error: [L('فيه مشكلة', 'Has a problem'), 'danger'], disconnected: [L('مش متوصل', 'Not connected'), 'info'] });

function Steps({ test }) {
	if (!test) return null;
	return (
		<div className="space-y-2 rounded-xl border p-3 text-sm leading-6">
			<p className="text-xs text-muted-foreground">{L('آخر اختبار:', 'Last test:')} {dateTime(test.at)}</p>
			{test.steps.map(s => <div key={s.name} className="flex items-start gap-2">{s.ok ? <CheckCircle2 className="mt-1 size-4 shrink-0 text-emerald-600" aria-label={L('نجح', 'Passed')} /> : <XCircle className="mt-1 size-4 shrink-0 text-red-600" aria-label={L('فشل', 'Failed')} />}<span className="min-w-0 break-words"><strong>{s.name}:</strong> {s.detail}{!s.ok && s.fix && <span className="block font-medium">{L('اعمل إيه:', 'What to do:')} {s.fix}</span>}</span></div>)}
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
		<Modal wide open onClose={onClose} title={L(`ربط ${g.name}`, `Connect ${g.name}`)} description={L(`اتراجع على الصفحات الرسمية يوم ${reviewed()}. أسماء الزراير عند المنصة ممكن تختلف شوية.`, `Checked against the official pages on ${reviewed()}. Button names on the platform may differ slightly.`)}>
			{g.unverified && <Note tone="warn">{g.unverified}</Note>}
			<div className="grid gap-4 text-sm leading-6 sm:grid-cols-2">
				<div><h3 className="mb-1 font-semibold">{L('هنقدر', 'We can')}</h3><ul className="space-y-1">{g.can.map(x => <li key={x} className="flex gap-2"><Check className="mt-1 size-4 shrink-0 text-emerald-600" aria-hidden />{x}</li>)}</ul></div>
				<div><h3 className="mb-1 font-semibold">{L('مش هنقدر', 'We cannot')}</h3><ul className="space-y-1">{g.cannot.map(x => <li key={x} className="flex gap-2"><X className="mt-1 size-4 shrink-0 text-red-600" aria-hidden />{x}</li>)}</ul></div>
			</div>
			<div><h3 className="mb-2 font-semibold">{L('محتاج قبل ما تبدأ', 'You need before you start')}</h3>{g.need.map(x => <label key={x} className="flex min-h-10 cursor-pointer items-center gap-3 text-sm"><input type="checkbox" className="size-5 accent-[var(--color-primary-600)]" checked={ready.includes(x)} onChange={e => setReady(e.target.checked ? [...ready, x] : ready.filter(y => y !== x))} />{x}</label>)}</div>
			<ol className="space-y-3 text-sm leading-6">{g.steps.map((s, i) => <li key={i} className="flex gap-3"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-semibold">{i + 1}</span><span>{s.text}{s.link && <span className="block"><Out href={s.link}>{L('افتح الصفحة', 'Open the page')}</Out></span>}</span></li>)}</ol>
			<form autoComplete="off" className="space-y-4 border-t pt-4" onSubmit={e => { e.preventDefault(); setResult(null); act.mutate({ method: 'put', path: `connections/${p.provider}`, body: values }, { onSuccess: r => { setResult(r); setValues(v => ({ ...v, ...Object.fromEntries(g.fields.filter(f => f.secret).map(f => [f.key, ''])) })); } }); }}>
				<div className="grid gap-4 sm:grid-cols-2">
					{g.fields.map(f => <Field key={f.key} label={f.label} required={f.required} what={f.what} where={f.where} link={f.link} hint={f.secret && p.savedSecrets.includes(f.key) ? L('محفوظ. سيبه فاضي لو مش هتغيره.', 'Saved. Leave it empty to keep it.') : undefined}>{id => <Input id={id} dir="ltr" type={f.secret ? 'password' : 'text'} autoComplete={f.secret ? 'new-password' : 'off'} spellCheck={false} value={values[f.key]} onChange={e => setValues({ ...values, [f.key]: e.target.value })} />}</Field>)}
				</div>
				<p className="text-xs leading-5 text-muted-foreground">{L('المفاتيح بتروح للسيرفر، وتتشفر، ومش بترجع للمتصفح تاني. ما تبعتهاش لحد في شات.', 'Keys go to the server, are encrypted, and never come back to the browser. Do not send them to anyone in a chat.')}</p>
				{result && <Steps test={result.lastTest} />}
				{result?.status === 'connected' && <Note tone="ok">{L('الربط شغال للقراءة. اضغط "حدّث دلوقتي" في النتايج عشان الأرقام تنزل.', 'The read connection works. Press "Refresh now" in Results to bring in the numbers.')}</Note>}
				<div className="flex justify-end gap-2"><Btn onClick={onClose}>{result?.status === 'connected' ? L('تمام', 'Done') : L('إلغاء', 'Cancel')}</Btn><Btn type="submit" kind="main" busy={act.isPending} disabled={missing.length > 0}>{L('احفظ واختبر', 'Save and test')}</Btn></div>
			</form>
		</Modal>
	);
}

function Platform({ p }) {
	const act = useAct();
	const g = guides()[p.provider];
	const [open, setOpen] = useState(false);
	const [ask, setAsk] = useState(null);
	const STATE = connState();
	const [label, tone] = STATE[p.status] || STATE.disconnected;
	const linked = p.status !== 'disconnected';
	return (
		<Panel title={g.name} actions={<Tag tone={tone}>{label}</Tag>}>
			<div className="space-y-3 text-sm leading-6">
				<p className="text-muted-foreground">{linked ? `${L('الصلاحية:', 'Access:')} ${p.writeEnabled ? L('قراءة وإنشاء حملات بموافقتك', 'read, and create campaigns with your approval') : L('قراءة بس', 'read only')}. ${p.lastSyncAt ? `${L('آخر أرقام:', 'Latest numbers:')} ${dateTime(p.lastSyncAt)}.` : L('لسه ما جبناش أرقام.', 'No numbers fetched yet.')}` : g.can[0] + (g.readOnly ? L('. قراءة بس.', '. Read only.') : L('. بنبدأ بالقراءة بس.', '. We start read-only.'))}</p>
				{p.lastError && <Note tone="danger">{p.lastError}</Note>}
				{linked && <Steps test={p.lastTest} />}
				<div className="flex flex-wrap gap-2">
					<Btn small kind={linked ? 'plain' : 'main'} onClick={() => setOpen(true)}>{linked ? L('عدّل البيانات', 'Edit details') : L('ابدأ الربط', 'Start connecting')}</Btn>
					{linked && <Btn small busy={act.isPending && act.variables?.path.endsWith('/test')} onClick={() => act.mutate({ path: `connections/${p.provider}/test` })}>{L('اختبر الربط', 'Test the connection')}</Btn>}
					{linked && <Btn small kind="quiet" icon={Unplug} onClick={() => setAsk({ title: L(`تفصل ${g.name}؟`, `Disconnect ${g.name}?`), text: L('المفاتيح هتتمسح من السيرفر. الأرقام القديمة هتفضل.', 'The keys are deleted from the server. Old numbers stay.'), yes: L('افصل', 'Disconnect'), onYes: () => act.mutate({ method: 'delete', path: `connections/${p.provider}`, success: L('اتفصل', 'Disconnected') }, { onSettled: () => setAsk(null) }) })}>{L('افصل', 'Disconnect')}</Btn>}
				</div>
				{p.provider === 'meta' && p.status === 'connected' && (
					<div className="rounded-xl border p-3">
						<p className="font-medium">{L('صلاحية التعديل', 'Edit permission')}</p>
						<p className="mb-3 text-muted-foreground">{L('خطوة منفصلة. بتسمح للتطبيق يعمل حملات متوقفة، ويشغلها بموافقتك على كل واحدة. محتاجة المفتاح يكون معاه ads_management.', 'A separate step. It lets the app create paused campaigns and start each one with your approval. The token needs ads_management.')}</p>
						{p.writeEnabled ? <Btn small busy={act.isPending} onClick={() => act.mutate({ path: 'connections/meta/write', body: { enabled: false }, success: L('رجعنا للقراءة بس', 'Back to read only') })}>{L('رجّعها قراءة بس', 'Make it read only')}</Btn> : <Btn small onClick={() => setAsk({ title: L('تسمح للتطبيق يعمل حملات؟', 'Allow the app to create campaigns?'), text: L('هنجرب الصلاحية على ميتا من غير ما نعمل أي حملة. وبعدها أي تشغيل أو زيادة ميزانية هيفضل محتاج موافقتك.', 'We test the permission on Meta without creating any campaign. After that, every start or budget raise still needs your approval.'), yes: L('اسمح', 'Allow'), kind: 'main', onYes: () => act.mutate({ path: 'connections/meta/write', body: { enabled: true }, success: L('اتفعلت', 'Turned on') }, { onSettled: () => setAsk(null) }) })}>{L('فعّل صلاحية التعديل', 'Turn on edit permission')}</Btn>}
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
	const SETTINGS = settingsFields();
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
		if (!wrong.length) act.mutate({ method: 'put', path: 'settings', body, success: L('اتحفظت', 'Saved') }, { onSuccess: () => setDraft({}) });
	};
	const box = f => (
		<Field key={f.key} label={f.label} what={f.what} hint={f.money ? currencyName(s.currency) : f.unit} error={bad.includes(f.key) ? L('اكتب رقم بس', 'Numbers only') : undefined}>
			{id => f.options ? <Pick id={id} value={shown(f)} disabled={o.project.isDemo} onChange={v => setDraft({ ...draft, [f.key]: v })} options={f.options.map(x => [x, L(`${currencyName(x)} (${x})`, x)])} /> : <Input id={id} inputMode="decimal" className="tabular-nums" disabled={o.project.isDemo && f.money} value={shown(f)} onChange={e => setDraft({ ...draft, [f.key]: e.target.value })} />}
		</Field>
	);
	return (
		<Panel title={L('الإعدادات وسقف الصرف', 'Settings and spending caps')} hint={L('السيرفر نفسه بيرفض أي حاجة تعدي السقف، مش المساعد.', 'The server itself refuses anything over the cap, not the assistant.')}>
			<form onSubmit={save} className="space-y-4">
				{o.project.isDemo && <Note>{L('سقف المشروع التجريبي ثابت. افتح مشروعك الحقيقي عشان تحدد سقفك.', 'The practice project\'s caps are fixed. Open your real project to set your own.')}</Note>}
				<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{SETTINGS.filter(f => f.main).map(box)}</div>
				<Fold title={L('حدود القرارات (متقدم)', 'Decision thresholds (advanced)')}><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{SETTINGS.filter(f => !f.main).map(box)}</div></Fold>
				<div className="flex justify-end gap-2">{Object.keys(draft).length > 0 && <Btn icon={RotateCcw} onClick={() => { setDraft({}); setBad([]); }}>{L('تراجع', 'Undo')}</Btn>}<Btn type="submit" kind="main" busy={act.isPending} disabled={!Object.keys(draft).length}>{L('احفظ', 'Save')}</Btn></div>
			</form>
		</Panel>
	);
}

const sent = () => ({ sent: L('وصل لميتا', 'Reached Meta'), no_consent: L('من غير موافقة، فما اتبعتش', 'No consent, so not sent'), no_pixel: L('مفيش رقم Pixel', 'No Pixel ID'), no_test_code: L('تجربة، ومفيش كود تجربة', 'Test, but no test code'), failed: L('ميتا رفضته', 'Meta refused it'), received: L('وصل عندنا', 'Received here') });
function Tracking({ t, o }) {
	const currency = o.settings.currency;
	const SENT = sent();
	if (!t.publicKey) return <Panel title={L('القياس على الموقع', 'Website tracking')}><Empty title={L('المشروع التجريبي مالوش كود قياس', 'The practice project has no tracking code')} text={L('افتح مشروعك الحقيقي وهتلاقي الكود هنا.', 'Open your real project and you will find the code here.')} /></Panel>;
	const code = trackingSnippet({ endpoint: `${baseImg}/api/v1/marketing-track/${t.publicKey}`, pixelId: t.pixelId });
	const block = (text, name) => <div className="relative"><pre dir="ltr" tabIndex={0} aria-label={name} className="max-h-48 overflow-auto rounded-xl border bg-muted p-3 pt-12 text-start text-xs leading-5">{text}</pre><Btn small icon={Copy} className="absolute end-2 top-2" onClick={() => copy(text)}>{L('نسخ', 'Copy')}</Btn></div>;
	return (
		<Panel title={L('القياس على الموقع', 'Website tracking')} hint={<>{L('محتاجه لو البيع على موقع. بيشتغل من المتصفح', 'Needed if you sell on a website. It works from the browser')} (<Term k="pixel" />) {L('ومن السيرفر', 'and from the server')} (<Term k="capi" />) {L('بنفس الرقم، فالحدث بيتحسب مرة واحدة.', 'with the same ID, so each event counts once.')}</>}>
			<ol className="space-y-5 text-sm leading-6">
				<li><strong>{L('1. حط الكود ده في كل صفحات موقعك، قبل </head>', '1. Put this code on every page of your website, before </head>')}</strong>{!t.pixelId && <p className="text-muted-foreground">{L('لسه مفيش رقم Pixel. الزيارات هتتعد هنا بس، ومش هتوصل لميتا.', 'No Pixel ID yet. Visits are counted here only and do not reach Meta.')}</p>}<div className="mt-2">{block(code, L('كود القياس', 'Tracking code'))}</div></li>
				<li><strong>{L('2. حط ده في صفحة "تم الطلب"', '2. Put this on your "order placed" page')}</strong><p className="text-muted-foreground">{L('غيّر رقم الطلب والقيمة من موقعك.', 'Fill in the order ID and value from your website.')}</p><div className="mt-2">{block(purchaseSnippet(currency), L('كود الشراء', 'Purchase code'))}</div></li>
				<li><strong>{L('3. اربط رسالة الموافقة', '3. Connect your consent banner')}</strong><p className="text-muted-foreground">{L('لما الزائر يوافق، نادي', 'When the visitor agrees, call')} <code dir="ltr">mktConsent(true)</code>. {L('قبل الموافقة مش بنبعت أي بيانات لميتا.', 'Before consent we send nothing to Meta.')}</p></li>
				<li><strong>{L('4. جرّب', '4. Test it')}</strong><p className="text-muted-foreground">{L('حط "كود تجربة الأحداث" في ربط ميتا، وافتح موقعك وزود على اللينك', 'Put the "test event code" in the Meta connection, open your website and add to the link')} <code dir="ltr">?mkt_test=1</code>. {L('التجربة دي بتبعت من السيرفر بس، والحدث بيظهر تحت. قبل التشغيل الحقيقي امسح كود التجربة.', 'This test sends from the server only, and the event shows below. Remove the test code before going live.')}</p></li>
			</ol>
			<div className="mt-5 border-t pt-4">
				<h3 className="mb-2 text-sm font-semibold">{L(`آخر الأحداث (${num(t.received)} وصلوا)`, `Latest events (${num(t.received)} received)`)}</h3>
				{t.events.length ? <ul className="divide-y text-sm">{t.events.slice(0, 10).map(e => <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2"><strong dir="ltr">{e.event_name}</strong>{e.is_test && <Tag>{L('تجربة', 'Test')}</Tag>}<Tag tone={e.sent_status === 'sent' ? 'ok' : e.sent_status === 'failed' ? 'danger' : 'info'}>{SENT[e.sent_status] || e.sent_status}</Tag><span className="text-xs text-muted-foreground">{dateTime(e.created_at)}</span>{e.detail?.error && <span className="w-full text-xs text-red-700 dark:text-red-300">{e.detail.error}</span>}</li>)}</ul> : <p className="text-sm text-muted-foreground">{L('لسه مفيش أي حدث. أول ما تفتح موقعك بعد تركيب الكود، هيظهر هنا.', 'No events yet. The first time you open your website after adding the code, it shows here.')}</p>}
			</div>
		</Panel>
	);
}

function Seo({ o }) {
	const act = useAct();
	const [url, setUrl] = useState(o.project.isDemo ? '' : o.project.brief.saleLink);
	const r = act.data;
	return (
		<Panel title={<>{L('فحص صفحة لـ', 'Check a page for ')}<Term k="seo">{L('جوجل', 'Google')}</Term></>} hint={L('بنفتح صفحة واحدة ونقولك ناقصها إيه. مجاني ومن غير ربط.', 'We open one page and tell you what it is missing. Free, no connection needed.')}>
			<form className="flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); act.mutate({ path: 'seo', body: { url } }); }}><Input dir="ltr" type="url" aria-label={L('لينك الصفحة', 'Page link')} placeholder="https://" value={url} onChange={e => setUrl(e.target.value)} className="min-w-52 flex-1" /><Btn type="submit" busy={act.isPending} disabled={!url.trim()}>{L('افحص', 'Check')}</Btn></form>
			{r?.checks && <div className="mt-4"><p className="mb-2 text-sm font-medium">{L(`${r.passed} من ${r.total} تمام`, `${r.passed} of ${r.total} OK`)}</p><ul className="grid gap-x-6 gap-y-2 text-sm leading-6 md:grid-cols-2">{[...r.checks].sort((a, b) => a.ok - b.ok).map(x => <li key={x.code} className="flex items-start gap-2">{x.ok ? <CheckCircle2 className="mt-1 size-4 shrink-0 text-emerald-600" aria-label={L('تمام', 'OK')} /> : <XCircle className="mt-1 size-4 shrink-0 text-red-600" aria-label={L('ناقص', 'Missing')} />}<span className="min-w-0 break-words"><strong>{x.title}</strong><span className="block text-muted-foreground">{x.detail}</span></span></li>)}</ul></div>}
		</Panel>
	);
}

const auditNames = () => ({ 'project.create': L('مشروع جديد', 'New project'), 'settings.update': L('تعديل الإعدادات', 'Settings changed'), 'content.approved': L('موافقة على محتوى', 'Content approved'), 'content.published': L('محتوى اتنشر', 'Content published'), 'content.instagram_publish': L('نشر على إنستجرام', 'Published on Instagram'), 'campaign.create_paused': L('حملة اتعملت متوقفة', 'Campaign created paused'), 'campaign.launch': L('تشغيل حملة', 'Campaign started'), 'campaign.budget': L('تغيير ميزانية', 'Budget changed'), 'campaign.pause': L('إيقاف حملة', 'Campaign paused'), 'campaign.stop_all': L('وقف كل حاجة', 'Everything stopped'), 'campaign.delete_draft': L('مسح مسودة', 'Draft deleted'), 'campaign.changed_outside': L('اتغيرت من بره التطبيق', 'Changed outside the app'), 'approval.reject.launch': L('رفض تشغيل', 'Start declined'), 'approval.reject.budget': L('رفض ميزانية', 'Budget declined'), 'recommendation.accept': L('موافقة على توصية', 'Recommendation accepted'), 'recommendation.reject': L('رفض توصية', 'Recommendation declined'), 'integration.save': L('حفظ ربط', 'Connection saved'), 'integration.write': L('صلاحية التعديل', 'Edit permission'), 'integration.disconnect': L('فصل ربط', 'Disconnected'), 'lead.delete': L('مسح بيانات عميل', 'Lead data deleted') });
const who = () => ({ platform: L('المنصة', 'The platform'), 'spend-guard': L('حارس الصرف', 'Spend guard') });
function Audit() {
	const q = useMkt('audit');
	const ACTIONS = auditNames(), WHO = who();
	const brief = v => (v ? Object.entries(v).map(([k, x]) => `${k}: ${typeof x === 'object' ? JSON.stringify(x) : k.endsWith('Minor') ? x / 100 : x}`).join(L('، ', ', ')) : '');
	return <Load q={q}>{list => list.length ? <ul className="divide-y text-sm leading-6">{list.map(a => <li key={a.id} className="py-2"><strong>{ACTIONS[a.action] || a.action}</strong>{a.target && a.action !== 'lead.delete' && ` : ${a.target}`}<span className="block break-words text-xs text-muted-foreground">{dateTime(a.at)}{L('، ', ', ')}{WHO[a.actor] || L('إنت', 'You')}{a.before && `${L('، قبل: ', ', before: ')}${brief(a.before)}`}{a.after && `${L('، بعد: ', ', after: ')}${brief(a.after)}`}</span></li>)}</ul> : <p className="text-sm text-muted-foreground">{L('لسه مفيش حاجة متسجلة.', 'Nothing recorded yet.')}</p>}</Load>;
}

/** What the assistant adds when it is connected, so nothing on the page promises it before then. */
function Assistant({ d, o }) {
	const ai = d.usage;
	const purposes = { research: L('البحث', 'Research'), strategy: L('الخطة', 'Plan'), content: L('المحتوى', 'Content'), report: L('التقرير', 'Report'), assistant: L('الأسئلة', 'Questions'), reply: L('الردود', 'Replies'), ad_analysis: L('تحليل إعلان', 'Ad analysis') };
	return (
		<Panel title={L('المساعد (Claude)', 'Assistant (Claude)')} actions={<Tag tone={d.claude.configured ? 'ok' : 'info'}>{d.claude.configured ? L('متوصل', 'Connected') : L('مش متوصل', 'Not connected')}</Tag>}>
			<div className="space-y-3 text-sm leading-6">
				{d.claude.configured ? (
					<>
						<div className="flex justify-between gap-3"><span>{L('استهلاك الشهر ده', 'Used this month')}</span><strong className="tabular-nums" dir="ltr">${ai.costUsd.toFixed(2)} / ${o.settings.aiMonthlyCapUsd}</strong></div>
						<p className="text-muted-foreground">{L(`${num(ai.calls)} طلب. الرقم محسوب من أسعار Claude المعلنة، والفاتورة الحقيقية عند Anthropic.`, `${num(ai.calls)} requests. Worked out from Claude's published prices; the real bill is at Anthropic.`)}</p>
						{ai.byPurpose.length > 0 && <ul className="text-xs text-muted-foreground">{ai.byPurpose.map(b => <li key={b.purpose} className="flex justify-between"><span>{purposes[b.purpose] || b.purpose}</span><span dir="ltr">${b.cost_usd.toFixed(3)}</span></li>)}</ul>}
					</>
				) : (
					<>
						<p className="text-muted-foreground">{L('كل الصفحة شغالة من غيره. لما يتوصل، بيظهر: البحث في النت، تحليل إعلانات المنافسين، كتابة الخطة والمحتوى، اقتراح ردود للعملاء، التقرير الأسبوعي، وزرار "اسأل المساعد".', 'The whole page works without it. Once connected, these appear: web research, competitor ad analysis, writing the plan and content, reply suggestions for leads, the weekly report, and the "Ask the assistant" button.')}</p>
						<ol className="list-decimal space-y-1 ps-5"><li>{L('اعمل مفتاح من', 'Create a key in')} <Out href="https://platform.claude.com/settings/keys">Claude Console</Out>.</li><li>{L('حطه في ملف', 'Put it in the backend')} <code dir="ltr">.env</code> {L('بتاع الـ backend:', 'file:')} <code dir="ltr">ANTHROPIC_API_KEY=...</code></li><li>{L('شغّل السيرفر تاني.', 'Restart the server.')}</li></ol>
					</>
				)}
			</div>
		</Panel>
	);
}

export default function Connect({ o, go }) {
	const q = useMkt('connections');
	const act = useAct();
	const [ask, setAsk] = useState(null);
	return (
		<>
			<SettingsForm o={o} />
			<Load q={q}>
				{d => (
					<>
						{o.project.isDemo && <Note>{L('الربط بيخص مشاريعك الحقيقية. المشروع التجريبي مش بيستخدمه.', 'Connections belong to your real projects. The practice project does not use them.')}</Note>}
						<div className="grid items-start gap-4 lg:grid-cols-2">
							{d.platforms.map(p => <Platform key={p.provider} p={p} />)}
							<Panel title={L('واتساب', 'WhatsApp')} actions={<Tag tone={d.whatsapp.connected ? 'ok' : 'info'}>{d.whatsapp.connected ? L('متوصل', 'Connected') : L('مش متوصل', 'Not connected')}</Tag>}>
								<div className="space-y-3 text-sm leading-6"><p className="text-muted-foreground">{L('بنستخدم ربط واتساب الرسمي من ميتا الموجود عندك في صفحة "واتساب الرسمي". أدوات واتساب غير الرسمية ممكن تقفل رقمك، فمش بنستخدمها هنا.', 'We use the official Meta WhatsApp connection from your "Official WhatsApp" page. Unofficial WhatsApp tools can get your number blocked, so we do not use them here.')}</p>{d.whatsapp.number && <p dir="ltr" className="text-end">{d.whatsapp.number}</p>}<p className="text-muted-foreground">{L('لما عميل ييجي من إعلان، رقم الضغطة بيتحفظ مع أول رسالة. من تبويب العملاء تجيبهم كلهم.', 'When a customer comes from an ad, the click ID is saved with the first message. Bring them all in from the Leads tab.')}</p><Link href="/dashboard/meta-whatsapp" className="inline-flex min-h-9 items-center rounded-lg border px-3 font-medium hover:bg-muted">{L('افتح صفحة واتساب الرسمي', 'Open the Official WhatsApp page')}</Link></div>
							</Panel>
							<Assistant d={d} o={o} />
						</div>
						<Tracking t={d.tracking} o={o} />
					</>
				)}
			</Load>
			<Seo o={o} />
			<Fold title={L('سجل كل اللي حصل', 'Log of everything that happened')}><Audit /></Fold>
			<Panel title={L('المشروع التجريبي', 'Practice project')} hint={L('لو لعبت فيه كتير وعايز تبدأ من الأول.', 'If you played with it a lot and want to start over.')}><Btn icon={RotateCcw} onClick={() => setAsk({ title: L('تبدأ التجريبي من الأول؟', 'Reset the practice project?'), text: L('هيتمسح المشروع التجريبي بس ويرجع زي أول مرة. مشاريعك الحقيقية مش هتتأثر.', 'Only the practice project is cleared and set back to the start. Your real projects are not touched.'), yes: L('ابدأ من الأول', 'Start over'), onYes: () => act.mutate({ path: 'projects/reset-demo', success: L('رجع زي الأول', 'Reset done') }, { onSuccess: () => { setAsk(null); go('home'); } }) })}>{L('ابدأ من الأول', 'Start over')}</Btn></Panel>
			<Confirm ask={ask} onClose={() => setAsk(null)} busy={act.isPending} />
		</>
	);
}

'use client';

import { useEffect, useState } from 'react';
import { ArrowRight, Download, OctagonX, PlugZap, Smartphone } from 'lucide-react';
import { saveFile, useAct, useCs } from '../_lib/api';
import { CATEGORIES, dateTime, PLATFORMS, usd } from '../_lib/constants';
import { Area, Btn, Confirm, Demo, Field, IconBtn, Input, Load, Note, Panel, Segment, Select, Tag } from '../_components/ui';
import MediaPicker, { Thumb } from '../_components/MediaPicker';

const MORE = [['ideas', 'كل الأفكار والأرشيف'], ['calendar', 'التقويم'], ['results', 'الأداء'], ['sources', 'كل المصادر'], ['media', 'الوسائط'], ['series', 'السلاسل'], ['bank', 'بدايات وأسئلة'], ['launch', 'براند الزيت']];
const NEXT = { gemini: 'Gemini (مجاني)', claude: 'Claude', elevenlabs: 'ElevenLabs' };
/** Shared form shell: local copy, one save button that appears with the first change. */
function useDraft(value) {
	const [v, set] = useState(value);
	const text = JSON.stringify(value);
	useEffect(() => set(JSON.parse(text)), [text]);
	return [v, set, JSON.stringify(v) !== text];
}
function Card({ title, hint, k, value, children, body = v => v }) {
	const [v, set, dirty] = useDraft(value);
	const act = useAct();
	return <Panel title={title} hint={hint}><form className="space-y-3" onSubmit={e => { e.preventDefault(); act.mutate({ method: 'put', path: `settings/${k}`, body: body(v), ok: 'اتحفظ' }); }}>{children(v, set)}{dirty && <div className="flex gap-2"><Btn kind="main" type="submit" busy={act.isPending}>احفظ</Btn><Btn onClick={() => set(value)}>تراجع</Btn></div>}</form></Panel>;
}

function Brand({ s }) {
	const [pick, setPick] = useState(false);
	const COLORS = { olive: 'زيتوني', cream: 'بيج', gold: 'دهبي', ink: 'النص' };
	return (
		<Card title="هوية البراند" hint="بتتطبق على الفيديوهات الجديدة وصفحة الانتظار." k="brand" value={s.brand} body={v => ({ ...v, banned: v.banned.map(b => b.trim()).filter(Boolean) })}>
			{(v, set) => <>
				<Field label="الاسم">{id => <Input id={id} required maxLength={60} value={v.name} onChange={e => set({ ...v, name: e.target.value })} />}</Field>
				<div className="flex flex-wrap items-center gap-3">{v.logoMediaId && <div className="w-16"><Thumb m={{ id: v.logoMediaId, kind: 'image', hasFile: true }} className="aspect-square" /></div>}<Btn small onClick={() => setPick(true)}>{v.logoMediaId ? 'غيّر اللوجو' : 'اختار اللوجو'}</Btn>{v.logoMediaId && <Btn small kind="quiet" onClick={() => set({ ...v, logoMediaId: null })}>من غير لوجو</Btn>}</div>
				<div className="grid grid-cols-4 gap-2">{Object.entries(COLORS).map(([k, t]) => <Field key={k} label={t}>{id => <input id={id} type="color" className="h-11 w-full cursor-pointer rounded-lg border border-[var(--cs-line)] bg-transparent p-1" value={v.colors[k]} onChange={e => set({ ...v, colors: { ...v.colors, [k]: e.target.value } })} />}</Field>)}</div>
				<Field label="خط الفيديو" hint="الآيات بخط قرآني ثابت.">{id => <Select id={id} value={v.font} onChange={e => set({ ...v, font: e.target.value })} options={[['tajawal', 'تجوال'], ['messiri', 'المسيري'], ['amiri', 'أميري']]} />}</Field>
				<Field label="نبرة الكلام">{id => <Area id={id} value={v.tone} onChange={e => set({ ...v, tone: e.target.value })} />}</Field>
				<Field label="كلمات ممنوعة" hint="كل كلمة في سطر.">{id => <Area id={id} value={v.banned.join('\n')} onChange={e => set({ ...v, banned: e.target.value.split('\n') })} />}</Field>
				{pick && <MediaPicker onClose={() => setPick(false)} onPick={m => { if (m.kind === 'image') set({ ...v, logoMediaId: m.id }); setPick(false); }} />}
			</>}
		</Card>
	);
}

function Prompt({ p }) {
	const [v, set, dirty] = useDraft(p.body);
	const [old, setOld] = useState('');
	const act = useAct();
	const save = body => act.mutate({ method: 'put', path: `prompts/${p.key}`, body, ok: 'اتحفظت' });
	return (
		<details className="border-t border-[var(--cs-line)] py-2 first:border-0">
			<summary className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold">{p.title}{!p.isDefault && <Tag tone="gold">متعدلة</Tag>}</summary>
			<Area rows={9} aria-label={p.title} value={v} maxLength={6000} onChange={e => set(e.target.value)} />
			<div className="mt-2 flex flex-wrap gap-2"><Btn small kind="main" disabled={!dirty} busy={act.isPending} onClick={() => save({ body: v })}>احفظ</Btn>{!p.isDefault && <Btn small onClick={() => save({ reset: true })}>رجّع الافتراضي</Btn>}{p.versions.length > 0 && <Select aria-label="نسخة سابقة" className="min-w-52 flex-1" value={old} onChange={e => { setOld(e.target.value); const x = p.versions.find(y => y.id === e.target.value); if (x) set(x.body); }} options={[['', 'هات نسخة سابقة'], ...p.versions.map(x => [x.id, `${dateTime(x.at)}، ${x.by}`])]} />}</div>
		</details>
	);
}

function Services({ list }) {
	const act = useAct();
	const [result, setResult] = useState({});
	return (
		<Panel title="الخدمات" hint="المفاتيح على السيرفر بس، وعمرها ما بتظهر هنا.">
			<ul className="divide-y divide-[var(--cs-line)]">{list.map(s => <li key={s.name} className="py-3"><div className="flex flex-wrap items-center gap-2"><b className="min-w-0 flex-1 basis-40 text-sm">{s.label}</b><Tag tone={s.live ? 'ok' : 'gold'}>{s.live ? 'متصلة' : 'تجريبي'}</Tag><Btn small icon={PlugZap} busy={act.isPending && act.variables?.path === `services/${s.name}/test`} onClick={() => act.mutate({ path: `services/${s.name}/test` }, { onSuccess: r => setResult(x => ({ ...x, [s.name]: r })) })}>اختبر</Btn></div><p className="mt-1 text-[13px] leading-6 text-[var(--cs-soft)]">{s.note}{!s.live && s.keyName && <span className="block">المفتاح: {s.keyName.split(" + ").map(k => <code key={k} dir="ltr" className="block text-start text-[12px]">{k}</code>)}</span>}</p>{result[s.name] && <Note tone={result[s.name].ok ? 'ok' : 'warn'} className="mt-2">{result[s.name].message}</Note>}</li>)}</ul>
		</Panel>
	);
}

function Channels({ s }) {
	const q = useCs('channels', { staleTime: 300_000 });
	return <Card title="حسابات النشر" hint="أنهي حساب في Buffer لكل منصة." k="publish" value={s.publish}>{(v, set) => <Load q={q} lines={1}>{c => <>{!c.live && <Note tone="gold">Buffer مش متوصل، فدي حسابات تجريبية.</Note>}{Object.entries(PLATFORMS).map(([k, t]) => <Field key={k} label={t}>{id => <Select id={id} value={v.channels[k] || ''} onChange={e => set({ ...v, channels: { ...v.channels, [k]: e.target.value || null } })} options={[['', 'أول حساب متاح'], ...c.channels.filter(x => x.service === k).map(x => [x.id, x.name])]} />}</Field>)}</>}</Load>}</Card>;
}

const ACTION = {
	'approval.revoked': 'اتلغت موافقة على', 'backup.json': 'نزّل نسخة البيانات', 'backup.zip': 'نزّل نسخة كاملة', 'emergency.off': 'قفل إيقاف الطوارئ', 'emergency.on': 'شغّل إيقاف الطوارئ',
	'idea.bulk': 'ضاف قائمة أفكار', 'idea.create': 'ضاف فكرة', 'idea.move': 'نقل مرحلة', 'idea.suggest': 'طلب اقتراحات', 'idea.update': 'عدّل فكرة', 'idea.part2': 'عمل جزء تاني', 'idea.new_hook': 'عمل نسخة ببداية مختلفة', 'job.cancel': 'وقّف مهمة', 'job.retry': 'جرّب تاني',
	'media.archive': 'شال ملف من المكتبة', 'media.take': 'حفظ لقطة', 'media.upload': 'رفع ملف', 'metrics.csv': 'رفع أرقام CSV', 'metrics.manual': 'سجّل أرقام', 'occasion.add': 'ضاف مناسبة',
	'post.cancel': 'لغى ميعاد نشر', 'post.confirmed_missing': 'أكد إن البوست مانزلش', 'post.demo': 'نشر تجريبي', 'post.move': 'غيّر ميعاد', 'post.published_by_hand': 'سجّل إنه نشر بإيده', 'post.pulled_back': 'سحب بوست من Buffer', 'post.schedule': 'جدول نشر', 'post.sent_to_buffer': 'بعت بوست لـBuffer',
	'prompt.reset': 'رجّع تعليمات الـAI للافتراضي', 'prompt.save': 'عدّل تعليمات الـAI', 'pronunciation.save': 'حفظ نطق كلمة', 'question.add': 'سجّل سؤال', 'question.status': 'غيّر حالة سؤال', 'question.to_idea': 'حوّل سؤال لفكرة', 'report.week': 'عمل تقرير الأسبوع',
	'sample.create': 'ضاف عينة', 'sample.delete': 'مسح عينة', 'sample.file': 'رفع ملف عينة', 'sample.update': 'عدّل عينة', 'script.approved': 'وافق على النص', 'script.review': 'فحص النص', 'script.save': 'حفظ نسخة من النص', 'series.archive': 'أرشف سلسلة', 'series.create': 'عمل سلسلة', 'series.ramadan': 'عمل خطة رمضان', 'series.update': 'عدّل سلسلة', 'service.test': 'اختبر خدمة', 'settings.save': 'غيّر الإعدادات',
	'source.create': 'ضاف مصدر', 'source.delete': 'مسح مصدر', 'source.link': 'ربط مصدر', 'source.reviewed': 'راجع مصدر', 'source.unlink': 'فك مصدر', 'source.unreviewed': 'شال علامة المراجعة من مصدر', 'source.update': 'عدّل مصدر', 'supplier.archive': 'أرشف مورد', 'supplier.create': 'ضاف مورد', 'supplier.update': 'عدّل مورد', 'task.create': 'ضاف مهمة', 'task.delete': 'مسح مهمة', 'task.update': 'عدّل مهمة',
	'video.approved': 'وافق على الفيديو', 'video.render': 'ركّب الفيديو', 'video.preview': 'عمل معاينة', 'video.automedia': 'اختار لقطات آلي', 'voice.generate': 'ولّد صوت', 'voice.none': 'اختار فيديو من غير صوت', 'voice.upload': 'رفع تسجيل', 'waitlist.delete': 'مسح شخص من قايمة الانتظار', 'waitlist.export': 'نزّل قايمة الانتظار', 'waitlist.left': 'حد مسح بياناته من قايمة الانتظار',
};
function Log({ open }) {
	const q = useCs('audit');
	return <Panel title="السجل" hint="مين عمل إيه وإمتى. آخر 100 حركة."><Load q={q}>{l => <ol className="max-h-[32rem] divide-y divide-[var(--cs-line)] overflow-auto">{l.map(a => <li key={a.id} className="flex flex-wrap gap-x-3 py-2 text-[13px] leading-6"><time className="w-32 text-[var(--cs-soft)]">{dateTime(a.created_at)}</time><span className="min-w-0 flex-1 basis-48"><b>{a.actor}</b> {ACTION[a.action] || <span dir="ltr">{a.action}</span>}{a.title && <> <button type="button" className="underline underline-offset-2" onClick={() => open(a.target)}>{a.title}</button></>}</span></li>)}</ol>}</Load></Panel>;
}

export default function Settings({ open, go, back }) {
	const q = useCs('settings');
	const [tab, setTab] = useState('services');
	const [ask, setAsk] = useState(null);
	const act = useAct();
	const install = () => { const e = window.__so7baInstallPrompt; if (e) e.prompt(); else setAsk({ title: 'ثبّت الاستوديو على الموبايل', text: 'على iPhone: من Safari دوس مشاركة، وبعدها "إضافة إلى الشاشة الرئيسية". على Android: من قايمة Chrome اختار "تثبيت التطبيق". لو ماظهرتش، حدّث الصفحة وانت فاتح الاستوديو.', yes: 'تمام', kind: 'main', run: () => {} }); };
	return (
		<Load q={q}>
			{d => {
				const s = d.settings;
				return (
					<>
						<header className="flex items-center gap-1"><IconBtn label="رجوع" icon={ArrowRight} onClick={back} className="-ms-2" /><h2 className="text-xl font-extrabold">الإعدادات</h2></header>
						<Panel title={s.emergency ? 'إيقاف الطوارئ شغال' : 'إيقاف الطوارئ'} hint="بيوقف كل التوليد والنشر الآلي فورًا، وبيسحب من Buffer اللي لسه مانزلش." actions={<Btn kind={s.emergency ? 'main' : 'danger'} icon={OctagonX} busy={act.isPending && act.variables?.path === 'emergency'} onClick={() => (s.emergency ? setAsk({ title: 'ترجّع الشغل؟', text: 'البوستات المعتمدة اللي ميعادها لسه قريب هتكمل نشر.', yes: 'رجّع الشغل', kind: 'main', run: () => act.mutate({ path: 'emergency', body: { on: false }, ok: 'الشغل رجع' }) }) : act.mutate({ path: 'emergency', body: { on: true }, ok: 'كل حاجة وقفت' }))}>{s.emergency ? 'رجّع الشغل' : 'وقّف كل حاجة'}</Btn>} />
						<Segment label="قسم الإعدادات" value={tab} onChange={setTab} options={[['services', 'الخدمات'], ['spend', 'الصرف والخطة'], ['brand', 'البراند'], ['prompts', 'تعليمات الـAI'], ['backup', 'النسخ والسجل'], ['more', 'أقسام تانية']]} />
						{tab === 'services' && <div className="grid items-start gap-4 lg:grid-cols-2"><Services list={d.services} /><Channels s={s} /></div>}
						{tab === 'spend' && (
							<div className="grid items-start gap-4 lg:grid-cols-2">
								<div className="space-y-4"><Card title="حد الصرف" hint="لما أي حد يخلص، الخدمات المدفوعة بتقف." k="spend" value={s.spend} body={v => ({ dailyUsd: Number(v.dailyUsd), monthlyUsd: Number(v.monthlyUsd) })}>{(v, set) => <div className="grid grid-cols-2 gap-3"><Field label="في اليوم ($)">{id => <Input id={id} type="number" min={0} step="0.5" required value={v.dailyUsd} onChange={e => set({ ...v, dailyUsd: e.target.value })} />}</Field><Field label="في الشهر ($)">{id => <Input id={id} type="number" min={0} step="1" required value={v.monthlyUsd} onChange={e => set({ ...v, monthlyUsd: e.target.value })} />}</Field></div>}</Card>
									<Panel title="صرف الشهر ده">{d.costs.length ? <ul className="space-y-2 text-sm">{d.costs.map(c => <li key={c.service + c.demo} className="flex justify-between gap-3"><span>{NEXT[c.service] || c.service}، {c.n} مرة {c.demo && <Demo />}</span><b>{usd(c.usd)}</b></li>)}</ul> : <p className="text-sm text-[var(--cs-soft)]">مفيش صرف.</p>}{d.costs.some(c => c.demo) && <p className="mt-2 text-xs leading-5 text-[var(--cs-soft)]">التجريبي ده اللي كان هيتدفع لو المفاتيح موجودة. مش محسوب من الحد.</p>}</Panel></div>
								<div className="space-y-4">
									<Card title="خطة المحتوى" k="plan" value={s.plan} body={v => ({ ...v, perDay: Number(v.perDay), stockDays: Number(v.stockDays), mix: Object.fromEntries(Object.entries(v.mix).map(([k, n]) => [k, Number(n)])) })}>{(v, set) => <>{Object.entries(CATEGORIES).map(([k, t]) => <Field key={k} label={`${t}: ${v.mix[k]}%`}>{id => <input id={id} type="range" min={0} max={100} step={5} value={v.mix[k]} onChange={e => set({ ...v, mix: { ...v.mix, [k]: Number(e.target.value) } })} />}</Field>)}{Object.values(v.mix).reduce((a, b) => a + Number(b), 0) !== 100 && <Note tone="warn">المجموع لازم يبقى 100%. دلوقتي {Object.values(v.mix).reduce((a, b) => a + Number(b), 0)}%.</Note>}
										<div className="grid grid-cols-2 gap-3"><Field label="فيديوهات في اليوم">{id => <Input id={id} type="number" min={0.1} max={5} step={0.1} value={v.perDay} onChange={e => set({ ...v, perDay: e.target.value })} />}</Field><Field label="نبهني لو أقل من (أيام)">{id => <Input id={id} type="number" min={1} max={60} value={v.stockDays} onChange={e => set({ ...v, stockDays: e.target.value })} />}</Field></div>
										<div className="grid grid-cols-3 gap-2">{Object.entries(PLATFORMS).map(([k, t]) => <Field key={k} label={t}>{id => <Input id={id} type="time" className="!px-2" value={v.times[k]} onChange={e => set({ ...v, times: { ...v.times, [k]: e.target.value } })} />}</Field>)}</div></>}</Card>
									<Card title="الهجري وموسم العصر" k="calendar" value={s.calendar} body={v => ({ ...v, hijriOffset: Number(v.hijriOffset) })}>{(v, set) => <><Field label="تعديل الهجري">{id => <Select id={id} value={v.hijriOffset} onChange={e => set({ ...v, hijriOffset: Number(e.target.value) })} options={[[-2, 'ناقص يومين'], [-1, 'ناقص يوم'], [0, 'زي الحساب'], [1, 'زيادة يوم'], [2, 'زيادة يومين']]} />}</Field><div className="grid grid-cols-2 gap-3">{[['from', 'الموسم من'], ['to', 'لحد']].map(([k, t]) => <Field key={k} label={t}>{id => <Input id={id} type="date" value={`2026-${v.season[k]}`} onChange={e => e.target.value && set({ ...v, season: { ...v.season, [k]: e.target.value.slice(5) } })} />}</Field>)}</div><p className="text-xs text-[var(--cs-soft)]">السنة مش مهمة، الموسم بيتكرر كل سنة.</p></>}</Card>
								</div>
							</div>
						)}
						{tab === 'more' && <Panel title="أقسام تانية" hint="مش محتاجها عشان تعمل فيديو. موجودة لو احتجتها."><div className="flex flex-wrap gap-2">{MORE.map(([k, t]) => <Btn key={k} onClick={() => go(k)}>{t}</Btn>)}</div></Panel>}
						{tab === 'brand' && <Brand s={s} />}
						{tab === 'prompts' && <Panel title="تعليمات الـAI" hint="القواعد الدينية والصحية ثابتة في السيرفر وبتتضاف فوق التعليمات دي دايمًا.">{d.prompts.map(p => <Prompt key={p.key} p={p} />)}</Panel>}
						{tab === 'backup' && <>
							<Panel title="نسخة من بياناتك" hint="السيرفر كمان بيحفظ نسخة لوحده كل يوم."><div className="flex flex-wrap gap-2"><Btn icon={Download} onClick={() => saveFile('export/zip', 'content-studio.zip')}>كل البيانات والملفات (ZIP)</Btn><Btn icon={Download} onClick={() => saveFile('export/json', 'content-studio.json')}>البيانات (JSON)</Btn><Btn icon={Download} onClick={() => saveFile('export/ideas', 'content-studio-ideas.csv')}>الأفكار (CSV)</Btn></div>{d.backups.length > 0 && <p className="mt-3 text-[13px] text-[var(--cs-soft)]">آخر نسخة على السيرفر: {typeof d.backups[0] === 'string' ? d.backups[0] : d.backups[0].name}</p>}</Panel>
							<Panel title="على الموبايل" actions={<Btn icon={Smartphone} onClick={install}>ثبّت الاستوديو</Btn>} hint="أيقونة بتفتح الاستوديو على طول." />
							<Log open={open} />
						</>}
						<Confirm ask={ask} onClose={() => setAsk(null)} />
					</>
				);
			}}
		</Load>
	);
}

'use client';

import { useState } from 'react';
import { Copy, Download, MessageCircle, Plus, Trash2 } from 'lucide-react';
import { copy, dateTime, money, useAct, useMkt } from '../_lib/api';
import { Area, Btn, Confirm, Empty, Field, Input, Load, Modal, Note, Panel, Pick, Tag, Term } from '../_components/ui';
import { MoneyBox } from './Project';

const STAGES = [['new', 'جديد'], ['talking', 'اتكلمنا'], ['interested', 'مهتم'], ['won', 'اشترى'], ['lost', 'ماكملش']];
const SOURCES = [['manual', 'كتبته بنفسي'], ['whatsapp', 'واتساب'], ['whatsapp_ad', 'إعلان واتساب'], ['instagram', 'إنستجرام'], ['facebook', 'فيسبوك'], ['site', 'الموقع'], ['referral', 'حد رشحنا'], ['other', 'تاني']];
const sourceName = s => SOURCES.find(x => x[0] === s)?.[1] || s;
const origin = l => (l.campaign_name ? `${l.campaign_name}، إعلان: ${l.ad_name}` : l.utm?.headline ? `إعلان: ${l.utm.headline}` : sourceName(l.source));
const late = l => l.follow_up_at && new Date(l.follow_up_at) <= new Date() && !['won', 'lost'].includes(l.stage);
const localInput = v => { if (!v) return ''; const d = new Date(v); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };

/** Marking a sale asks for its value first, because every result is computed from it. */
function Won({ lead, o, onClose, onDone }) {
	const act = useAct();
	const [value, setValue] = useState(lead.value_minor ?? o.project.brief.priceMinor);
	return (
		<Modal open onClose={onClose} title={`${lead.name} اشترى`} description="اكتب قيمة البيعة عشان نحسب المكسب صح.">
			<MoneyBox aria-label="قيمة البيعة" currency={o.settings.currency} value={value} onChange={setValue} />
			{lead.from_ad && <Note>العميل ده جه من <Term k="ctwa">إعلان واتساب</Term>. لو Dataset واتساب متوصل، هنبلغ ميتا بالبيعة عشان تدور على ناس زيه. بنبعت رقم الضغطة والقيمة بس، من غير اسم ولا تليفون.</Note>}
			<div className="flex justify-end"><Btn kind="main" busy={act.isPending} disabled={value === null} onClick={() => act.mutate({ path: `leads/${lead.id}/move`, body: { stage: 'won', valueMinor: value }, success: 'مبروك! اتسجلت بيعة' }, { onSuccess: r => { onDone(r.conversion); onClose(); } })}>سجّل البيعة</Btn></div>
		</Modal>
	);
}

function LeadDialog({ lead, o, onClose, onWon }) {
	const act = useAct();
	const events = useMkt(`leads/${lead.id}/events`);
	const [f, setF] = useState({ name: lead.name, phone: lead.phone || '', email: lead.email || '', notes: lead.notes, source: lead.source, follow_up_at: localInput(lead.follow_up_at) });
	const [message, setMessage] = useState('');
	const [replies, setReplies] = useState(null);
	const [proof, setProof] = useState('');
	const [ask, setAsk] = useState(null);
	const set = patch => setF(x => ({ ...x, ...patch }));
	return (
		<Modal wide open onClose={onClose} title={lead.name} description={`جه من: ${origin(lead)}`}>
			<Field label="المرحلة">{id => <Pick id={id} value={lead.stage} options={STAGES} onChange={e => (e.target.value === 'won' ? onWon(lead) : act.mutate({ path: `leads/${lead.id}/move`, body: { stage: e.target.value }, success: 'اتنقل' }))} />}</Field>
			<form className="grid gap-4 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); act.mutate({ method: 'patch', path: `leads/${lead.id}`, body: { ...f, follow_up_at: f.follow_up_at ? new Date(f.follow_up_at).toISOString() : null }, success: 'اتحفظ' }); }}>
				<Field label="الاسم" required>{id => <Input id={id} value={f.name} maxLength={160} onChange={e => set({ name: e.target.value })} />}</Field>
				<Field label="التليفون">{id => <Input id={id} dir="ltr" inputMode="tel" value={f.phone} onChange={e => set({ phone: e.target.value })} />}</Field>
				<Field label="الإيميل">{id => <Input id={id} dir="ltr" type="email" value={f.email} onChange={e => set({ email: e.target.value })} />}</Field>
				<Field label="المصدر">{id => <Pick id={id} value={f.source} options={SOURCES.some(s => s[0] === f.source) ? SOURCES : [...SOURCES, [f.source, f.source]]} onChange={e => set({ source: e.target.value })} />}</Field>
				<Field label="فكرني أتابع يوم">{id => <Input id={id} type="datetime-local" value={f.follow_up_at} onChange={e => set({ follow_up_at: e.target.value })} />}</Field>
				<div className="sm:col-span-2"><Field label="ملاحظات">{id => <Area id={id} value={f.notes} maxLength={5000} onChange={e => set({ notes: e.target.value })} />}</Field></div>
				<div className="flex justify-end sm:col-span-2"><Btn type="submit" kind="main" busy={act.isPending && act.variables?.method === 'patch'} disabled={!f.name.trim()}>احفظ</Btn></div>
			</form>

			<section className="space-y-3 border-t pt-4">
				<h3 className="font-semibold">اقترح عليا رد</h3>
				<Field label="آخر رسالة من العميل (اختياري)">{id => <Area id={id} rows={2} value={message} maxLength={3000} onChange={e => setMessage(e.target.value)} />}</Field>
				<Btn busy={act.isPending && act.variables?.path.endsWith('/reply')} disabled={!o.project.isDemo && !o.aiConfigured} onClick={() => act.mutate({ path: `leads/${lead.id}/reply`, body: { message } }, { onSuccess: r => setReplies(r.replies) })}>اقترح</Btn>
				{!o.project.isDemo && !o.aiConfigured && <p className="text-xs text-muted-foreground">الاقتراح محتاج مفتاح Claude على السيرفر.</p>}
				{replies?.map((r, i) => <div key={i} className="rounded-lg border p-3 text-sm leading-6"><p className="text-xs text-muted-foreground">{r.label}</p><p className="whitespace-pre-wrap">{r.text}</p><div className="mt-2 flex flex-wrap gap-2"><Btn small icon={Copy} onClick={() => copy(r.text)}>نسخ</Btn>{lead.phone && <a className="inline-flex min-h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium hover:bg-muted" target="_blank" rel="noreferrer" href={`https://wa.me/${lead.phone}?text=${encodeURIComponent(r.text)}`}><MessageCircle className="size-4" aria-hidden />افتح واتساب</a>}</div></div>)}
				{replies && <p className="text-xs text-muted-foreground">إنت اللي بتبعت. مفيش حاجة بتتبعت من هنا.</p>}
			</section>

			<section className="space-y-3 border-t pt-4">
				<h3 className="font-semibold"><Term k="consent">الموافقة على الرسايل التسويقية</Term></h3>
				{lead.consent ? <Note tone="ok" action={<Btn small busy={act.isPending} onClick={() => act.mutate({ path: `leads/${lead.id}/consent`, body: { granted: false, source: 'طلب الإلغاء' }, success: 'اتلغت الموافقة' })}>لغى موافقته</Btn>}>موافق.</Note> : (
					<><Note tone="warn">مفيش موافقة متسجلة. ما تبعتلوش عروض، ورد بس على كلامه هو.</Note>
						<div className="flex flex-wrap gap-2"><Input aria-label="وافق إزاي وإمتى؟" placeholder="وافق إزاي وإمتى؟" value={proof} maxLength={500} onChange={e => setProof(e.target.value)} className="min-w-48 flex-1" /><Btn busy={act.isPending} disabled={!proof.trim()} onClick={() => act.mutate({ path: `leads/${lead.id}/consent`, body: { granted: true, source: proof }, success: 'اتسجلت الموافقة' })}>سجّل موافقته</Btn></div></>
				)}
				{lead.email && lead.consent && <a className="text-sm underline underline-offset-4" href={`mailto:${encodeURIComponent(lead.email)}`}>ابعتله إيميل من برنامج الإيميل عندك</a>}
			</section>

			<section className="border-t pt-4 text-sm">
				<h3 className="mb-2 font-semibold">اللي حصل</h3>
				<Load q={events} lines={1}>{list => <ul className="space-y-1 text-muted-foreground">{list.map(e => <li key={e.id}>{dateTime(e.created_at)}: {e.kind === 'stage' ? `من "${STAGES.find(s => s[0] === e.data.from)?.[1]}" لـ "${STAGES.find(s => s[0] === e.data.to)?.[1]}"` : 'اتضاف'}</li>)}{!list.length && <li>اتضاف {dateTime(lead.created_at)}</li>}</ul>}</Load>
			</section>
			<div className="border-t pt-4"><Btn small kind="dangerPlain" icon={Trash2} onClick={() => setAsk({ title: `تمسح كل بيانات ${lead.name}؟`, text: 'الاسم والتليفون والملاحظات والموافقات هتتمسح نهائي، ومش هترجع. لو كلمك على واتساب، محادثته هتفضل في صفحة واتساب.', yes: 'امسح نهائي', onYes: () => act.mutate({ method: 'delete', path: `leads/${lead.id}`, success: 'اتمسحت كل بياناته' }, { onSuccess: onClose }) })}>امسح بيانات العميل</Btn></div>
			<Confirm ask={ask} onClose={() => setAsk(null)} busy={act.isPending} />
		</Modal>
	);
}

export default function Leads({ o }) {
	const q = useMkt('leads');
	const act = useAct();
	const [openId, setOpenId] = useState(null);
	const [won, setWon] = useState(null);
	const [conversion, setConversion] = useState(null);
	const [form, setForm] = useState(null);
	const move = (lead, stage) => (stage === 'won' ? setWon(lead) : act.mutate({ path: `leads/${lead.id}/move`, body: { stage } }));
	return (
		<Load q={q}>
			{list => {
				const open = list.find(l => l.id === openId);
				return (
					<>
						<div className="flex flex-wrap items-center justify-between gap-3">
							<p className="text-sm text-muted-foreground">{list.length} عميل. الحركة بالقائمة اللي على كل كارت، أو بالسحب على الكمبيوتر.</p>
							<div className="flex flex-wrap gap-2">
								{!o.project.isDemo && <Btn icon={Download} busy={act.isPending && act.variables?.path === 'leads/import-whatsapp'} onClick={() => act.mutate({ path: 'leads/import-whatsapp' }, { onSuccess: r => setConversion({ info: `لقينا ${r.found} محادثة، وضفنا ${r.added} عميل جديد، منهم ${r.fromAds} من إعلانات.` }) })}>هات عملاء واتساب</Btn>}
								<Btn kind="main" icon={Plus} onClick={() => setForm({ name: '', phone: '', source: 'manual', notes: '' })}>ضيف عميل</Btn>
							</div>
						</div>
						{conversion?.info && <Note tone="ok">{conversion.info}</Note>}
						{conversion && 'sent' in conversion && <Note tone={conversion.sent ? 'ok' : 'warn'}>{conversion.sent ? 'البيعة وصلت لميتا.' : conversion.reason}</Note>}
						{!list.length ? <Panel><Empty title="لسه مفيش عملاء" text="ضيف أول حد سألك عن المنتج، حتى لو من صحابك." action={<Btn kind="main" onClick={() => setForm({ name: '', phone: '', source: 'manual', notes: '' })}>ضيف عميل</Btn>} /></Panel> : (
							<div className="flex snap-x gap-3 overflow-x-auto pb-3">
								{STAGES.map(([stage, label]) => {
									const items = list.filter(l => l.stage === stage);
									return (
										<section key={stage} aria-label={label} onDragOver={e => e.preventDefault()} onDrop={e => { const lead = list.find(l => l.id === e.dataTransfer.getData('text/plain')); if (lead && lead.stage !== stage) move(lead, stage); }} className="w-64 shrink-0 snap-start rounded-xl bg-muted/60 p-2 lg:w-auto lg:min-w-[8.3rem] lg:flex-1">
											<h2 className="mb-2 flex justify-between px-1 text-sm font-semibold">{label}<span className="tabular-nums text-muted-foreground">{items.length}</span></h2>
											<ul className="space-y-2">
												{items.map(l => (
													<li key={l.id} draggable onDragStart={e => e.dataTransfer.setData('text/plain', l.id)} className="rounded-lg border bg-card p-2.5">
														<button type="button" onClick={() => setOpenId(l.id)} className="block w-full text-start text-sm leading-6"><strong className="block hover:underline">{l.name}</strong><span className="block text-xs text-muted-foreground">{origin(l)}</span></button>
														{l.value_minor != null && l.stage === 'won' && <p className="mt-1 text-sm font-medium tabular-nums">{money(l.value_minor, l.currency)}</p>}
														{late(l) ? <div className="mt-1.5"><Tag tone="warn">ميعاد المتابعة جه</Tag></div> : l.follow_up_at && !['won', 'lost'].includes(l.stage) && <p className="mt-1 text-xs text-muted-foreground">متابعة {dateTime(l.follow_up_at)}</p>}
														<Pick aria-label={`انقل ${l.name}`} value={l.stage} options={STAGES} onChange={e => move(l, e.target.value)} className="mt-2 min-h-10 py-1 text-sm" />
													</li>
												))}
											</ul>
										</section>
									);
								})}
							</div>
						)}
						<Note>راجع قانون حماية البيانات الشخصية في بلدك قبل ما تجمع بيانات عملاء. خد اللي محتاجه بس، وامسح بيانات أي حد يطلب ده.</Note>
						{open && <LeadDialog key={open.id} lead={open} o={o} onClose={() => setOpenId(null)} onWon={setWon} />}
						{won && <Won lead={won} o={o} onClose={() => setWon(null)} onDone={setConversion} />}
						<Modal open={Boolean(form)} onClose={() => setForm(null)} title="عميل جديد">
							{form && (
								<form className="space-y-4" onSubmit={e => { e.preventDefault(); act.mutate({ path: 'leads', body: form, success: 'اتضاف' }, { onSuccess: () => setForm(null) }); }}>
									<Field label="الاسم" required>{id => <Input id={id} autoFocus value={form.name} maxLength={160} onChange={e => setForm({ ...form, name: e.target.value })} />}</Field>
									<Field label="التليفون" hint="من غير كود البلد هنعتبره مصري.">{id => <Input id={id} dir="ltr" inputMode="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />}</Field>
									<Field label="عرفك منين؟">{id => <Pick id={id} value={form.source} options={SOURCES} onChange={e => setForm({ ...form, source: e.target.value })} />}</Field>
									<Field label="ملاحظات">{id => <Area id={id} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />}</Field>
									<div className="flex justify-end"><Btn type="submit" kind="main" busy={act.isPending} disabled={!form.name.trim()}>ضيف</Btn></div>
								</form>
							)}
						</Modal>
					</>
				);
			}}
		</Load>
	);
}

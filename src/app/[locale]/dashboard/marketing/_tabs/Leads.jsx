'use client';

import { useState } from 'react';
import { Copy, Download, MessageCircle, Plus, Trash2 } from 'lucide-react';
import { copy, dateTime, money, useAct, useMkt } from '../_lib/api';
import { L } from '../_lib/i18n';
import { Area, Btn, Confirm, Empty, Field, Input, Load, Modal, Note, Panel, Pick, Tag, Term } from '../_components/ui';
import { MoneyBox } from './Project';

const stages = () => [['new', L('جديد', 'New')], ['talking', L('اتكلمنا', 'Talking')], ['interested', L('مهتم', 'Interested')], ['won', L('اشترى', 'Bought')], ['lost', L('ماكملش', 'Lost')]];
const sources = () => [['manual', L('كتبته بنفسي', 'Added by me')], ['whatsapp', L('واتساب', 'WhatsApp')], ['whatsapp_ad', L('إعلان واتساب', 'WhatsApp ad')], ['instagram', L('إنستجرام', 'Instagram')], ['facebook', L('فيسبوك', 'Facebook')], ['site', L('الموقع', 'Website')], ['referral', L('حد رشحنا', 'Referral')], ['other', L('تاني', 'Other')]];
const sourceName = s => sources().find(x => x[0] === s)?.[1] || s;
const origin = l => (l.campaign_name ? L(`${l.campaign_name}، إعلان: ${l.ad_name}`, `${l.campaign_name}, ad: ${l.ad_name}`) : l.utm?.headline ? L(`إعلان: ${l.utm.headline}`, `Ad: ${l.utm.headline}`) : sourceName(l.source));
const late = l => l.follow_up_at && new Date(l.follow_up_at) <= new Date() && !['won', 'lost'].includes(l.stage);
const localInput = v => { if (!v) return ''; const d = new Date(v); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
const STAGE_DOT = { new: 'bg-sky-500', talking: 'bg-violet-500', interested: 'bg-amber-500', won: 'bg-emerald-500', lost: 'bg-zinc-400' };

/** Marking a sale asks for its value first, because every result is computed from it. */
function Won({ lead, o, onClose, onDone }) {
	const act = useAct();
	const [value, setValue] = useState(lead.value_minor ?? o.project.brief.priceMinor);
	return (
		<Modal open onClose={onClose} title={L(`${lead.name} اشترى`, `${lead.name} bought`)} description={L('اكتب قيمة البيعة عشان نحسب المكسب صح.', 'Enter the sale value so the profit is calculated correctly.')}>
			<MoneyBox aria-label={L('قيمة البيعة', 'Sale value')} currency={o.settings.currency} value={value} onChange={setValue} />
			{lead.from_ad && <Note>{L('العميل ده جه من', 'This lead came from a')} <Term k="ctwa">{L('إعلان واتساب', 'WhatsApp ad')}</Term>. {L('لو Dataset واتساب متوصل، هنبلغ ميتا بالبيعة عشان تدور على ناس زيه. بنبعت رقم الضغطة والقيمة بس، من غير اسم ولا تليفون.', 'If the WhatsApp dataset is connected, we report the sale to Meta so it can find similar people. We send only the click ID and the value, no name or phone.')}</Note>}
			<div className="flex justify-end"><Btn kind="main" busy={act.isPending} disabled={value === null} onClick={() => act.mutate({ path: `leads/${lead.id}/move`, body: { stage: 'won', valueMinor: value }, success: L('مبروك! اتسجلت بيعة', 'Congratulations! Sale recorded') }, { onSuccess: r => { onDone(r.conversion); onClose(); } })}>{L('سجّل البيعة', 'Record the sale')}</Btn></div>
		</Modal>
	);
}

function LeadDialog({ lead, o, onClose, onWon }) {
	const act = useAct();
	const events = useMkt(`leads/${lead.id}/events`);
	const STAGES = stages(), SOURCES = sources();
	const [f, setF] = useState({ name: lead.name, phone: lead.phone || '', email: lead.email || '', notes: lead.notes, source: lead.source, follow_up_at: localInput(lead.follow_up_at) });
	const [message, setMessage] = useState('');
	const [replies, setReplies] = useState(null);
	const [proof, setProof] = useState('');
	const [ask, setAsk] = useState(null);
	const set = patch => setF(x => ({ ...x, ...patch }));
	// Suggested replies are written by the assistant, so that part only shows when it is connected.
	const ai = o.project.isDemo || o.aiConfigured;
	return (
		<Modal wide open onClose={onClose} title={lead.name} description={L(`جه من: ${origin(lead)}`, `Came from: ${origin(lead)}`)}>
			<Field label={L('المرحلة', 'Stage')}>{id => <Pick id={id} value={lead.stage} options={STAGES} onChange={v => (v === 'won' ? onWon(lead) : act.mutate({ path: `leads/${lead.id}/move`, body: { stage: v }, success: L('اتنقل', 'Moved') }))} />}</Field>
			<form className="grid gap-4 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); act.mutate({ method: 'patch', path: `leads/${lead.id}`, body: { ...f, follow_up_at: f.follow_up_at ? new Date(f.follow_up_at).toISOString() : null }, success: L('اتحفظ', 'Saved') }); }}>
				<Field label={L('الاسم', 'Name')} required>{id => <Input id={id} value={f.name} maxLength={160} onChange={e => set({ name: e.target.value })} />}</Field>
				<Field label={L('التليفون', 'Phone')}>{id => <Input id={id} dir="ltr" inputMode="tel" value={f.phone} onChange={e => set({ phone: e.target.value })} />}</Field>
				<Field label={L('الإيميل', 'Email')}>{id => <Input id={id} dir="ltr" type="email" value={f.email} onChange={e => set({ email: e.target.value })} />}</Field>
				<Field label={L('المصدر', 'Source')}>{id => <Pick id={id} value={f.source} options={SOURCES.some(s => s[0] === f.source) ? SOURCES : [...SOURCES, [f.source, f.source]]} onChange={v => set({ source: v })} />}</Field>
				<Field label={L('فكرني أتابع يوم', 'Remind me to follow up on')}>{id => <Input id={id} type="datetime-local" value={f.follow_up_at} onChange={e => set({ follow_up_at: e.target.value })} />}</Field>
				<div className="sm:col-span-2"><Field label={L('ملاحظات', 'Notes')}>{id => <Area id={id} value={f.notes} maxLength={5000} onChange={e => set({ notes: e.target.value })} />}</Field></div>
				<div className="flex justify-end sm:col-span-2"><Btn type="submit" kind="main" busy={act.isPending && act.variables?.method === 'patch'} disabled={!f.name.trim()}>{L('احفظ', 'Save')}</Btn></div>
			</form>

			{ai && (
				<section className="space-y-3 border-t pt-4">
					<h3 className="font-semibold">{L('اقترح عليا رد', 'Suggest a reply')}</h3>
					<Field label={L('آخر رسالة من العميل (اختياري)', 'The customer\'s last message (optional)')}>{id => <Area id={id} rows={2} value={message} maxLength={3000} onChange={e => setMessage(e.target.value)} />}</Field>
					<Btn busy={act.isPending && act.variables?.path.endsWith('/reply')} onClick={() => act.mutate({ path: `leads/${lead.id}/reply`, body: { message } }, { onSuccess: r => setReplies(r.replies) })}>{L('اقترح', 'Suggest')}</Btn>
					{replies?.map((r, i) => <div key={i} className="rounded-xl border p-3 text-sm leading-6"><p className="text-xs text-muted-foreground">{r.label}</p><p className="whitespace-pre-wrap">{r.text}</p><div className="mt-2 flex flex-wrap gap-2"><Btn small icon={Copy} onClick={() => copy(r.text)}>{L('نسخ', 'Copy')}</Btn>{lead.phone && <a className="inline-flex min-h-9 items-center gap-2 rounded-lg border px-3 text-sm font-medium hover:bg-muted" target="_blank" rel="noreferrer" href={`https://wa.me/${lead.phone}?text=${encodeURIComponent(r.text)}`}><MessageCircle className="size-4" aria-hidden />{L('افتح واتساب', 'Open WhatsApp')}</a>}</div></div>)}
					{replies && <p className="text-xs text-muted-foreground">{L('إنت اللي بتبعت. مفيش حاجة بتتبعت من هنا.', 'You do the sending. Nothing is sent from here.')}</p>}
				</section>
			)}

			<section className="space-y-3 border-t pt-4">
				<h3 className="font-semibold"><Term k="consent">{L('الموافقة على الرسايل التسويقية', 'Consent to marketing messages')}</Term></h3>
				{lead.consent ? <Note tone="ok" action={<Btn small busy={act.isPending} onClick={() => act.mutate({ path: `leads/${lead.id}/consent`, body: { granted: false, source: L('طلب الإلغاء', 'Asked to opt out') }, success: L('اتلغت الموافقة', 'Consent withdrawn') })}>{L('لغى موافقته', 'They opted out')}</Btn>}>{L('موافق.', 'Agreed.')}</Note> : (
					<><Note tone="warn">{L('مفيش موافقة متسجلة. ما تبعتلوش عروض، ورد بس على كلامه هو.', 'No consent recorded. Do not send offers; only reply to what they say.')}</Note>
						<div className="flex flex-wrap gap-2"><Input aria-label={L('وافق إزاي وإمتى؟', 'How and when did they agree?')} placeholder={L('وافق إزاي وإمتى؟', 'How and when did they agree?')} value={proof} maxLength={500} onChange={e => setProof(e.target.value)} className="min-w-48 flex-1" /><Btn busy={act.isPending} disabled={!proof.trim()} onClick={() => act.mutate({ path: `leads/${lead.id}/consent`, body: { granted: true, source: proof }, success: L('اتسجلت الموافقة', 'Consent recorded') })}>{L('سجّل موافقته', 'Record consent')}</Btn></div></>
				)}
				{lead.email && lead.consent && <a className="text-sm underline underline-offset-4" href={`mailto:${encodeURIComponent(lead.email)}`}>{L('ابعتله إيميل من برنامج الإيميل عندك', 'Email them from your email app')}</a>}
			</section>

			<section className="border-t pt-4 text-sm">
				<h3 className="mb-2 font-semibold">{L('اللي حصل', 'History')}</h3>
				<Load q={events} lines={1}>{list => <ul className="space-y-1 text-muted-foreground">{list.map(e => <li key={e.id}>{dateTime(e.created_at)}: {e.kind === 'stage' ? L(`من "${STAGES.find(s => s[0] === e.data.from)?.[1]}" لـ "${STAGES.find(s => s[0] === e.data.to)?.[1]}"`, `from "${STAGES.find(s => s[0] === e.data.from)?.[1]}" to "${STAGES.find(s => s[0] === e.data.to)?.[1]}"`) : L('اتضاف', 'added')}</li>)}{!list.length && <li>{L('اتضاف', 'Added')} {dateTime(lead.created_at)}</li>}</ul>}</Load>
			</section>
			<div className="border-t pt-4"><Btn small kind="dangerPlain" icon={Trash2} onClick={() => setAsk({ title: L(`تمسح كل بيانات ${lead.name}؟`, `Delete all of ${lead.name}'s data?`), text: L('الاسم والتليفون والملاحظات والموافقات هتتمسح نهائي، ومش هترجع. لو كلمك على واتساب، محادثته هتفضل في صفحة واتساب.', 'Name, phone, notes and consents are deleted for good and cannot be restored. If they messaged you on WhatsApp, the chat stays on the WhatsApp page.'), yes: L('امسح نهائي', 'Delete for good'), onYes: () => act.mutate({ method: 'delete', path: `leads/${lead.id}`, success: L('اتمسحت كل بياناته', 'All their data was deleted') }, { onSuccess: onClose }) })}>{L('امسح بيانات العميل', 'Delete lead data')}</Btn></div>
			<Confirm ask={ask} onClose={() => setAsk(null)} busy={act.isPending} />
		</Modal>
	);
}

export default function Leads({ o }) {
	const q = useMkt('leads');
	const act = useAct();
	const STAGES = stages(), SOURCES = sources();
	const [openId, setOpenId] = useState(null);
	const [won, setWon] = useState(null);
	const [conversion, setConversion] = useState(null);
	const [form, setForm] = useState(null);
	const move = (lead, stage) => (stage === 'won' ? setWon(lead) : act.mutate({ path: `leads/${lead.id}/move`, body: { stage } }));
	const blank = { name: '', phone: '', source: 'manual', notes: '' };
	return (
		<Load q={q}>
			{list => {
				const open = list.find(l => l.id === openId);
				return (
					<>
						<div className="flex flex-wrap items-center justify-between gap-3">
							<p className="text-sm text-muted-foreground">{L(`${list.length} عميل. حرّكهم بالقائمة اللي على كل كارت، أو بالسحب على الكمبيوتر.`, `${list.length} lead(s). Move them with the list on each card, or by dragging on a computer.`)}</p>
							<div className="flex flex-wrap gap-2">
								{!o.project.isDemo && <Btn icon={Download} busy={act.isPending && act.variables?.path === 'leads/import-whatsapp'} onClick={() => act.mutate({ path: 'leads/import-whatsapp' }, { onSuccess: r => setConversion({ info: L(`لقينا ${r.found} محادثة، وضفنا ${r.added} عميل جديد، منهم ${r.fromAds} من إعلانات.`, `Found ${r.found} chats and added ${r.added} new leads, ${r.fromAds} of them from ads.`) }) })}>{L('هات عملاء واتساب', 'Bring in WhatsApp leads')}</Btn>}
								<Btn kind="main" icon={Plus} onClick={() => setForm(blank)}>{L('ضيف عميل', 'Add lead')}</Btn>
							</div>
						</div>
						{conversion?.info && <Note tone="ok">{conversion.info}</Note>}
						{conversion && 'sent' in conversion && <Note tone={conversion.sent ? 'ok' : 'warn'}>{conversion.sent ? L('البيعة وصلت لميتا.', 'The sale reached Meta.') : conversion.reason}</Note>}
						{!list.length ? <Panel><Empty title={L('لسه مفيش عملاء', 'No leads yet')} text={L('ضيف أول حد سألك عن المنتج، حتى لو من صحابك.', 'Add the first person who asked about the product, even a friend.')} action={<Btn kind="main" onClick={() => setForm(blank)}>{L('ضيف عميل', 'Add lead')}</Btn>} /></Panel> : (
							<div className="flex snap-x gap-3 overflow-x-auto pb-3">
								{STAGES.map(([stage, label]) => {
									const items = list.filter(l => l.stage === stage);
									return (
										<section key={stage} aria-label={label} onDragOver={e => e.preventDefault()} onDrop={e => { const lead = list.find(l => l.id === e.dataTransfer.getData('text/plain')); if (lead && lead.stage !== stage) move(lead, stage); }} className="w-64 shrink-0 snap-start rounded-2xl border border-border/70 bg-card p-2 lg:w-auto lg:min-w-[9rem] lg:flex-1">
											<h2 className="mb-2 flex items-center justify-between px-1.5 pt-1 text-sm font-semibold"><span className="flex items-center gap-2"><span className={`size-2 rounded-full ${STAGE_DOT[stage]}`} aria-hidden />{label}</span><span className="rounded-full bg-muted px-2 text-xs tabular-nums text-muted-foreground">{items.length}</span></h2>
											<ul className="space-y-2">
												{items.map(l => (
													<li key={l.id} draggable onDragStart={e => e.dataTransfer.setData('text/plain', l.id)} className="rounded-xl border border-border/70 bg-background p-2.5">
														<button type="button" onClick={() => setOpenId(l.id)} className="block w-full text-start text-sm leading-6"><strong className="block hover:underline">{l.name}</strong><span className="block text-xs text-muted-foreground">{origin(l)}</span></button>
														{l.value_minor != null && l.stage === 'won' && <p className="mt-1 text-sm font-medium tabular-nums">{money(l.value_minor, l.currency)}</p>}
														{late(l) ? <div className="mt-1.5"><Tag tone="warn">{L('ميعاد المتابعة جه', 'Follow-up is due')}</Tag></div> : l.follow_up_at && !['won', 'lost'].includes(l.stage) && <p className="mt-1 text-xs text-muted-foreground">{L('متابعة', 'Follow up')} {dateTime(l.follow_up_at)}</p>}
														<Pick small aria-label={L(`انقل ${l.name}`, `Move ${l.name}`)} value={l.stage} options={STAGES} onChange={v => move(l, v)} className="mt-2" />
													</li>
												))}
											</ul>
										</section>
									);
								})}
							</div>
						)}
						<Note>{L('راجع قانون حماية البيانات الشخصية في بلدك قبل ما تجمع بيانات عملاء. خد اللي محتاجه بس، وامسح بيانات أي حد يطلب ده.', 'Check your country\'s personal data protection law before collecting customer data. Keep only what you need, and delete anyone\'s data when they ask.')}</Note>
						{open && <LeadDialog key={open.id} lead={open} o={o} onClose={() => setOpenId(null)} onWon={setWon} />}
						{won && <Won lead={won} o={o} onClose={() => setWon(null)} onDone={setConversion} />}
						<Modal open={Boolean(form)} onClose={() => setForm(null)} title={L('عميل جديد', 'New lead')}>
							{form && (
								<form className="space-y-4" onSubmit={e => { e.preventDefault(); act.mutate({ path: 'leads', body: form, success: L('اتضاف', 'Added') }, { onSuccess: () => setForm(null) }); }}>
									<Field label={L('الاسم', 'Name')} required>{id => <Input id={id} autoFocus value={form.name} maxLength={160} onChange={e => setForm({ ...form, name: e.target.value })} />}</Field>
									<Field label={L('التليفون', 'Phone')} hint={L('من غير كود البلد هنعتبره مصري.', 'Without a country code we treat it as Egyptian.')}>{id => <Input id={id} dir="ltr" inputMode="tel" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />}</Field>
									<Field label={L('عرفك منين؟', 'How did they find you?')}>{id => <Pick id={id} value={form.source} options={SOURCES} onChange={v => setForm({ ...form, source: v })} />}</Field>
									<Field label={L('ملاحظات', 'Notes')}>{id => <Area id={id} value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />}</Field>
									<div className="flex justify-end"><Btn type="submit" kind="main" busy={act.isPending} disabled={!form.name.trim()}>{L('ضيف', 'Add')}</Btn></div>
								</form>
							)}
						</Modal>
					</>
				);
			}}
		</Load>
	);
}

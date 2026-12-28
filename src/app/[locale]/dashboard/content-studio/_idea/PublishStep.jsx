'use client';

import { useEffect, useState } from 'react';
import { CalendarClock, CheckCircle2, Copy, Download, ExternalLink, Images, Send } from 'lucide-react';
import { copy, saveFile, useAct, useBlob, useCs } from '../_lib/api';
import { addDays, clock, dayName, PLATFORMS, POST_STATUS } from '../_lib/constants';
import { Btn, Confirm, Demo, Empty, Field, Input, Load, Modal, Note, Panel, Tag } from '../_components/ui';

const name = d => d.idea.title.replace(/[\\/:*?"<>|]/g, '');

function Slide({ id, n, single, title }) {
	const b = useBlob(`ideas/${id}/slides/${n}${single ? '?single=1' : ''}`);
	return <figure>{b.url ? <img src={b.url} alt={`صورة ${n + 1}`} className="aspect-[4/5] w-full rounded-xl object-cover" /> : <span className="grid aspect-[4/5] animate-pulse place-items-center rounded-xl bg-[var(--cs-tint)] text-xs">{b.error || 'بنرسمها'}</span>}<Btn small kind="quiet" icon={Download} className="mt-1 w-full" disabled={!b.url} onClick={() => Object.assign(document.createElement('a'), { href: b.url, download: `${title} ${n + 1}.png` }).click()}>حمّل</Btn></figure>;
}
function Slides({ id, d, onClose }) {
	const s = useCs(`ideas/${id}/slides`);
	return (
		<Modal open onClose={onClose} wide title="نفس المحتوى صور وبوست" hint="للنشر بإيدك. الشكل 1080×1350.">
			<Load q={s}>{x => <div className="space-y-5">
				{!x.approved && <Note tone="warn">النص لسه مش معتمد، فالصور عليها "مسودة".</Note>}
				<div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{x.list.map((_, n) => <Slide key={n} id={id} n={n} title={name(d)} />)}</div>
				<div><h3 className="mb-2 text-sm font-bold">صورة واحدة</h3><div className="w-40"><Slide id={id} n={0} single title={`${name(d)} صورة`} /></div></div>
				<div><h3 className="mb-2 text-sm font-bold">منشور فيسبوك</h3><p className="whitespace-pre-line rounded-xl bg-[var(--cs-tint)] p-4 text-sm leading-7">{x.text}</p><Btn small icon={Copy} className="mt-2" onClick={() => copy(x.text)}>انسخ المنشور</Btn></div>
			</div>}</Load>
		</Modal>
	);
}

export function Done({ post, onClose }) {
	const [url, setUrl] = useState('');
	const act = useAct();
	return <Modal open onClose={onClose} title={`نزل على ${PLATFORMS[post.platform]}؟`} hint="سجّلها بعد ما تنشره بإيدك أو تتأكد إنه نزل."><form className="space-y-3" onSubmit={e => { e.preventDefault(); act.mutate({ path: `posts/${post.id}/published`, body: { url }, ok: 'اتسجل إنه اتنشر' }, { onSuccess: onClose }); }}><Field label="رابط البوست (اختياري)">{id => <Input id={id} type="url" dir="ltr" placeholder="https://" value={url} onChange={e => setUrl(e.target.value)} />}</Field><Btn kind="main" type="submit" busy={act.isPending} className="w-full">تم النشر</Btn></form></Modal>;
}

/** Where each platform takes an upload by hand. */
const HAND = { tiktok: 'https://www.tiktok.com/tiktokstudio/upload', facebook: 'https://www.facebook.com/reels/create', instagram: 'https://www.instagram.com/' };

export function Post({ p, setDone, file }) {
	const [edit, setEdit] = useState(false);
	const [at, setAt] = useState(p.local);
	const [ask, setAsk] = useState(null);
	const act = useAct();
	const open = ['planned', 'failed'].includes(p.status);
	return (
		<li className="space-y-2 py-3">
			<div className="flex flex-wrap items-center gap-2 text-sm"><b>{PLATFORMS[p.platform]}</b><Tag tone={p.status === 'published' ? 'ok' : ['failed', 'unknown'].includes(p.status) ? 'danger' : 'info'}>{POST_STATUS[p.status]}</Tag>{p.demo && <Demo />}<span className="text-[13px] text-[var(--cs-soft)]">{dayName(p.local.slice(0, 10))}، {clock(p.local)}، {p.mode === 'manual' ? 'بإيدك' : p.via === 'meta' ? 'لوحده على حسابك' : 'عن طريق Buffer'}</span></div>
			{p.error && <p className="text-[13px] leading-6 text-[var(--cs-bad)]">{p.error}</p>}
			<div className="flex flex-wrap items-center gap-2">
				{open && file && <Btn small kind={p.mode === 'manual' ? 'main' : 'plain'} icon={ExternalLink} onClick={async () => { await copy(p.caption, 'الوصف اتنسخ والفيديو بيتحمّل. ارفعه والصق الوصف'); window.open(HAND[p.platform], '_blank', 'noopener'); file(); }}>افتح {PLATFORMS[p.platform]} ونزّله</Btn>}
				{p.status === 'unknown' && <Btn small onClick={() => act.mutate({ path: `posts/${p.id}/not-published`, ok: 'اتسجل إنه مانزلش' })}>مانزلش</Btn>}
				{(open || p.status === 'unknown') && <Btn small icon={CheckCircle2} onClick={() => setDone(p)}>{p.status === 'unknown' ? 'نزل فعلًا' : 'نزّلته'}</Btn>}
				{p.status === 'planned' && <Btn small icon={CalendarClock} onClick={() => setEdit(!edit)}>غيّر الميعاد</Btn>}
				{['planned', 'failed', 'remote'].includes(p.status) && <Btn small kind="quiet" onClick={() => setAsk({ title: `تلغي نشر ${PLATFORMS[p.platform]}؟`, text: 'الفيديو والموافقات هيفضلوا زي ما هم.', yes: 'الغي الميعاد', run: () => act.mutate({ method: 'delete', path: `posts/${p.id}`, ok: 'اتلغى' }) })}>الغيه</Btn>}
				{p.url && <a href={p.url} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1 text-[13px] font-bold text-[var(--cs-olive)]"><ExternalLink className="size-4" aria-hidden />افتح البوست</a>}
			</div>
			{edit && <form className="flex gap-2" onSubmit={e => { e.preventDefault(); act.mutate({ method: 'patch', path: `posts/${p.id}`, body: { scheduledAt: at }, ok: 'الميعاد اتغير' }, { onSuccess: () => setEdit(false) }); }}><Input type="datetime-local" aria-label="الميعاد الجديد بتوقيت القاهرة" value={at} onChange={e => setAt(e.target.value)} /><Btn kind="main" type="submit" busy={act.isPending}>احفظ</Btn></form>}
			<Confirm ask={ask} onClose={() => setAsk(null)} />
		</li>
	);
}

function Plan({ id, d, p, free }) {
	const day = d.idea.planned_on && d.idea.planned_on > p.today ? d.idea.planned_on : addDays(p.today, 1);
	const [rows, set] = useState(() => Object.fromEntries(free.map(k => [k, { on: true, at: `${day}T${p.times[k]}`, mode: 'buffer' }])));
	const [checks, setChecks] = useState([]);
	const act = useAct();
	const list = free.filter(k => rows[k]?.on);
	const LIST = [
		['source', 'المصدر ظاهر في الفيديو والوصف'], ['pronunciation', d.audio?.mode === 'none' ? 'الفيديو من غير صوت، والنص مقروء' : 'سمعته كله والنطق سليم'], ['caption', 'قريت وصف كل منصة وهو سليم'],
		['aiLabel', !p.ai.needed ? 'مفيش صوت AI، فالعلامة مش مطلوبة' : list.some(k => !p.ai.byApi[k] || rows[k].mode === 'manual') || !p.live ? 'هحط علامة محتوى الـAI بإيدي في المنصات اللي محتاجاها' : 'علامة محتوى الـAI هتتحط لوحدها'],
	];
	return (
		<Panel title="حدد المواعيد" hint="كل المواعيد بتوقيت القاهرة.">
			{!p.live && <Note tone="gold" className="mb-3">Buffer مش متوصل. اللي هتجدوله هيتسجل "تجريبي" في ميعاده ومش هينزل فعلًا، إلا لو اخترت "بإيدي".</Note>}
			<div className="space-y-4">{free.map(k => (
				<div key={k} className="rounded-xl border border-[var(--cs-line)] p-3">
					<div className="flex flex-wrap items-center gap-3"><label className="flex min-h-11 w-28 items-center gap-2 text-sm font-bold"><input type="checkbox" checked={rows[k].on} onChange={e => set({ ...rows, [k]: { ...rows[k], on: e.target.checked } })} />{PLATFORMS[k]}</label>
						<Input type="datetime-local" className="min-w-44 flex-1" aria-label={`ميعاد ${PLATFORMS[k]}`} disabled={!rows[k].on} value={rows[k].at} onChange={e => set({ ...rows, [k]: { ...rows[k], at: e.target.value } })} />
						<select aria-label={`طريقة نشر ${PLATFORMS[k]}`} disabled={!rows[k].on} value={rows[k].mode} onChange={e => set({ ...rows, [k]: { ...rows[k], mode: e.target.value } })} className="cs-input !w-auto"><option value="buffer">آلي</option><option value="manual">بإيدي</option></select></div>
					{rows[k].on && <details className="mt-1 text-sm"><summary className="min-h-9 cursor-pointer py-1.5 text-[13px] font-bold text-[var(--cs-olive)]">الوصف</summary><p className="whitespace-pre-line rounded-lg bg-[var(--cs-tint)] p-3 text-[13px] leading-6">{p.captions[k]}</p></details>}
				</div>
			))}</div>
			<h3 className="mb-2 mt-5 text-sm font-bold">المراجعة الأخيرة</h3>
			<div className="space-y-2.5">{LIST.map(([k, t]) => <label key={k} className="flex cursor-pointer items-start gap-3 text-sm leading-6"><input type="checkbox" checked={checks.includes(k)} onChange={() => setChecks(checks.includes(k) ? checks.filter(x => x !== k) : [...checks, k])} />{t}</label>)}</div>
			{p.ai.needed && <p className="mt-2 text-[13px] leading-6 text-[var(--cs-soft)]">{p.ai.note}</p>}
			<Btn kind="main" icon={CalendarClock} className="mt-4 w-full" busy={act.isPending} disabled={!list.length || checks.length < 4} onClick={() => act.mutate({ path: `ideas/${id}/publish`, ok: 'اتجدول', body: { posts: list.map(k => ({ platform: k, scheduledAt: rows[k].at.slice(0, 16), mode: rows[k].mode })), checklist: Object.fromEntries(LIST.map(([k]) => [k, checks.includes(k)])) } })}>جدول {list.length === 1 ? PLATFORMS[list[0]] : `${list.length} منصات`}</Btn>
		</Panel>
	);
}

export default function PublishStep({ id, d, next }) {
	const p = useCs(`ideas/${id}/publish`, { refetchInterval: 30_000 });
	const [done, setDone] = useState(null);
	const [slides, setSlides] = useState(false);
	const [origin, setOrigin] = useState('');
	useEffect(() => setOrigin(window.location.origin), []);
	const extra = d.idea.version_id && <Btn icon={Images} onClick={() => setSlides(true)}>حوّله لصور أو بوست</Btn>;
	const ready = d.scriptApproved && d.videoApproved;
	return (
		<Load q={p}>
			{x => {
				const posts = x.posts.filter(q => q.status !== 'cancelled');
				const free = Object.keys(PLATFORMS).filter(k => !posts.some(q => q.platform === k && q.status !== 'failed'));
				const link = `${origin}/ar/olive-waitlist?ref=${x.refCode}`;
				return (
					<>
						{posts.length > 0 && <Panel title="المنصات"><ul className="divide-y divide-[var(--cs-line)]">{posts.map(q => <Post key={q.id} p={q} setDone={setDone} />)}</ul></Panel>}
						{!ready ? <Panel><Empty icon={Send} title="محتاج موافقتين" text={!d.scriptApproved ? 'النص لسه مش معتمد.' : 'الفيديو النهائي لسه مش معتمد.'} action={<div className="flex flex-wrap justify-center gap-2"><Btn kind="main" onClick={() => next(d.scriptApproved ? 'video' : 'script')}>{d.scriptApproved ? 'روح للفيديو' : 'روح للنص'}</Btn>{extra}</div>} /></Panel> : (
							<>
								{free.length > 0 && <Plan key={free.join()} id={id} d={d} p={x} free={free} />}
								<Panel title="انشره بإيدك" hint="البديل ده شغال دايمًا.">
									<div className="flex flex-wrap gap-2"><Btn icon={Download} onClick={() => saveFile(`ideas/${id}/video/file?download=1`, `${name(d)}.mp4`)}>حمّل الفيديو</Btn>{Object.entries(PLATFORMS).map(([k, t]) => <Btn key={k} icon={Copy} onClick={() => copy(x.captions[k], `وصف ${t} اتنسخ`)}>وصف {t}</Btn>)}{extra}</div>
									<div className="mt-4"><p className="mb-2 text-[13px] leading-6 text-[var(--cs-soft)]">رابط قايمة الانتظار لكل منصة، عشان نعرف الفيديو ده جاب كام واحد ومنين.</p><div className="flex flex-wrap gap-2">{Object.entries(PLATFORMS).map(([k, t]) => <Btn small key={k} icon={Copy} onClick={() => copy(`${link}&platform=${k}`, `رابط ${t} اتنسخ`)}>رابط {t}</Btn>)}</div></div>
								</Panel>
							</>
						)}
						{done && <Done post={done} onClose={() => setDone(null)} />}
						{slides && <Slides id={id} d={d} onClose={() => setSlides(false)} />}
					</>
				);
			}}
		</Load>
	);
}

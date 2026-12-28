'use client';

import { useState } from 'react';
import { CalendarClock, Check, Copy, Download, ExternalLink, ListPlus, Pencil, Send, ThumbsUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { copy, formOf, saveFile, useAct, useCs } from '../_lib/api';
import { addDays, clock, dayName, PLATFORMS } from '../_lib/constants';
import { Area, Btn, Input, Load, Note, Segment } from '../_components/ui';
import { Done, Post } from '../_idea/PublishStep';
import { Player } from '../_idea/VideoStep';
import { KeysModal } from './Keys';
import { Drop } from './Start';

/** Cairo wall time, the way the server reads it. */
const cairo = date => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date).map(x => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; };
const fileName = d => `${d.idea.title.replace(/[\\/:*?"<>|]/g, '').slice(0, 80)}.mp4`;
const Save = ({ id, d }) => <Btn small kind="quiet" icon={Download} onClick={() => saveFile(`ideas/${id}/video/file?download=1`, fileName(d))}>حمّله</Btn>;
/** What stops the owner's yes, and what only needs it said out loud. */
const split = (issues = []) => [[...new Set(issues.filter(i => i.level === 'block').map(i => i.message))], issues.filter(i => i.level === 'warn')];

/** The fourth step: watch it, then one yes. */
export function Watch({ id, d, edit }) {
	const w = useCs(`ideas/${id}/video`);
	const s = useCs(`ideas/${id}/script`);
	const [swap, setSwap] = useState(false);
	const act = useAct();
	const own = d.idea.own === 'video';
	return (
		<Load q={w} lines={2}>{v => <Load q={s} lines={1}>{x => {
			if (!v.video) return null;
			const [blocks, warns] = own ? split(x.issues) : [[], []];
			const ok = d.videoApproved && d.scriptApproved;
			const open = !d.scriptApproved || !d.videoApproved;
			const approve = async () => {
				try {
					// A finished video brings its own words, so one tap covers the caption and the picture.
					if (!d.scriptApproved) await act.mutateAsync({ path: `ideas/${id}/script/approve`, body: { versionId: x.version.id, acknowledge: [...new Set(warns.map(i => i.code))] } });
					await act.mutateAsync({ path: `ideas/${id}/video/approve`, ok: 'وافقت على الفيديو', body: { videoId: v.video.id } });
				} catch { /* already explained */ }
			};
			return (
				<div className="grid items-start gap-6 md:grid-cols-[240px_minmax(0,1fr)]">
					<Player id={id} v={v.video} kind="file" />
					<div className="min-w-0 space-y-4">
						{v.demo && <Note tone="gold">فيه جزء تجريبي، فمش هينزل بجد.</Note>}
						{open && <div><p className="font-bold">شوفه للآخر وبص على:</p><ul className="mt-1 list-disc ps-5 text-sm leading-8 text-[var(--ui-ink-2)]">{(own ? ['الصوت والصورة سليمين', 'مفيش معلومة محتاجة تتراجع'] : ['النطق سليم والكلام ماشي مع الصوت', 'اللقطات مناسبة للموضوع', ...(d.sources.length ? ['المصدر ظاهر في الآخر'] : [])]).map(t => <li key={t}>{t}</li>)}</ul></div>}
						{blocks.length > 0 && <Note tone="danger">لازم يتصلح الأول: {blocks.join(' ')}</Note>}
						{open && warns.length > 0 && <Note tone="gold"><ul className="list-disc ps-4">{[...new Set(warns.map(i => i.message))].map(m => <li key={m}>{m}</li>)}</ul></Note>}
						<div className="flex flex-wrap gap-2">
							{!ok && <Btn kind="main" icon={ThumbsUp} busy={act.isPending} disabled={blocks.length > 0} onClick={approve}>موافق على الفيديو</Btn>}
							{d.idea.stage !== 'published' && (own ? <Btn icon={Pencil} onClick={() => setSwap(!swap)}>بدّل الفيديو</Btn> : <Btn icon={Pencil} onClick={edit}>عدّل الفيديو</Btn>)}
							<Save id={id} d={d} />
						</div>
						{swap && <Drop accept="video/mp4,video/quicktime,.mp4,.mov" title="حط الفيديو الجديد" hint="هيحتاج موافقتك من تاني" busy={act.isPending} onFile={f => act.mutate({ path: `ideas/${id}/own/video`, body: formOf(f), ok: 'الفيديو اتبدل' }, { onSuccess: () => setSwap(false) })} />}
					</div>
				</div>
			);
		}}</Load>}</Load>
	);
}

/** The post as people will see it, one platform at a time, with its words open to change. */
function Preview({ id, v, p, d, s, at, setAt, locked }) {
	const [edit, setEdit] = useState(null);
	const act = useAct();
	const name = p.routes?.[at]?.account || d.brand || PLATFORMS[at];
	const save = async () => {
		try {
			const next = await act.mutateAsync({ method: 'put', path: `ideas/${id}/script`, body: { ...s.content, captions: { ...s.content.captions, [at]: edit } } });
			// The owner wrote these words and pressed "approve": the new text gets its own approval.
			await act.mutateAsync({ path: `ideas/${id}/script/approve`, ok: 'الوصف اتحفظ', body: { versionId: next.version.id, acknowledge: [...new Set(next.issues.filter(i => i.level === 'warn').map(i => i.code))] } });
			setEdit(null);
		} catch { /* already explained */ }
	};
	return (
		<div className="min-w-0">
			<Segment label="شكل البوست على" value={at} onChange={k => { setAt(k); setEdit(null); }} options={Object.entries(PLATFORMS)} />
			<article className="cs-post">
				<header className="flex items-center gap-2.5 px-3.5 py-3"><span className="grid size-9 place-items-center rounded-full bg-[var(--ui-accent-soft)] text-sm font-extrabold text-[var(--ui-accent-strong)]" aria-hidden>{name.trim()[0]}</span><b dir="auto" className="min-w-0 flex-1 truncate text-sm">{name}</b></header>
				{edit === null ? <p dir="auto" className="max-h-52 overflow-y-auto whitespace-pre-line break-words px-3.5 pb-3 text-sm leading-7">{p.captions?.[at] || <span className="text-[var(--cs-soft)]">من غير وصف</span>}</p>
					: <div className="space-y-2 px-3.5 pb-3"><Area autoFocus rows={5} aria-label={`وصف ${PLATFORMS[at]}`} maxLength={2200} value={edit} onChange={e => setEdit(e.target.value)} />{(d.sources.length > 0 || s.content.hashtags.length > 0) && <p className="text-xs leading-5 text-[var(--cs-soft)]">المصدر والهاشتاجات بيتضافوا تحته لوحدهم.</p>}<div className="flex gap-2"><Btn small kind="main" busy={act.isPending} onClick={save}>احفظ ووافق عليه</Btn><Btn small onClick={() => setEdit(null)}>رجوع</Btn></div></div>}
				<Player id={id} v={v.video} kind="file" />
				<footer className="flex flex-wrap justify-center gap-1 p-2">{!locked && edit === null && <Btn small kind="quiet" icon={Pencil} onClick={() => setEdit(s.content.captions[at] || '')}>عدّل الوصف</Btn>}<Btn small kind="quiet" icon={Copy} onClick={() => copy(p.captions?.[at] || '')}>انسخه</Btn><Save id={id} d={d} /></footer>
			</article>
		</div>
	);
}

/** The last step: the finished post on one side, where and when on the other. */
export default function Publish({ id, d }) {
	const w = useCs(`ideas/${id}/video`);
	const s = useCs(`ideas/${id}/script`);
	const p = useCs(`ideas/${id}/publish`, { refetchInterval: d.idea.stage === 'scheduled' ? 15_000 : false });
	return <Load q={w} lines={2}>{v => v.video ? <Load q={s} lines={1}>{x => <Load q={p} lines={1}>{y => <Sheet id={id} d={d} v={v} s={x} p={y} />}</Load>}</Load> : null}</Load>;
}

function Sheet({ id, d, v, s, p }) {
	const posts = p.posts.filter(q => q.status !== 'cancelled');
	const free = Object.keys(PLATFORMS).filter(k => !posts.some(q => q.platform === k && q.status !== 'failed'));
	const [on, setOn] = useState(Object.keys(PLATFORMS));
	const [when, setWhen] = useState('queue');
	const [at, setAt] = useState(`${addDays(p.today, 1)}T20:00`);
	const [show, setShow] = useState('facebook');
	const [done, setDone] = useState(null);
	const [keys, setKeys] = useState(null);
	const act = useAct();
	const list = free.filter(k => on.includes(k));
	const how = k => p.routes?.[k]?.via;
	const hand = list.filter(k => !how(k));
	const send = async () => {
		const checklist = { source: true, pronunciation: true, caption: true, aiLabel: true };
		try {
			if (when === 'queue') await act.mutateAsync({ path: `ideas/${id}/queue`, ok: 'أخد دوره', body: { platforms: list, checklist } });
			else await act.mutateAsync({ path: `ideas/${id}/publish`, ok: when === 'later' ? 'اتجدول' : hand.length === list.length ? 'افتح كل منصة ونزّله' : 'هينزل خلال دقايق', body: { checklist, posts: list.map(platform => ({ platform, scheduledAt: when === 'now' ? cairo(new Date(Date.now() + 90_000)) : at.slice(0, 16), mode: how(platform) ? 'buffer' : 'manual' })) } });
		} catch { /* the reason is already on screen */ }
	};
	const label = { now: 'انشر دلوقتي', later: 'جدوله', queue: 'ضيفه للدور' }[when];
	const Icon = { now: Send, later: CalendarClock, queue: ListPlus }[when];
	return (
		<div className="grid items-start gap-6 md:grid-cols-[250px_minmax(0,1fr)]">
			<Preview id={id} v={v} p={p} d={d} s={s} at={show} setAt={setShow} locked={posts.length > 0} />
			<div className="min-w-0 space-y-5">
				{posts.length > 0 && <section><h4 className="text-sm font-bold">المواعيد</h4><ul className="divide-y divide-[var(--cs-line)]">{posts.map(q => <Post key={q.id} p={q} setDone={setDone} file={() => saveFile(`ideas/${id}/video/file?download=1`, fileName(d))} />)}</ul></section>}
				{v.demo ? <Note tone="gold">فيه جزء تجريبي، فمش هينزل بجد. وصّل المفاتيح واعمل الفكرة من جديد.</Note> : free.length > 0 && <>
					<fieldset><legend className="mb-1 text-sm font-bold">{posts.length ? 'ضيف منصة تانية' : 'هينزل فين'}</legend><div className="divide-y divide-[var(--cs-line)]">{free.map(k => (
						<div key={k} className="flex min-h-13 flex-wrap items-center gap-x-3 py-1.5">
							<label className="flex min-h-10 flex-1 basis-36 cursor-pointer items-center gap-3 text-[15px] font-semibold"><input type="checkbox" checked={on.includes(k)} onChange={() => { setOn(on.includes(k) ? on.filter(x => x !== k) : [...on, k]); setShow(k); }} />{PLATFORMS[k]}</label>
							<span className="text-[13px] text-[var(--cs-soft)]">{how(k) === 'meta' ? `لوحده على ${p.routes[k].account || 'صفحتك'}` : how(k) === 'buffer' ? 'لوحده عن طريق Buffer' : 'بإيدك'}</span>
							{!how(k) && <Btn small kind="quiet" onClick={() => setKeys(k === 'tiktok' ? ['buffer'] : ['meta', 'buffer'])}>خليه لوحده</Btn>}
						</div>
					))}</div></fieldset>
					<div className="space-y-3">
						<p className="text-sm font-bold">إمتى</p>
						<Segment label="ميعاد النشر" value={when} onChange={setWhen} options={[['queue', 'في الدور'], ['later', 'في ميعاد'], ['now', 'دلوقتي']]} />
						{when === 'queue' && <p className="text-[13px] leading-6 text-[var(--cs-soft)]">أول يوم فاضي: <b className="text-[var(--cs-ink)]">{dayName(p.nextFree.day)}</b>. {list.map(k => `${PLATFORMS[k]} ${clock(`${p.nextFree.day}T${p.nextFree.times[k]}`)}`).join('، ')}.</p>}
						{when === 'later' && <Input type="datetime-local" aria-label="الميعاد بتوقيت القاهرة" value={at} onChange={e => setAt(e.target.value)} />}
					</div>
					{hand.length > 0 && <p className="text-[13px] leading-6 text-[var(--cs-soft)]">{hand.map(k => PLATFORMS[k]).join(' و')}: {when === 'now' ? 'هيظهرلك زرار بيحمّل الفيديو وينسخ الوصف ويفتح صفحة الرفع.' : 'هنفكرك في الميعاد، وزرار واحد بيحمّل الفيديو وينسخ الوصف ويفتح صفحة الرفع.'}</p>}
					{p.ai.needed && <p className="text-[13px] leading-6 text-[var(--cs-soft)]">{p.ai.note}</p>}
					<Btn kind="main" icon={Icon} className="w-full" busy={act.isPending} disabled={!list.length} onClick={send}>{label} على {list.length === 1 ? PLATFORMS[list[0]] : list.length === 2 ? 'منصتين' : 'التلاتة'}</Btn>
				</>}
				{done && <Done post={done} onClose={() => setDone(null)} />}
				{keys && <KeysModal only={keys} onClose={() => setKeys(null)} />}
			</div>
		</div>
	);
}

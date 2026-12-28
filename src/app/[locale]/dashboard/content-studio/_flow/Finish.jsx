'use client';

import { useState } from 'react';
import { CheckCircle2, Copy, Download, Pencil, Send } from 'lucide-react';
import { copy, saveFile, useAct, useCs } from '../_lib/api';
import { addDays, PLATFORMS } from '../_lib/constants';
import { Btn, Input, Load, Note, Segment } from '../_components/ui';
import { Done, Post } from '../_idea/PublishStep';
import { Player } from '../_idea/VideoStep';

/** Cairo wall time, the way the server reads it. */
const cairo = date => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date).map(x => [x.type, x.value])); return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; };

/** Second stop: watch the video, choose where it goes, and one button. */
export default function Finish({ id, d, edit }) {
	const w = useCs(`ideas/${id}/video`);
	const p = useCs(`ideas/${id}/publish`, { refetchInterval: ['scheduled'].includes(d.idea.stage) ? 15_000 : false });
	return <Load q={w} lines={1}>{v => v.video ? <Load q={p} lines={1}>{x => <Sheet id={id} d={d} v={v} p={x} edit={edit} />}</Load> : null}</Load>;
}

function Sheet({ id, d, v, p, edit }) {
	const posts = p.posts.filter(q => q.status !== 'cancelled');
	const free = Object.keys(PLATFORMS).filter(k => !posts.some(q => q.platform === k && q.status !== 'failed'));
	const [on, setOn] = useState(Object.keys(PLATFORMS));
	const [when, setWhen] = useState('now');
	const [at, setAt] = useState(`${addDays(p.today, 1)}T20:00`);
	const [sure, setSure] = useState(false);
	const [done, setDone] = useState(null);
	const act = useAct();
	const name = `${d.idea.title.replace(/[\\/:*?"<>|]/g, '').slice(0, 80)}.mp4`;
	const list = free.filter(k => on.includes(k));
	const real = p.live && !v.demo;
	const approve = () => (d.videoApproved ? Promise.resolve() : act.mutateAsync({ path: `ideas/${id}/video/approve`, body: { videoId: v.video.id } }));
	const publish = async (mode = 'buffer') => {
		try {
			await approve();
			const now = mode === 'manual' || when === 'now';
			const scheduledAt = now ? cairo(new Date(Date.now() + 90_000)) : at.slice(0, 16);
			await act.mutateAsync({ path: `ideas/${id}/publish`, ok: mode === 'manual' ? 'علّم على كل منصة لما تنزله' : now ? 'هينزل خلال دقايق' : 'اتجدول', body: { posts: list.map(platform => ({ platform, scheduledAt, mode })), checklist: { source: true, pronunciation: true, caption: true, aiLabel: true } } });
			setSure(false);
		} catch { /* the reason is already on screen */ }
	};
	return (
		<div className="cs-card mt-3 grid items-start gap-6 p-4 sm:p-5 md:grid-cols-[230px_minmax(0,1fr)]">
			<div>
				<Player id={id} v={v.video} kind="file" />
				<div className="mt-3 flex justify-center gap-1"><Btn small kind="quiet" icon={Download} onClick={() => saveFile(`ideas/${id}/video/file?download=1`, name)}>حمّله</Btn>{d.idea.stage !== 'published' && <Btn small kind="quiet" icon={Pencil} onClick={edit}>عدّله</Btn>}</div>
			</div>
			<div className="min-w-0 space-y-4">
				{posts.length > 0 && <ul className="divide-y divide-[var(--cs-line)]">{posts.map(q => <Post key={q.id} p={q} setDone={setDone} />)}</ul>}
				{free.length > 0 && <>
					{v.demo && <Note tone="gold">الفيديو فيه جزء تجريبي، فمش هينزل بجد.</Note>}
					{!p.live && !v.demo && <Note tone="gold">Buffer لسه مش متوصل. وافق على الفيديو، وبعدها حمّله وانشره بإيدك.</Note>}
					<fieldset className="divide-y divide-[var(--cs-line)]"><legend className="mb-1 text-sm font-bold">{real ? 'هينزل فين' : 'الوصف لكل منصة'}</legend>{free.map(k => (
						<div key={k} className="py-1.5">
							{real && <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-semibold"><input type="checkbox" checked={on.includes(k)} onChange={() => setOn(on.includes(k) ? on.filter(x => x !== k) : [...on, k])} />{PLATFORMS[k]}</label>}
							<details className="text-[13px]"><summary className={real ? 'min-h-8 py-1 text-[var(--cs-soft)]' : 'min-h-10 py-2 text-[15px] font-semibold'}>{real ? 'الوصف اللي هينزل' : PLATFORMS[k]}</summary><p dir="auto" className="whitespace-pre-line rounded-xl bg-[var(--cs-tint)] p-3 leading-7">{p.captions?.[k]}</p><Btn small kind="quiet" icon={Copy} onClick={() => copy(p.captions[k])}>انسخه</Btn></details>
						</div>
					))}</fieldset>
					{real && <div className="space-y-3"><Segment label="ميعاد النشر" value={when} onChange={setWhen} options={[['now', 'دلوقتي'], ['later', 'في ميعاد']]} />{when === 'later' && <Input type="datetime-local" aria-label="الميعاد بتوقيت القاهرة" value={at} onChange={e => setAt(e.target.value)} />}</div>}
					{real && p.ai.needed && on.includes('facebook') && <p className="text-[13px] leading-6 text-[var(--cs-soft)]">الصوت معمول بالـAI. العلامة بتتحط لوحدها على تيك توك وإنستجرام، وعلى فيسبوك حطها بإيدك بعد ما ينزل.</p>}
					{real ? <>
						<label className="flex cursor-pointer items-start gap-3 text-sm leading-6"><input type="checkbox" checked={sure} onChange={e => setSure(e.target.checked)} />شفت الفيديو كله، والنطق والمصدر والوصف سليمين</label>
						<Btn kind="main" icon={Send} className="w-full" busy={act.isPending} disabled={!sure || !list.length} onClick={() => publish()}>{when === 'now' ? 'وافق وانشر' : 'وافق وجدول'} على {list.length === 1 ? PLATFORMS[list[0]] : list.length === 2 ? 'منصتين' : 'التلاتة'}</Btn>
					</> : !d.videoApproved ? <Btn kind="main" icon={CheckCircle2} className="w-full" busy={act.isPending} onClick={() => approve().catch(() => {})}>موافق على الفيديو</Btn>
						: v.demo ? <Note tone="ok">الفيديو معتمد. لما تحط المفاتيح، اعمل الفكرة من جديد بصوت ولقطات حقيقية.</Note>
							: <Btn kind="main" icon={Send} className="w-full" busy={act.isPending} onClick={() => publish('manual')}>هنشره بإيدي</Btn>}
				</>}
				{done && <Done post={done} onClose={() => setDone(null)} />}
			</div>
		</div>
	);
}

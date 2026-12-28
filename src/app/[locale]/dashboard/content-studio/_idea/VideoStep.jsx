'use client';

import { useState } from 'react';
import { CheckCircle2, Clapperboard, Download, Film, Images, Music, Wand2, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { saveFile, useAct, useBlob, useCs } from '../_lib/api';
import { Btn, Confirm, Empty, Field, IconBtn, Load, Note, Panel, Progress, Segment, Tag } from '../_components/ui';
import MediaPicker, { LICENSE, Thumb } from '../_components/MediaPicker';

const ROLE = { hook: 'البداية', body: 'كلام', ayah: 'آية', hadith: 'حديث', application: 'تطبيق' };

export function Player({ id, v, kind }) {
	const b = useBlob(`ideas/${id}/video/${kind}`, `${v.id}${v.updated_at}`);
	const poster = useBlob(v.hasCover ? `ideas/${id}/video/cover` : null, `${v.id}${v.updated_at}`);
	if (b.error) return <Note tone="danger">{b.error}</Note>;
	return b.url ? <video src={b.url} poster={poster.url || undefined} controls playsInline className="mx-auto aspect-[9/16] w-full max-w-[300px] rounded-2xl bg-black" /> : <div role="status" aria-label="بيحمّل الفيديو" className="mx-auto aspect-[9/16] w-full max-w-[300px] animate-pulse rounded-2xl bg-[var(--cs-tint)] motion-reduce:animate-none" />;
}

function Scene({ id, s, locked, change, look }) {
	const [pick, setPick] = useState(null);
	const [still, setStill] = useState(false);
	const pic = useBlob(still ? `ideas/${id}/video/still/${s.id}` : null, look);
	return (
		<li className="flex gap-3 py-3">
			<button type="button" onClick={() => setStill(!still)} aria-label={still ? 'اقفل شكل المشهد' : 'شوف شكل المشهد'} className={cn('shrink-0', still ? 'w-36' : 'w-16')}>
				{still ? (pic.url ? <img src={pic.url} alt={`شكل مشهد ${ROLE[s.role]}`} className="aspect-[9/16] w-full rounded-xl object-cover" /> : <span className="grid aspect-[9/16] animate-pulse place-items-center rounded-xl bg-[var(--cs-tint)] text-xs">{pic.error || 'بنرسمه'}</span>) : s.media ? <Thumb m={s.media} /> : <span className="grid aspect-[9/16] place-items-center rounded-xl border border-dashed border-[var(--cs-line)]"><Film className="size-5 text-[var(--cs-soft)]" aria-hidden /></span>}
			</button>
			<div className="min-w-0 flex-1">
				<p className="text-xs text-[var(--cs-soft)]">{ROLE[s.role]}، {s.start.toFixed(1)} لـ{s.end.toFixed(1)} ث</p>
				<p className="line-clamp-3 text-sm leading-6">{s.ayah ? s.ayah.label : s.text || s.show}</p>
				<div className="mt-1.5 flex flex-wrap items-center gap-1.5">
					{!locked && <Btn small onClick={() => setPick('clip')}>{s.media ? 'بدّل اللقطة' : 'اختار لقطة'}</Btn>}
					{!locked && s.media && <IconBtn label="شيل اللقطة" icon={X} onClick={() => change({ sceneId: s.id, mediaId: null })} />}
					{s.media?.overused && <Tag tone="warn">اللقطة اتكررت {s.media.uses} مرات</Tag>}
					{s.role === 'ayah' && !locked && (s.recitation ? <Btn small icon={X} onClick={() => change({ sceneId: s.id, recitationId: null })}>تلاوة {s.recitation.author}</Btn> : <Btn small icon={Music} onClick={() => setPick('voice')}>ضيف تلاوة</Btn>)}
				</div>
				{s.media?.page_url && <a href={s.media.page_url} target="_blank" rel="noreferrer" className="mt-1 block truncate text-xs text-[var(--cs-soft)] underline">{s.media.author} على {LICENSE[s.media.provider]?.[0] || s.media.provider}</a>}
			</div>
			{pick && <MediaPicker query={s.query} audio={pick === 'voice'} onClose={() => setPick(null)} onPick={m => { change({ sceneId: s.id, ...(pick === 'voice' ? { recitationId: m.id } : { mediaId: m.id }) }); setPick(null); }} />}
		</li>
	);
}

function Studio({ id, d, w, jobs, next }) {
	const v = w.video, locked = d.idea.stage === 'published';
	const [ask, setAsk] = useState(null);
	const [cover, setCover] = useState(v.cover_ms);
	const [show, setShow] = useState(null);
	const act = useAct();
	const job = jobs.find(j => ['render', 'preview', 'automedia'].includes(j.kind));
	const change = body => { const run = () => act.mutate({ method: 'patch', path: `ideas/${id}/video`, body }); if (w.approved) setAsk({ title: 'الفيديو معتمد', text: 'أي تغيير هيلغي موافقتك، ولازم يتركّب تاني.', yes: 'غيّر', kind: 'main', run }); else run(); };
	const start = k => act.mutate({ path: `ideas/${id}/video/${k}` });
	const final = v.status === 'ready' && v.hasFile;
	const kind = show || (final ? 'file' : v.hasPreview ? 'preview' : null);
	const empty = w.scenes.filter(s => !s.media).length;
	const look = `${v.template}${v.variant}${v.updated_at}`;
	const allowed = Object.entries(w.templates);
	return (
		<>
			{w.demo && <Note tone="gold">فيه جزء تجريبي (الصوت أو اللقطات)، فكلمة "تجريبي" هتظهر على الفيديو، ومش هيتنشر فعليًا.</Note>}
			{job && <Panel title={{ render: 'بنركّب الفيديو', preview: 'بنجهز المعاينة', automedia: 'بنختار اللقطات' }[job.kind]} hint="شغالة في الخلفية. تقدر تقفل الصفحة وترجع."><Progress job={job} onCancel={() => act.mutate({ path: `jobs/${job.id}/cancel` })} /></Panel>}
			<div className="grid items-start gap-4 lg:grid-cols-[320px_1fr]">
				<Panel title={kind === 'file' ? 'الفيديو النهائي' : kind === 'preview' ? 'معاينة سريعة' : 'الفيديو'} className="lg:sticky lg:top-16">
					{final && v.hasPreview && <Segment label="النسخة" className="mb-3" value={kind} onChange={setShow} options={[['file', 'النهائي'], ['preview', 'المعاينة']]} />}
					{kind ? <Player id={id} v={v} kind={kind} /> : <Empty icon={Clapperboard} title="لسه ماتركّبش" text="اختار اللقطات وبعدها ركّبه." />}
					<div className="mt-4 space-y-2">
						{final && !w.approved && <Btn kind="main" icon={CheckCircle2} className="w-full" busy={act.isPending && act.variables?.path.endsWith('/video/approve')} onClick={() => act.mutate({ path: `ideas/${id}/video/approve`, body: { videoId: v.id }, ok: 'وافقت على الفيديو' })}>أوافق على الفيديو</Btn>}
						{w.approved && <Btn kind="main" className="w-full" onClick={() => next('publish')}>كمّل للنشر</Btn>}
						{!final && !job && !locked && <>{empty > 0 && <Btn kind="main" icon={Wand2} className="w-full" disabled={act.isPending} onClick={() => start('auto-media')}>املى {empty} مشاهد ناقصة</Btn>}<Btn kind={empty ? 'plain' : 'main'} icon={Clapperboard} className="w-full" disabled={act.isPending} onClick={() => start('render')}>ركّب الفيديو النهائي</Btn><Btn className="w-full" disabled={act.isPending} onClick={() => start('preview')}>معاينة سريعة الأول</Btn></>}
						{final && <Btn icon={Download} className="w-full" onClick={() => saveFile(`ideas/${id}/video/file?download=1`, `${d.idea.title.replace(/[\\/:*?"<>|]/g, '')}.mp4`)}>حمّل MP4</Btn>}
						{w.approved && !locked && <Btn kind="quiet" className="w-full" onClick={() => act.mutate({ path: `ideas/${id}/video/unapprove` })}>الغي الموافقة</Btn>}
					</div>
				</Panel>
				<div className="space-y-4">
					<Panel title="الشكل">
						<div role="radiogroup" aria-label="القالب" className="grid grid-cols-2 gap-2 sm:grid-cols-4">{allowed.map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={v.template === k} disabled={locked || Boolean(job)} onClick={() => change({ template: k })} className={cn('min-h-12 rounded-xl border px-2 text-[13px] font-bold disabled:opacity-60', v.template === k ? 'border-[var(--cs-olive)] bg-[var(--cs-tint)]' : 'border-[var(--cs-line)]')}>{t.title}</button>)}</div>
						<Segment label="التنويعة" className="mt-3" value={v.variant} onChange={n => !locked && !job && change({ variant: n })} options={[0, 1, 2].map(n => [n, `تنويعة ${n + 1}`])} />
						<Field label={`الغلاف من الثانية ${(cover / 1000).toFixed(1)}`} className="mt-3">{fid => <input id={fid} type="range" min={0} max={Math.floor(w.seconds * 1000) - 200} step={100} disabled={locked || Boolean(job)} value={cover} onChange={e => setCover(Number(e.target.value))} onPointerUp={() => cover !== v.cover_ms && change({ coverMs: cover })} onKeyUp={() => cover !== v.cover_ms && change({ coverMs: cover })} />}</Field>
					</Panel>
					<Panel title="المشاهد" hint="دوس على الصورة تشوف شكل المشهد بالنص." actions={!locked && !job && <Btn small icon={Wand2} disabled={act.isPending || !empty} onClick={() => start('auto-media')}>{empty ? `املى ${empty} ناقصين` : 'اللقطات كاملة'}</Btn>}>
						<ol className="divide-y divide-[var(--cs-line)]">{w.scenes.map(s => <Scene key={s.id} id={id} s={s} locked={locked || Boolean(job)} look={look} change={scene => change({ scene })} />)}</ol>
					</Panel>
				</div>
			</div>
			<Confirm ask={ask} onClose={() => setAsk(null)} />
		</>
	);
}

export default function VideoStep({ id, d, jobs, next }) {
	const ready = d.audio?.status === 'ready';
	const w = useCs(ready ? `ideas/${id}/video` : null);
	const act = useAct();
	const running = jobs.map(j => j.id).join();
	const refetch = w.refetch;
	const [seen, setSeen] = useState(running);
	if (seen !== running) { setSeen(running); if (ready) setTimeout(refetch); }
	if (!ready) return <Panel><Empty icon={Clapperboard} title="جهّز الصوت الأول" text="أو اختار فيديو من غير صوت." action={<Btn kind="main" onClick={() => next('voice')}>روح للصوت</Btn>} /></Panel>;
	return <Load q={w}>{x => x.video ? <Studio key={x.video.id} id={id} d={d} w={x} jobs={jobs} next={next} /> : <Panel><Empty icon={Images} title="ابدأ تركيب الفيديو" text="هنختار قالب مناسب لنوع الفكرة، وتقدر تغيره." action={<Btn kind="main" icon={Clapperboard} busy={act.isPending} onClick={() => act.mutate({ path: `ideas/${id}/video` })}>ابدأ</Btn>} /></Panel>}</Load>;
}

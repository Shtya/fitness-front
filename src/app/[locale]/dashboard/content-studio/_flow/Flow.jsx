'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Archive, ArrowRight, Check, ChevronDown, Copy, ExternalLink, Pencil, Play, RotateCcw, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';
import { copy, formOf, useAct, useCs } from '../_lib/api';
import { dateTime } from '../_lib/constants';
import { Bar, Btn, Confirm, IconBtn, Load, Modal, Note, Segment, Tag } from '../_components/ui';
import { Ayah } from '../_components/SourceForm';
import SourcesStep from '../_idea/SourcesStep';
import ScriptStep from '../_idea/ScriptStep';
import VideoStep from '../_idea/VideoStep';
import VoiceStep from '../_idea/VoiceStep';
import { AGENTS, running, states } from './agents';
import Finish from './Finish';

const EDIT = { sources: ['المصادر', SourcesStep], script: ['تعديل النص', ScriptStep], voice: ['الصوت', VoiceStep], video: ['تعديل الفيديو', VideoStep] };
const SAY = { done: 'خلص', work: 'شغال دلوقتي', you: 'مستنيك', fail: 'وقف', next: 'جاي عليه الدور', wait: '' };
const WAY = { sent: 'راح', got: 'رجع', failed: 'فشل' };

/** Everything this agent was given and what it brought back, in order. */
function Log({ rows }) {
	return (
		<ol className="mt-3 space-y-3 border-s-2 border-[var(--cs-line)] ps-4">{rows.map(r => (
			<li key={r.id} className="text-[13px] leading-6">
				<p className="flex flex-wrap items-center gap-x-2 text-[var(--cs-soft)]"><b className={r.way === 'failed' ? 'text-[var(--cs-bad)]' : 'text-[var(--cs-ink)]'}>{WAY[r.way]}</b>{r.service && <span>{r.way === 'sent' ? `لـ${r.service}` : r.service}</span>}<time dateTime={r.created_at}>{dateTime(r.created_at)}</time></p>
				<p dir="auto" className="whitespace-pre-line break-words">{r.body}</p>
			</li>
		))}</ol>
	);
}

function Agent({ row: [key, name, Icon, what], state, job, rows, failure, children, edit }) {
	const [open, setOpen] = useState(false);
	const last = [...rows].reverse().find(r => r.way === 'got');
	return (
		<li className={cn('cs-step', `is-${state === 'next' ? 'wait' : state}`)}>
			<span className="cs-step__icon" aria-hidden>{state === 'done' ? <Check /> : <Icon />}</span>
			<div className="min-w-0">
				<div className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1">
					<h3 className="cs-step__name text-base font-bold">{name}</h3>
					{SAY[state] && <span className={cn('text-[13px]', state === 'fail' ? 'font-bold text-[var(--cs-bad)]' : state === 'you' ? 'font-bold text-[var(--ui-accent-strong)]' : 'text-[var(--cs-soft)]')}>{SAY[state]}</span>}
					<span className="flex-1" />
					{edit}
					{rows.length > 0 && <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 text-[13px] font-semibold text-[var(--ui-ink-2)] hover:bg-[var(--ui-hover)]"><span className="hidden sm:inline">اللي راح واللي رجع</span><span className="sm:hidden">السجل</span><ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden /></button>}
				</div>
				{state === 'wait' || state === 'next' ? <p className="text-[13px] leading-6 text-[var(--cs-soft)]">{what}</p> : state === 'done' && last && !open ? <p className="line-clamp-2 whitespace-pre-line text-[13px] leading-6 text-[var(--cs-soft)]">{last.body}</p> : null}
				{job && <div className="mt-2 max-w-md" role="status"><p className="mb-2 flex justify-between text-[13px]"><span>{job.message || 'بيبدأ'}</span><b className="tabular-nums">{job.progress}%</b></p><Bar value={job.progress} /></div>}
				{failure}
				{open && <Log rows={rows} />}
				{children}
			</div>
		</li>
	);
}

/** First stop: what the text was built on, the text itself, and one decision. */
function ReviewText({ id, d, edit }) {
	const s = useCs(`ideas/${id}/script`);
	const act = useAct();
	const busy = p => act.isPending && act.variables?.path === `ideas/${id}/${p}`;
	return (
		<Load q={s} lines={2}>{v => {
			if (!v.content) return null;
			// Sources are reviewed by this same button, so "not reviewed yet" is not a problem to solve first.
			const issues = v.issues.filter(i => i.code !== 'source_pending' || d.sources.some(x => x.gaps?.length));
			const blocks = [...new Set(issues.filter(i => i.level === 'block').map(i => i.message))];
			const warns = [...new Map(issues.filter(i => i.level === 'warn').map(i => [i.message, i])).values()];
			return (
				<div className="cs-card mt-3 p-4 sm:p-5">
					{v.version.demo && <Note tone="gold" className="mb-4">نص تجريبي ثابت. النص الحقيقي هيبدأ يتكتب بعد مفتاح Gemini.</Note>}
					<div className="space-y-3 text-[15.5px] leading-8">{v.content.scenes.map(x => {
						const src = d.sources.find(y => y.id === x.sourceId);
						if (x.role === 'ayah') return src && <Ayah key={x.id} source={src} />;
						return <p key={x.id} dir="auto" className={cn(x.role === 'hook' && 'text-lg font-extrabold')}>{x.say || x.show}</p>;
					})}</div>
					<p className="mt-3 text-[13px] text-[var(--cs-soft)]">{v.words} كلمة، حوالي {v.seconds} ثانية</p>
					<div className="mt-5 border-t border-[var(--cs-line)] pt-4">
						<h4 className="mb-2 text-sm font-bold">المصادر اللي اتكتب منها</h4>
						<ul className="space-y-1">{d.sources.map(x => (
							<li key={x.id}><details className="text-sm"><summary className="min-h-10 py-2 font-semibold">{x.title}{x.gaps?.length > 0 && <Tag tone="warn" className="ms-2">ناقص: {x.gaps.join('، ')}</Tag>}</summary>
								<p dir="auto" className="max-h-56 overflow-y-auto whitespace-pre-line rounded-xl bg-[var(--cs-tint)] p-3 text-[13px] leading-7">{x.body}</p>
								{x.url && <a href={x.url} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1 text-[13px] font-bold text-[var(--ui-accent-strong)]">افتح المصدر<ExternalLink className="size-3.5" aria-hidden /></a>}
							</details></li>
						))}</ul>
						<details className="mt-1 text-sm"><summary className="min-h-10 py-2 font-semibold">الوصف لكل منصة</summary><div className="space-y-3">{Object.entries(v.captions || {}).map(([k, t]) => <div key={k}><b className="text-xs capitalize text-[var(--cs-soft)]">{k}</b><p dir="auto" className="whitespace-pre-line text-[13px] leading-7">{t}</p></div>)}</div></details>
					</div>
					{blocks.length > 0 && <Note tone="danger" className="mt-4">لازم يتصلح الأول: {blocks.join(' ')}</Note>}
					{warns.length > 0 && <Note tone="gold" className="mt-4"><b>خد بالك</b><ul className="list-disc ps-4">{warns.map(w => <li key={w.message}>{w.message}</li>)}</ul></Note>}
					<div className="mt-5 flex flex-wrap items-center gap-2">
						<Btn kind="main" icon={Check} busy={busy('go')} disabled={blocks.length > 0 || act.isPending} onClick={() => act.mutate({ path: `ideas/${id}/go`, body: { versionId: v.version.id, sourceIds: d.sources.map(x => x.id), acknowledge: [...new Set(warns.map(w => w.code))] } })}>{warns.length ? 'موافق رغم الملاحظات، كمّل' : 'راجعته وموافق، كمّل'}</Btn>
						<Btn icon={Pencil} onClick={() => edit('script')}>عدّل النص</Btn>
						<Btn kind="quiet" onClick={() => edit('sources')}>المصادر</Btn>
						<Btn kind="quiet" icon={RotateCcw} busy={busy('script/generate')} disabled={act.isPending} onClick={() => act.mutate({ path: `ideas/${id}/script/generate`, body: { action: 'rewrite' } }, { onSuccess: r => (r.enough ? toast.success('اتكتب من جديد') : toast.error(r.message, { duration: 9000 })) })}>اكتبه تاني</Btn>
					</div>
				</div>
			);
		}}</Load>
	);
}

/** The owner's own voice, or one made on another site: copy, record, drop the file back. */
function MyVoice({ id }) {
	const s = useCs(`ideas/${id}/script`);
	const [over, setOver] = useState(false);
	const input = useRef(null);
	const act = useAct();
	const text = (s.data?.content?.scenes || []).filter(x => x.role !== 'ayah' && x.say).map(x => x.say).join('\n\n');
	const send = f => f && act.mutate({ path: `ideas/${id}/voice/upload`, body: formOf(f) }, { onSuccess: r => toast.success(r.message || 'الصوت دخل', { duration: 6000 }) });
	return (
		<div className="cs-card mt-3 space-y-4 p-4 sm:p-5">
			<p className="whitespace-pre-line rounded-xl bg-[var(--cs-tint)] p-4 text-[15px] leading-8">{text}</p>
			<div className="flex flex-wrap gap-2"><Btn kind="main" icon={Copy} disabled={!text} onClick={async () => { await copy(text, 'النص اتنسخ. الصقه في ElevenLabs'); window.open('https://elevenlabs.io/app/speech-synthesis/text-to-speech', '_blank', 'noopener'); }}>انسخ النص وافتح ElevenLabs</Btn><Btn icon={Copy} disabled={!text} onClick={() => copy(text)}>انسخ بس</Btn></div>
			<button type="button" className={cn('cs-drop', over && 'is-over')} disabled={act.isPending} onClick={() => input.current.click()} onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); send(e.dataTransfer.files[0]); }}>
				<Upload className="size-6 text-[var(--ui-accent)]" aria-hidden /><b>{act.isPending ? 'بيترفع ويتظبط' : 'حط ملف الصوت هنا'}</b><span className="text-[13px] text-[var(--cs-soft)]">ملف واحد للنص كله. هنقسّمه على المشاهد ونكمّل الفيديو لوحدنا.</span>
			</button>
			<input ref={input} type="file" accept="audio/*" className="sr-only" tabIndex={-1} aria-label="ملف الصوت" onChange={e => { send(e.target.files[0]); e.target.value = ''; }} />
			<p className="text-[13px] leading-6 text-[var(--cs-soft)]">باقة ElevenLabs المجانية للاستخدام غير التجاري بس.</p>
		</div>
	);
}

export default function Flow({ id, back, go }) {
	const client = useQueryClient();
	const settings = useCs('settings');
	const mode = settings.data?.settings.flow?.voice || 'ai';
	const idea = useCs(`ideas/${id}`, { refetchInterval: q => { const d = q.state.data; if (!d) return false; if (running(d).length) return 2000; const { stage, auto, failure } = d.idea; return stage === 'scheduled' ? 15_000 : auto && !failure && !['script_review', 'video_review', 'approved', 'published'].includes(stage) ? 3000 : false; } });
	const log = useCs(`ideas/${id}/log`);
	const act = useAct();
	const [edit, setEdit] = useState(null);
	const [ask, setAsk] = useState(null);
	// A finished step changes the text, the sound and the list, so everything on screen is read again.
	const mark = idea.data ? JSON.stringify([idea.data.idea.stage, idea.data.idea.version_id, Boolean(idea.data.idea.failure), running(idea.data).map(j => j.id)]) : '';
	const seen = useRef('');
	useEffect(() => { if (seen.current && mark && seen.current !== mark) client.invalidateQueries({ queryKey: ['cs'] }); if (mark) seen.current = mark; }, [mark, client]);

	return (
		<Load q={idea}>{d => {
			const i = d.idea;
			const { out, now, job } = states(d, mode);
			const run = () => act.mutate({ path: `ideas/${id}/run` });
			const retry = i.failure?.jobId ? () => act.mutate({ path: `ideas/${id}/retry` }) : run;
			const idle = !job && now && out[now] === 'next' && !i.archived_at;
			const setVoice = voice => act.mutate({ method: 'put', path: 'settings/flow', body: { voice } }, { onSuccess: () => voice === 'ai' && now === 'voice' && !job && run() });
			const Edit = edit && EDIT[edit][1];
			const change = (what, on) => on && <Btn small kind="quiet" onClick={() => setEdit(what)}>عدّل</Btn>;
			const body = {
				script: out.script === 'you' && !job && <ReviewText id={id} d={d} edit={setEdit} />,
				voice: <>{!d.audio && !job && <Segment label="الصوت هييجي منين" className="mt-3 max-w-sm" value={mode} onChange={setVoice} options={[['ai', 'تلقائي'], ['mine', 'هجيبه بنفسي']]} />}{out.voice === 'you' && !job && <MyVoice id={id} />}</>,
				video: null,
				publish: null,
			};
			if (d.audio?.status === 'ready' && ['video_review', 'approved', 'scheduled', 'published'].includes(i.stage) && !job) body[d.videoApproved ? 'publish' : 'video'] = <Finish id={id} d={d} edit={() => setEdit('video')} />;
			return (
				<>
					<header className="flex items-start gap-2 pb-3">
						<IconBtn label="رجوع" icon={ArrowRight} onClick={back} className="-ms-2 lg:hidden" />
						<div className="min-w-0 flex-1"><h2 dir="auto" className="break-words text-start text-xl font-extrabold leading-8 sm:text-2xl sm:leading-10">{i.title}</h2>{i.description && i.description !== i.title && <p dir="auto" className="mt-1 line-clamp-3 whitespace-pre-line text-start text-sm leading-7 text-[var(--cs-soft)]">{i.description}</p>}</div>
						{!i.archived_at && !job && <IconBtn label="شيلها من القايمة" icon={Archive} onClick={() => setAsk({ title: 'تشيل الفكرة من القايمة؟', text: 'كل اللي اتعمل فيها هيفضل محفوظ في الأرشيف.', yes: 'شيلها', kind: 'main', run: () => act.mutate({ path: `ideas/${id}/move`, body: { to: 'archived' }, ok: 'راحت الأرشيف' }, { onSuccess: back }) })} />}
					</header>
					{i.archived_at && <Note action={<Btn small onClick={() => act.mutate({ path: `ideas/${id}/move`, body: { to: 'idea' } })}>رجّعها</Btn>}>الفكرة دي في الأرشيف.</Note>}
					{idle && <div className="flex flex-wrap items-center gap-3 pb-3"><Btn kind="main" icon={Play} busy={act.isPending} onClick={run}>{i.auto ? 'كمّل' : 'ابدأ الشغل عليها'}</Btn></div>}
					<ol className="cs-line">{AGENTS.map(row => {
						const k = row[0], mine = job && out[k] === 'work';
						return (
							<Agent key={k} row={row} state={out[k]} job={mine ? job : null} rows={(log.data || []).filter(l => l.agent === k)}
								edit={mine ? job.kind !== 'publish' && <Btn small kind="quiet" onClick={() => act.mutate({ path: `jobs/${job.id}/cancel` })}>وقّفه</Btn> : k === 'research' ? change('sources', d.sources.length > 0 && !job && i.stage !== 'published') : k === 'script' ? change('script', d.scriptApproved && !job && i.stage !== 'published') : k === 'voice' ? change('voice', d.audio && !job && i.stage !== 'published') : null}
								failure={out[k] === 'fail' && <Note tone="danger" className="mt-2" action={<span className="flex gap-2"><Btn small icon={RotateCcw} busy={act.isPending} onClick={retry}>جرّب تاني</Btn>{['research', 'script'].includes(k) && <Btn small onClick={() => setEdit('sources')}>ضيف مصدر بنفسك</Btn>}</span>}>{i.failure.reason}</Note>}>
								{body[k]}
							</Agent>
						);
					})}</ol>
					{Edit && <Modal open wide onClose={() => setEdit(null)} title={EDIT[edit][0]}><div className="space-y-4"><Edit id={id} d={d} jobs={running(d)} go={go} flow next={() => setEdit(null)} />{edit !== 'script' && !job && idle && <Btn kind="main" className="w-full" onClick={() => { setEdit(null); run(); }}>تمام، كمّل الشغل</Btn>}</div></Modal>}
					<Confirm ask={ask} onClose={() => setAsk(null)} />
				</>
			);
		}}</Load>
	);
}

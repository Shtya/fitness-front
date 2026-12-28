'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Archive, ArrowRight, Check, ChevronDown, ChevronLeft, Copy, ExternalLink, Pencil, Play, RotateCcw, Square } from 'lucide-react';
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
import { AGENTS, headline, running, states, workers } from './agents';
import Publish, { Watch } from './Finish';
import { KeysModal } from './Keys';
import Map from './Map';
import { Drop } from './Start';

const EDIT = { sources: ['المصادر', SourcesStep], script: ['تعديل النص', ScriptStep], voice: ['الصوت', VoiceStep], video: ['تعديل الفيديو', VideoStep] };
const WAY = { sent: 'راح', got: 'رجع', failed: 'فشل' };

/** Everything this step was given and what it brought back, in order. */
function Log({ rows }) {
	return (
		<details className="mt-5 border-t border-[var(--cs-line)] pt-2">
			<summary className="flex min-h-10 list-none items-center gap-1 text-[13px] font-semibold text-[var(--ui-ink-2)]"><ChevronDown className="size-4" aria-hidden />اتبعت إيه ورجع إيه</summary>
			<ol className="mt-2 space-y-3 ps-5">{rows.map(r => (
				<li key={r.id} className="text-[13px] leading-6">
					<p className="flex flex-wrap items-center gap-x-2 text-[var(--cs-soft)]"><b className={r.way === 'failed' ? 'text-[var(--cs-bad)]' : 'text-[var(--cs-ink)]'}>{WAY[r.way]}</b>{r.service && <span>{r.way === 'sent' ? `لـ${r.service}` : r.service}</span>}<time dateTime={r.created_at}>{dateTime(r.created_at)}</time></p>
					<p dir="auto" className="whitespace-pre-line break-words">{r.body}</p>
				</li>
			))}</ol>
		</details>
	);
}

const SourceList = ({ list }) => (
	<ul className="space-y-1">{list.map(x => (
		<li key={x.id}><details className="text-sm"><summary className="min-h-10 py-2 font-semibold">{x.title}{x.gaps?.length > 0 && <Tag tone="warn" className="ms-2">ناقص: {x.gaps.join('، ')}</Tag>}</summary>
			<p dir="auto" className="max-h-56 overflow-y-auto whitespace-pre-line rounded-xl bg-[var(--cs-tint)] p-3 text-[13px] leading-7">{x.body}</p>
			{x.url && <a href={x.url} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1 text-[13px] font-bold text-[var(--ui-accent-strong)]">افتح المصدر<ExternalLink className="size-3.5" aria-hidden /></a>}
		</details></li>
	))}</ul>
);

/** First stop: what the text was built on, the text itself, and one decision. */
function Text({ id, d, edit, locked }) {
	const s = useCs(`ideas/${id}/script`);
	const act = useAct();
	const own = d.idea.own === 'text';
	const busy = p => act.isPending && act.variables?.path === `ideas/${id}/${p}`;
	return (
		<Load q={s} lines={2}>{v => {
			if (!v.content) return null;
			// Sources are reviewed by this same button, so "not reviewed yet" is not a problem to solve first.
			const issues = v.issues.filter(i => i.code !== 'source_pending' || d.sources.some(x => x.gaps?.length));
			const blocks = [...new Set(issues.filter(i => i.level === 'block').map(i => i.message))];
			const warns = [...new globalThis.Map(issues.filter(i => i.level === 'warn').map(i => [i.message, i])).values()];
			const ask = !d.scriptApproved && !locked;
			return (
				<div>
					{v.version.demo && <Note tone="gold" className="mb-4">نص تجريبي ثابت. وصّل Gemini من المفاتيح عشان يتكتب نص حقيقي.</Note>}
					<div className="space-y-3 text-[15.5px] leading-8">{v.content.scenes.map(x => {
						const src = d.sources.find(y => y.id === x.sourceId);
						if (x.role === 'ayah') return src && <Ayah key={x.id} source={src} />;
						return <p key={x.id} dir="auto" className={cn('break-words', x.role === 'hook' && 'text-lg font-extrabold')}>{x.say || x.show}</p>;
					})}</div>
					<p className="mt-3 text-[13px] text-[var(--cs-soft)]">{v.words} كلمة، حوالي {v.seconds} ثانية</p>
					<div className="mt-5 border-t border-[var(--cs-line)] pt-4">
						{d.sources.length > 0 && <><h4 className="mb-2 text-sm font-bold">{own ? 'المصادر' : 'المصادر اللي اتكتب منها'}</h4><SourceList list={d.sources} /></>}
						<details className="mt-1 text-sm"><summary className="min-h-10 py-2 font-semibold">وصف البوست لكل منصة</summary><div className="space-y-3">{Object.entries(v.captions || {}).map(([k, t]) => <div key={k}><b className="text-xs capitalize text-[var(--cs-soft)]">{k}</b><p dir="auto" className="whitespace-pre-line text-[13px] leading-7">{t}</p></div>)}</div></details>
					</div>
					{ask && blocks.length > 0 && <Note tone="danger" className="mt-4">لازم يتصلح الأول: {blocks.join(' ')}</Note>}
					{ask && warns.length > 0 && <Note tone="gold" className="mt-4"><b>خد بالك</b><ul className="list-disc ps-4">{warns.map(w => <li key={w.message}>{w.message}</li>)}</ul></Note>}
					{!locked && <div className="mt-5 flex flex-wrap items-center gap-2">
						{ask && <Btn kind="main" icon={Check} busy={busy('go')} disabled={blocks.length > 0 || act.isPending} onClick={() => act.mutate({ path: `ideas/${id}/go`, body: { versionId: v.version.id, sourceIds: d.sources.map(x => x.id), acknowledge: [...new Set(warns.map(w => w.code))] } })}>{warns.length ? 'موافق رغم الملاحظات، كمّل' : 'موافق على النص، كمّل'}</Btn>}
						<Btn icon={Pencil} onClick={() => edit('script')}>عدّل النص</Btn>
						<Btn kind="quiet" onClick={() => edit('sources')}>{d.sources.length ? 'المصادر' : 'ضيف مصدر'}</Btn>
						{ask && !own && <Btn kind="quiet" icon={RotateCcw} busy={busy('script/generate')} disabled={act.isPending} onClick={() => act.mutate({ path: `ideas/${id}/script/generate`, body: { action: 'rewrite' } }, { onSuccess: r => (r.enough ? toast.success('اتكتب من جديد') : toast.error(r.message, { duration: 9000 })) })}>اكتبه تاني</Btn>}
					</div>}
				</div>
			);
		}}</Load>
	);
}

/** The owner's own voice, or one made on another site: copy, record, drop the file back. */
function MyVoice({ id }) {
	const s = useCs(`ideas/${id}/script`);
	const [ai, setAi] = useState(false);
	const act = useAct();
	const text = (s.data?.content?.scenes || []).filter(x => x.role !== 'ayah' && x.say).map(x => x.say).join('\n\n');
	const send = f => act.mutate({ path: `ideas/${id}/voice/upload`, body: formOf(f, { ai: String(ai) }) }, { onSuccess: r => toast.success(r.message || 'الصوت دخل', { duration: 6000 }) });
	return (
		<ol className="mt-5 space-y-5">
			<li><b className="text-sm">1. انسخ النص</b><p dir="auto" className="mt-2 max-h-64 overflow-y-auto whitespace-pre-line rounded-xl bg-[var(--cs-tint)] p-4 text-[15px] leading-8">{text}</p><Btn small icon={Copy} className="mt-2" disabled={!text} onClick={() => copy(text)}>انسخه</Btn></li>
			<li><b className="text-sm">2. سجله بصوتك، أو اعمله في ElevenLabs</b><p className="mt-1 text-[13px] leading-6 text-[var(--cs-soft)]">باقة ElevenLabs المجانية للاستخدام غير التجاري بس.</p><Btn small icon={ExternalLink} className="mt-2" disabled={!text} onClick={async () => { await copy(text, 'النص اتنسخ. الصقه في ElevenLabs'); setAi(true); window.open('https://elevenlabs.io/app/speech-synthesis/text-to-speech', '_blank', 'noopener'); }}>افتح ElevenLabs</Btn></li>
			<li className="space-y-3"><b className="text-sm">3. حط ملف الصوت</b>
				<label className="flex cursor-pointer items-center gap-3 text-sm"><input type="checkbox" checked={ai} onChange={e => setAi(e.target.checked)} />الصوت ده معمول بالـAI</label>
				<Drop accept="audio/*" title="حط ملف الصوت هنا" hint="ملف واحد للنص كله. بنقسّمه على المشاهد ونركّب الفيديو لوحدنا." busy={act.isPending} onFile={send} />
			</li>
		</ol>
	);
}

/** Takes, works, gives: the same three words for every step. */
function Strip({ k, own, who }) {
	const [, , , what, gives] = AGENTS.find(a => a[0] === k);
	const takes = own === 'video' && k === 'video' ? 'الفيديو اللي رفعته' : own && k === 'script' ? 'كلامك زي ما كتبته' : { research: 'فكرتك', script: 'المعلومات والمصادر', voice: 'النص اللي وافقت عليه', video: 'الصوت والنص', publish: 'الفيديو والوصف' }[k];
	const does = own === 'video' && k === 'video' ? 'بتشوفه وتوافق عليه' : own && k === 'script' ? 'بيتقسم مشاهد من غير ما كلمة تتغير' : what;
	return (
		<dl className="cs-strip">
			<div><dt>بياخد</dt><dd>{takes}</dd></div><ChevronLeft aria-hidden />
			<div><dt>بيعمل إيه{who?.who && !own ? ` (${who.who})` : ''}</dt><dd>{does}</dd></div><ChevronLeft aria-hidden />
			<div><dt>بيطلّع</dt><dd>{gives}</dd></div>
		</dl>
	);
}

export default function Flow({ id, back, go }) {
	const client = useQueryClient();
	const settings = useCs('settings');
	const mode = settings.data?.settings.flow?.voice || 'ai';
	const idea = useCs(`ideas/${id}`, { refetchInterval: q => { const d = q.state.data; if (!d) return false; if (running(d).length) return 2000; const { stage, auto, failure } = d.idea; return stage === 'scheduled' ? 15_000 : auto && !failure && !['script_review', 'video_review', 'approved', 'published'].includes(stage) ? 3000 : false; } });
	const log = useCs(`ideas/${id}/log`);
	const act = useAct();
	const [pick, setPick] = useState(null);
	const [edit, setEdit] = useState(null);
	const [ask, setAsk] = useState(null);
	const [keys, setKeys] = useState(null);
	// A finished step changes the text, the sound and the list, so everything on screen is read again and the next step opens.
	const mark = idea.data ? JSON.stringify([idea.data.idea.stage, idea.data.idea.version_id, Boolean(idea.data.idea.failure), running(idea.data).map(j => j.id)]) : '';
	const seen = useRef('');
	useEffect(() => { if (seen.current && mark && seen.current !== mark) { client.invalidateQueries({ queryKey: ['cs'] }); setPick(null); } if (mark) seen.current = mark; }, [mark, client]);

	return (
		<Load q={idea}>{d => {
			const i = d.idea;
			const st = states(d, mode);
			const { out, now, job } = st;
			const run = () => act.mutate({ path: `ideas/${id}/run` });
			const retry = i.failure?.jobId ? () => act.mutate({ path: `ideas/${id}/retry` }) : run;
			const idle = !job && now && out[now] === 'next' && !i.archived_at;
			const setVoice = voice => act.mutate({ method: 'put', path: 'settings/flow', body: { voice } }, { onSuccess: () => voice !== 'mine' && now === 'voice' && !job && run() });
			const Edit = edit && EDIT[edit][1];
			const k = pick || now || 'publish';
			const state = out[k];
			const mine = job && state === 'work' ? job : null;
			const who = workers(settings.data?.services, mode, i.own);
			const over = i.stage === 'published';
			const [title, after] = headline(st, d, mode);
			const rows = (log.data || []).filter(l => l.agent === k);
			const film = d.audio?.status === 'ready' && (['video_review', 'approved', 'scheduled', 'published'].includes(i.stage) || d.videoApproved);
			const wait = <p className="text-sm leading-7 text-[var(--cs-soft)]">{state === 'skip' ? 'الخطوة دي مش محتاجها، عشان انت جبت المحتوى بنفسك.' : 'لسه ماجاش دورها.'}</p>;
			const body = {
				research: d.sources.length ? <><SourceList list={d.sources} />{!job && !over && <Btn small icon={Pencil} className="mt-3" onClick={() => setEdit('sources')}>عدّل المصادر</Btn>}</> : wait,
				script: i.version_id ? <Text id={id} d={d} edit={setEdit} locked={over || Boolean(job)} /> : wait,
				voice: <>
					{!d.audio && !job && <Segment label="الصوت هييجي منين" className="max-w-md" value={mode} onChange={setVoice} options={[['ai', 'صوت AI'], ['mine', 'هسجله بنفسي'], ['none', 'من غير صوت']]} />}
					{state === 'you' && !job ? <MyVoice id={id} /> : d.audio ? <div className="flex flex-wrap items-center gap-3"><p className="text-sm">{d.audio.mode === 'none' ? 'الفيديو من غير صوت، والكلام مكتوب عليه.' : `ملف الصوت جاهز، ${Math.round((d.audio.duration_ms || 0) / 1000)} ثانية.`}</p>{!job && !over && <Btn small icon={Pencil} onClick={() => setEdit('voice')}>اسمعه أو غيّره</Btn>}</div> : null}
				</>,
				video: film ? <Watch id={id} d={d} edit={() => setEdit('video')} /> : wait,
				publish: film && d.videoApproved && d.scriptApproved ? <Publish id={id} d={{ ...d, brand: settings.data?.settings.brand?.name }} /> : <p className="text-sm leading-7 text-[var(--cs-soft)]">بيفتح بعد ما توافق على الفيديو. هتشوف شكل البوست، وتختار ينزل دلوقتي أو في ميعاد أو ياخد دوره.</p>,
			};
			return (
				<>
					<header className="flex items-start gap-2">
						<IconBtn label="رجوع" icon={ArrowRight} onClick={back} className="-ms-2 lg:hidden" />
						<h2 dir="auto" className="min-w-0 flex-1 break-words text-start text-xl font-extrabold leading-9 sm:text-2xl">{i.title}</h2>
						{!i.archived_at && !job && <IconBtn label="شيلها من القايمة" icon={Archive} onClick={() => setAsk({ title: 'تشيلها من القايمة؟', text: 'كل اللي اتعمل فيها هيفضل محفوظ في الأرشيف.', yes: 'شيلها', kind: 'main', run: () => act.mutate({ path: `ideas/${id}/move`, body: { to: 'archived' }, ok: 'راحت الأرشيف' }, { onSuccess: back }) })} />}
					</header>
					<Map out={out} job={job} pick={k} onPick={setPick} who={settings.data ? who : null} connect={over ? null : setKeys} />
					<div className={cn('cs-now', `is-${job ? 'work' : now ? out[now] : 'done'}`)} role="status">
						<div className="min-w-0 flex-1 basis-60"><b className="block text-base">{title}</b>{after && <span className="block text-[13px] leading-6">{after}</span>}</div>
						{i.archived_at ? <Btn small onClick={() => act.mutate({ path: `ideas/${id}/move`, body: { to: 'idea' } })}>رجّعها</Btn> : idle ? <Btn kind="main" icon={Play} busy={act.isPending} onClick={run}>{i.auto ? 'كمّل' : 'ابدأ'}</Btn> : job && job.kind !== 'publish' ? <Btn small icon={Square} onClick={() => act.mutate({ path: `jobs/${job.id}/cancel` })}>وقّفه</Btn> : now && k !== now && <Btn small onClick={() => setPick(null)}>افتحها</Btn>}
					</div>
					<section className="cs-card p-4 sm:p-5" aria-label={AGENTS.find(a => a[0] === k)[1]}>
						<h3 className="text-lg font-extrabold">{AGENTS.find(a => a[0] === k)[1]}</h3>
						{state !== 'skip' && <Strip k={k} own={i.own} who={who[k]} />}
						<div className="mt-5">
							{mine && <div className="mb-4 max-w-md" role="status"><p className="mb-2 flex justify-between text-[13px]"><span>{mine.message || 'بيبدأ'}</span><b className="tabular-nums">{mine.progress}%</b></p><Bar value={mine.progress} /></div>}
							{state === 'fail' && <Note tone="danger" className="mb-4" action={<span className="flex flex-wrap gap-2"><Btn small icon={RotateCcw} busy={act.isPending} onClick={retry}>جرّب تاني</Btn>{['research', 'script'].includes(k) && <Btn small onClick={() => setEdit('sources')}>ضيف مصدر بنفسك</Btn>}</span>}>{i.failure.reason}</Note>}
							{mine && !['research', 'script'].includes(k) ? null : state === 'skip' ? wait : body[k]}
						</div>
						{rows.length > 0 && <Log rows={rows} />}
					</section>
					{Edit && <Modal open wide onClose={() => setEdit(null)} title={EDIT[edit][0]}><div className="space-y-4"><Edit id={id} d={d} jobs={running(d)} go={go} flow next={() => setEdit(null)} />{edit !== 'script' && !job && idle && <Btn kind="main" className="w-full" onClick={() => { setEdit(null); run(); }}>تمام، كمّل الشغل</Btn>}</div></Modal>}
					{keys && <KeysModal only={keys} onClose={() => setKeys(null)} />}
					<Confirm ask={ask} onClose={() => setAsk(null)} />
				</>
			);
		}}</Load>
	);
}

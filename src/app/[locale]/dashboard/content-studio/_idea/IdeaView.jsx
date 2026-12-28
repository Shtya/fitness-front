'use client';

import { useEffect, useState } from 'react';
import { Archive, ArchiveRestore, ArrowRight, Check, Pencil, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAct, useCs } from '../_lib/api';
import { dayName, STEP_OF } from '../_lib/constants';
import { Btn, Cat, Confirm, Field, IconBtn, Input, Load, Modal, Note, Panel, StageTag } from '../_components/ui';
import { IdeaFields } from '../_components/QuickAdd';
import SourcesStep from './SourcesStep';
import ScriptStep from './ScriptStep';
import VoiceStep from './VoiceStep';
import VideoStep from './VideoStep';
import PublishStep from './PublishStep';

const STEPS = [['source', 'المصدر'], ['script', 'النص'], ['voice', 'الصوت'], ['video', 'الفيديو'], ['publish', 'النشر']];
const VIEW = { source: SourcesStep, script: ScriptStep, voice: VoiceStep, video: VideoStep, publish: PublishStep };

function EditIdea({ idea, onClose }) {
	const [f, set] = useState({ id: idea.id, title: idea.title, category: idea.category, priority: idea.priority, seriesId: idea.series_id || '', tags: idea.tags.join('، '), occasion: idea.occasion || '', description: idea.description || '', notes: idea.notes || '', sourceHint: idea.source_hint || '', episodeNo: idea.episode_no || '', plannedOn: idea.planned_on || '' });
	const series = useCs('series');
	const act = useAct();
	const save = e => {
		e.preventDefault();
		act.mutate({ method: 'patch', path: `ideas/${idea.id}`, ok: 'اتحفظ', body: { title: f.title, category: f.category, priority: Number(f.priority), seriesId: f.seriesId || null, episodeNo: f.seriesId && f.episodeNo ? Number(f.episodeNo) : null, tags: f.tags.split(/[,،]/).map(t => t.trim()).filter(Boolean), occasion: f.occasion, description: f.description, notes: f.notes, sourceHint: f.sourceHint, plannedOn: f.plannedOn || null } }, { onSuccess: onClose });
	};
	return (
		<Modal open onClose={onClose} title="تفاصيل الفكرة">
			<form onSubmit={save} className="space-y-3">
				<Field label="العنوان">{id => <Input id={id} data-first="" required maxLength={200} value={f.title} onChange={e => set({ ...f, title: e.target.value })} />}</Field>
				<IdeaFields f={f} set={set} series={series.data} />
				<div className="grid grid-cols-2 gap-3">
					{f.seriesId && <Field label="رقم الحلقة">{id => <Input id={id} type="number" min={1} max={365} value={f.episodeNo} onChange={e => set({ ...f, episodeNo: e.target.value })} />}</Field>}
					<Field label="يوم مبدئي">{id => <Input id={id} type="date" value={f.plannedOn} onChange={e => set({ ...f, plannedOn: e.target.value })} />}</Field>
				</div>
				<Btn kind="main" type="submit" busy={act.isPending} className="w-full">احفظ</Btn>
			</form>
		</Modal>
	);
}

export default function IdeaView({ id, go, back }) {
	const idea = useCs(`ideas/${id}`, { refetchInterval: q => (q.state.data?.jobs?.some(j => ['queued', 'running'].includes(j.status)) ? 2000 : false) });
	const [step, setStep] = useState(null);
	const [edit, setEdit] = useState(false);
	const [ask, setAsk] = useState(null);
	const act = useAct();
	const stage = idea.data?.idea.stage;
	// Follows the work forward: finishing a step opens the next one.
	const next = STEP_OF[stage] || (idea.data ? guess(idea.data) : null);
	useEffect(() => { if (next) setStep(next); }, [next]);
	return (
		<Load q={idea}>
			{d => {
				const i = d.idea;
				const jobs = d.jobs.filter(j => ['queued', 'running'].includes(j.status));
				const now = STEPS.findIndex(s => s[0] === (next || 'source'));
				const at = step || 'source';
				const View = VIEW[at];
				return (
					<div className="space-y-4">
						<header className="flex items-start gap-1">
							<IconBtn label="رجوع" icon={ArrowRight} onClick={back} />
							<div className="min-w-0 flex-1">
								<h2 className="break-words text-lg font-extrabold leading-8">{i.title}</h2>
								<div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1"><StageTag stage={i.stage} /><Cat value={i.category} />{d.series && <span className="text-xs text-[var(--cs-soft)]">{d.series.title}{i.episode_no ? `، حلقة ${i.episode_no}` : ''}</span>}{i.planned_on && <span className="text-xs text-[var(--cs-soft)]">مبدئيًا {dayName(i.planned_on)}</span>}</div>
							</div>
							<IconBtn label="عدّل التفاصيل" icon={Pencil} onClick={() => setEdit(true)} />
							{i.stage === 'archived' ? <IconBtn label="رجّعها من الأرشيف" icon={ArchiveRestore} onClick={() => act.mutate({ path: `ideas/${id}/move`, body: { to: 'idea' }, ok: 'رجعت' })} />
								: <IconBtn label="أرشف" icon={Archive} onClick={() => setAsk({ title: 'تأرشف الفكرة؟', text: 'مواعيدها اللي لسه مانزلتش هتتلغي، وتقدر ترجّعها في أي وقت.', yes: 'أرشف', kind: 'main', run: () => act.mutate({ path: `ideas/${id}/move`, body: { to: 'archived' }, ok: 'اتأرشفت' }) })} />}
						</header>
						{i.failure && <Note tone="danger" action={<Btn small icon={RotateCcw} busy={act.isPending} onClick={() => act.mutate({ path: `ideas/${id}/retry`, ok: 'بنجرب تاني' })}>جرّب تاني</Btn>}><b>{i.failure.step}:</b> {i.failure.reason}</Note>}
						<nav aria-label="خطوات الفكرة" className="grid grid-cols-5 gap-1.5">
							{STEPS.map(([k, title], n) => {
								const done = i.stage === 'published' || n < now;
								return <button key={k} type="button" aria-current={at === k ? 'step' : undefined} onClick={() => setStep(k)} className={cn('flex min-h-14 flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-xl border px-1 text-[13px] font-bold sm:min-h-11 sm:flex-row sm:gap-1.5', at === k ? 'border-[var(--cs-olive)] bg-[var(--cs-card)] text-[var(--cs-ink)]' : 'border-transparent bg-[var(--cs-tint)] text-[var(--cs-soft)]')}>{done ? <Check className="size-4 text-[var(--cs-olive)]" aria-label="خلصت" /> : <span aria-hidden>{n + 1}</span>}{title}</button>;
							})}
						</nav>
						{(i.description || i.notes) && at === 'source' && <Panel>{i.description && <p className="whitespace-pre-line text-sm leading-7">{i.description}</p>}{i.notes && <p className="mt-1 whitespace-pre-line text-[13px] leading-6 text-[var(--cs-soft)]">{i.notes}</p>}</Panel>}
						<View id={id} d={d} jobs={jobs} go={go} next={setStep} />
						{edit && <EditIdea idea={i} onClose={() => setEdit(false)} />}
						<Confirm ask={ask} onClose={() => setAsk(null)} />
					</div>
				);
			}}
		</Load>
	);
}
/** A failed or archived idea opens on the last step it reached. */
function guess(d) {
	if (!d.sources.length || d.sources.some(s => s.status !== 'reviewed')) return 'source';
	if (!d.scriptApproved) return 'script';
	if (d.audio?.status !== 'ready') return 'voice';
	return d.videoApproved ? 'publish' : 'video';
}

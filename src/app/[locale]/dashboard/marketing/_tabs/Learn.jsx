'use client';

import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Circle, Search } from 'lucide-react';
import { GLOSSARY } from '../_data/glossary';
import { lessons } from '../_data/lessons';
import { tabName } from '../_data/tabs';
import { minutes, money, useAct, useMkt } from '../_lib/api';
import { L, pick } from '../_lib/i18n';
import { Area, Btn, Field, fwd, Input, Load, Note, Panel } from '../_components/ui';

function Lesson({ l, o, go, saved, onClose, onNext }) {
	const act = useAct();
	const [answer, setAnswer] = useState(saved?.answer || '');
	return (
		<Panel>
			<Btn small kind="quiet" onClick={onClose}><ArrowLeft className={`size-4 ${fwd}`} aria-hidden />{L('كل الدروس', 'All lessons')}</Btn>
			<article className="mt-3 max-w-2xl space-y-5 leading-8">
				<header><p className="text-sm text-muted-foreground">{minutes(l.minutes)}</p><h2 className="text-2xl font-semibold">{l.title}</h2></header>
				{l.idea.map(t => <p key={t}>{t}</p>)}
				<section className="rounded-xl bg-muted/60 p-4"><h3 className="font-semibold">{L('على مشروعك', 'On your project')}{o.project.isDemo && L(' (التجريبي)', ' (practice)')}</h3><p>{l.example(o.project, money, o.settings.currency)}</p></section>
				<Note tone="warn"><strong>{L('غلطة مشهورة:', 'Common mistake:')}</strong> {l.mistake}</Note>
				<section className="space-y-3">
					<Field label={`${L('تمرين:', 'Exercise:')} ${l.exercise}`}>{id => <Area id={id} value={answer} maxLength={2000} onChange={e => setAnswer(e.target.value)} />}</Field>
					<div className="flex flex-wrap gap-2">
						<Btn kind="main" busy={act.isPending} disabled={!answer.trim()} onClick={() => act.mutate({ method: 'put', path: `lessons/${l.id}`, body: { answer }, success: L('اتحفظ، والدرس خلص', 'Saved, lesson finished') })}>{saved?.done_at ? L('احفظ التعديل', 'Save changes') : L('خلصت الدرس', 'Finish the lesson')}</Btn>
						<Btn onClick={() => go(l.go)}>{L('طبّقه في', 'Apply it in')} {tabName(l.go)}</Btn>
						{saved?.done_at && onNext && <Btn onClick={onNext}>{L('الدرس اللي بعده', 'Next lesson')}</Btn>}
					</div>
				</section>
			</article>
		</Panel>
	);
}

export default function Learn({ o, go, lesson }) {
	const q = useMkt('lessons');
	const LESSONS = lessons();
	const [open, setOpen] = useState(lesson);
	const [term, setTerm] = useState('');
	return (
		<Load q={q}>
			{rows => {
				const saved = id => rows.find(r => r.lesson_id === id);
				const at = LESSONS.findIndex(l => l.id === open);
				if (at >= 0) return <Lesson key={open} l={LESSONS[at]} o={o} go={go} saved={saved(open)} onClose={() => setOpen(null)} onNext={LESSONS[at + 1] && (() => setOpen(LESSONS[at + 1].id))} />;
				const needle = term.trim().toLowerCase();
				// Searching matches both languages, so "CTR" or "نسبة الضغط" find the same word.
				const words = Object.entries(GLOSSARY).filter(([k, v]) => `${k} ${v.ar.join(' ')} ${v.en.join(' ')}`.toLowerCase().includes(needle)).map(([k, v]) => [k, ...pick(v)]);
				const doneCount = LESSONS.filter(l => saved(l.id)?.done_at).length;
				return (
					<>
						<Panel title={L('الدروس', 'Lessons')} hint={L(`خلصت ${doneCount} من ${LESSONS.length}.`, `You finished ${doneCount} of ${LESSONS.length}.`)}>
							<div className="mb-4 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden><div className="h-full rounded-full bg-emerald-500" style={{ width: `${(doneCount / LESSONS.length) * 100}%` }} /></div>
							<ol className="grid gap-2 md:grid-cols-2">
								{LESSONS.map((l, i) => {
									const done = saved(l.id)?.done_at;
									const now = l.step === o.next?.step;
									return <li key={l.id}><button type="button" onClick={() => setOpen(l.id)} className={`flex min-h-16 w-full items-center gap-3 rounded-xl border px-3 text-start hover:bg-muted ${now ? 'border-[var(--color-primary-600)]' : 'border-border/70'}`}>{done ? <CheckCircle2 className="size-5 shrink-0 text-emerald-600" aria-label={L('خلص', 'Done')} /> : <Circle className="size-5 shrink-0 text-muted-foreground" aria-hidden />}<span className="min-w-0 flex-1"><span className="block font-medium">{i + 1}. {l.title}</span><span className="text-xs text-muted-foreground">{minutes(l.minutes)}{now ? L('، مناسب لخطوتك دلوقتي', ', fits your current step') : ''}</span></span></button></li>;
								})}
							</ol>
						</Panel>
						<Panel title={L('القاموس', 'Glossary')} hint={L('كل كلمة تسويق بتقابلك في الصفحة، بشرح في سطرين.', 'Every marketing word on the page, explained in two lines.')}>
							<div className="relative mb-4 max-w-sm">
								<Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
								<Input aria-label={L('دور على كلمة', 'Search for a word')} placeholder={L('دور على كلمة، زي CTR', 'Search for a word, like CTR')} value={term} onChange={e => setTerm(e.target.value)} className="ps-9" />
							</div>
							<dl className="grid gap-3 text-sm leading-6 md:grid-cols-2">{words.map(([k, t, d]) => <div key={k} className="rounded-xl bg-muted/50 p-3"><dt className="font-semibold">{t}</dt><dd className="text-muted-foreground">{d}</dd></div>)}</dl>
							{!words.length && <p className="text-sm text-muted-foreground">{L('الكلمة دي مش في القاموس.', 'That word is not in the glossary.')}</p>}
						</Panel>
					</>
				);
			}}
		</Load>
	);
}

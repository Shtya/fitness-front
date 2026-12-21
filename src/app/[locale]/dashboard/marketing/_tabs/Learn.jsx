'use client';

import { useState } from 'react';
import { ArrowRight, CheckCircle2, Circle } from 'lucide-react';
import { GLOSSARY } from '../_data/glossary';
import { LESSONS } from '../_data/lessons';
import { minutes, money, useAct, useMkt } from '../_lib/api';
import { TABS } from '../_components/Shell';
import { Area, Btn, Field, Input, Load, Note, Panel } from '../_components/ui';

function Lesson({ l, o, go, saved, onClose, onNext }) {
	const act = useAct();
	const [answer, setAnswer] = useState(saved?.answer || '');
	return (
		<Panel>
			<Btn small kind="quiet" icon={ArrowRight} onClick={onClose}>كل الدروس</Btn>
			<article className="mt-3 max-w-2xl space-y-5 leading-8">
				<header><p className="text-sm text-muted-foreground">{minutes(l.minutes)}</p><h2 className="text-2xl font-semibold">{l.title}</h2></header>
				{l.idea.map(t => <p key={t}>{t}</p>)}
				<section><h3 className="font-semibold">على مشروعك{o.project.isDemo && ' (التجريبي)'}</h3><p>{l.example(o.project, money, o.settings.currency)}</p></section>
				<Note tone="warn"><strong>غلطة مشهورة:</strong> {l.mistake}</Note>
				<section className="space-y-3">
					<Field label={`تمرين: ${l.exercise}`}>{id => <Area id={id} value={answer} maxLength={2000} onChange={e => setAnswer(e.target.value)} />}</Field>
					<div className="flex flex-wrap gap-2">
						<Btn kind="main" busy={act.isPending} disabled={!answer.trim()} onClick={() => act.mutate({ method: 'put', path: `lessons/${l.id}`, body: { answer }, success: 'اتحفظ، والدرس خلص' })}>{saved?.done_at ? 'احفظ التعديل' : 'خلصت الدرس'}</Btn>
						<Btn onClick={() => go(l.go)}>طبّقه في {TABS.find(t => t[0] === l.go)[1]}</Btn>
						{saved?.done_at && onNext && <Btn onClick={onNext}>الدرس اللي بعده</Btn>}
					</div>
				</section>
			</article>
		</Panel>
	);
}

export default function Learn({ o, go, lesson }) {
	const q = useMkt('lessons');
	const [open, setOpen] = useState(lesson);
	const [term, setTerm] = useState('');
	return (
		<Load q={q}>
			{rows => {
				const saved = id => rows.find(r => r.lesson_id === id);
				const at = LESSONS.findIndex(l => l.id === open);
				if (at >= 0) return <Lesson key={open} l={LESSONS[at]} o={o} go={go} saved={saved(open)} onClose={() => setOpen(null)} onNext={LESSONS[at + 1] && (() => setOpen(LESSONS[at + 1].id))} />;
				const words = Object.entries(GLOSSARY).filter(([k, [t, d]]) => `${k} ${t} ${d}`.toLowerCase().includes(term.trim().toLowerCase()));
				return (
					<>
						<Panel title="الدروس" hint={`خلصت ${LESSONS.filter(l => saved(l.id)?.done_at).length} من ${LESSONS.length}.`}>
							<ol className="grid gap-x-6 md:grid-cols-2">
								{LESSONS.map((l, i) => {
									const done = saved(l.id)?.done_at;
									const now = l.step === o.next?.step;
									return <li key={l.id} className="border-b"><button type="button" onClick={() => setOpen(l.id)} className="flex min-h-16 w-full items-center gap-3 rounded-lg px-1 text-start hover:bg-muted">{done ? <CheckCircle2 className="size-5 shrink-0 text-emerald-600" aria-label="خلص" /> : <Circle className="size-5 shrink-0 text-muted-foreground" aria-hidden />}<span className="min-w-0 flex-1"><span className="block font-medium">{i + 1}. {l.title}</span><span className="text-xs text-muted-foreground">{minutes(l.minutes)}{now ? '، مناسب لخطوتك دلوقتي' : ''}</span></span></button></li>;
								})}
							</ol>
						</Panel>
						<Panel title="القاموس">
							<Input aria-label="دور على كلمة" placeholder="دور على كلمة، زي CTR" value={term} onChange={e => setTerm(e.target.value)} className="mb-4 max-w-sm" />
							<dl className="grid gap-x-8 gap-y-4 text-sm leading-6 md:grid-cols-2">{words.map(([k, [t, d]]) => <div key={k}><dt className="font-semibold">{t}</dt><dd className="text-muted-foreground">{d}</dd></div>)}</dl>
							{!words.length && <p className="text-sm text-muted-foreground">الكلمة دي مش في القاموس. اسأل عنها في "علّمني".</p>}
						</Panel>
					</>
				);
			}}
		</Load>
	);
}

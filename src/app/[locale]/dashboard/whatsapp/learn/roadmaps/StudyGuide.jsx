'use client';

import { useState } from 'react';
import { ChevronDown, FlaskConical, MessageCircle, PlayCircle, Plus, Star, Timer, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import { mixedText } from './study-guide';
import './study-guide.css';

const IMPORTANCE_ICON = { must: Star, good: Zap, later: Timer };
const HOW_ICON = { chat: MessageCircle, video: PlayCircle, lab: FlaskConical };

/** Arabic text with commands and numbers in it, each kept in its own order. */
export function Mixed({ text }) {
	return mixedText(text).map((part, i) => (part.ltr ? <bdi key={i} dir="ltr">{part.text}</bdi> : part.text));
}

/** Important / quick read / later. */
export function ImportanceMark({ value, sc }) {
	const Icon = IMPORTANCE_ICON[value];
	return (
		<span className={`sg-mark is-${value}`} title={sc.importanceHint[value]}>
			<Icon size={12} aria-hidden fill={value === 'must' ? 'currentColor' : 'none'} />
			{sc.importance[value]}
		</span>
	);
}

/** Chat / video / hands-on. */
export function HowMark({ value, sc }) {
	const Icon = HOW_ICON[value];
	return (
		<span className={`sg-mark is-how is-${value}`} title={sc.howHint[value]}>
			<Icon size={12} aria-hidden />
			{sc.how[value]}
		</span>
	);
}

/** What to do with a whole course, and why. */
export function CourseVerdict({ entry, sc }) {
	if (!entry) return null;
	return (
		<p className={`sg-verdict is-${entry.verdict}`}>
			<b>{sc.verdict[entry.verdict]}</b>
			<span dir="auto">
				<Mixed text={entry.advice} />
			</span>
		</p>
	);
}

/** The guide at a glance: how much is essential, what is left of it, and what the marks mean. */
export function GuideSummary({ totals, sc }) {
	const all = totals.must + totals.good + totals.later;
	const hours = Math.max(1, Math.round(totals.mustMinutes / 60));
	return (
		<section className="sg-summary" aria-label={sc.title}>
			<div className="sg-summary__text">
				<h3>{sc.title}</h3>
				<p className="sg-summary__lead">{sc.summary(totals.must, all)}</p>
				<p className="sg-summary__sub">
					{sc.mustDone(totals.mustDone, totals.must)}. {totals.mustDone === totals.must ? sc.allMustDone : sc.left(hours)}.
				</p>
			</div>
			<ul className="sg-legend">
				{['must', 'good', 'later'].map(key => (
					<li key={key}>
						<ImportanceMark value={key} sc={sc} />
						<span>{sc.importanceHint[key]}</span>
						<b>{totals[key]}</b>
					</li>
				))}
			</ul>
			<ul className="sg-legend">
				{['chat', 'video', 'lab'].map(key => (
					<li key={key}>
						<HowMark value={key} sc={sc} />
						<span>{sc.howHint[key]}</span>
						<b>{totals[key]}</b>
					</li>
				))}
			</ul>
			<p className="sg-summary__basis">{sc.basis}</p>
		</section>
	);
}

/** Topics the roadmap lacks, listed on demand and added in one press. */
export function MissingTopics({ missing, sc, failed, onAdd }) {
	const [open, setOpen] = useState(false);
	const [busy, setBusy] = useState(false);
	if (!missing) return null;
	return (
		<section className="sg-missing">
			<div className="sg-missing__row">
				<div className="sg-missing__text">
					<h3>{sc.missingTitle(missing.count)}</h3>
					<p>{sc.missingText}</p>
				</div>
				<button type="button" className="lrn-btn is-ghost" aria-expanded={open} onClick={() => setOpen(v => !v)}>
					{open ? sc.missingHide : sc.missingShow}
					<ChevronDown size={15} className={open ? 'sg-flip' : ''} aria-hidden />
				</button>
				<button
					type="button"
					className="lrn-btn is-primary"
					disabled={busy}
					onClick={async () => {
						setBusy(true);
						try {
							await onAdd(missing.json);
							toast.success(sc.missingAdded);
						} catch {
							toast.error(failed);
							setBusy(false);
						}
					}}
				>
					<Plus size={15} aria-hidden />
					{sc.missingAdd}
				</button>
			</div>
			{open ? (
				<ul className="sg-missing__list">
					{missing.list.map(course => (
						<li key={course.id}>
							<span className="sg-missing__course">
								<bdi>{course.title}</bdi>
								{course.isNew ? <span className="rm-tag is-added">{sc.newCourse}</span> : null}
							</span>
							<span className="sg-missing__topics">
								{course.topics.map(topic => (
									<bdi key={topic}>{topic}</bdi>
								))}
							</span>
						</li>
					))}
				</ul>
			) : null}
		</section>
	);
}

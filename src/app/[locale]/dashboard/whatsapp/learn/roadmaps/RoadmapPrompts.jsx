'use client';

import { useId, useMemo, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, Search, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { HowMark, ImportanceMark, Mixed } from './StudyGuide';
import { topicGuide } from './study-guide';
import { STUDY_PROMPTS } from './study-prompts';
import './study-guide.css';

const CHAT_URL = 'https://chatgpt.com/';

/** Type to search the roadmap's topics, or keep any words of your own. */
function TopicPicker({ options, value, sc, onChange }) {
	const [open, setOpen] = useState(false);
	const [active, setActive] = useState(0);
	const listId = useId();
	const inputRef = useRef(null);
	const query = value.topic.trim().toLowerCase();
	const found = useMemo(() => {
		// after choosing a topic the whole list is shown again, not only that topic
		if (!query || value.courseId) return options;
		return options.filter(o => `${o.topic} ${o.course.title} ${o.course.title_ar || ''}`.toLowerCase().includes(query));
	}, [options, query, value.courseId]);

	const pick = option => {
		onChange({ topic: option.topic, courseId: option.course.id });
		setOpen(false);
	};
	const move = next => {
		setActive(next);
		document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' });
	};

	return (
		<div
			className="sg-picker"
			onBlur={event => {
				if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
			}}
		>
			<label htmlFor={`${listId}-input`}>{sc.topic}</label>
			<div className="sg-picker__box">
				<Search size={16} aria-hidden />
				<input
					id={`${listId}-input`}
					ref={inputRef}
					type="text"
					dir="auto"
					role="combobox"
					aria-expanded={open}
					aria-controls={listId}
					aria-autocomplete="list"
					aria-activedescendant={open && found[active] ? `${listId}-${active}` : undefined}
					autoComplete="off"
					maxLength={160}
					placeholder={sc.topicPlaceholder}
					value={value.topic}
					onFocus={() => setOpen(true)}
					onClick={() => setOpen(true)}
					onChange={event => {
						onChange({ topic: event.target.value, courseId: null });
						setActive(0);
						setOpen(true);
					}}
					onKeyDown={event => {
						if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
							event.preventDefault();
							if (!open) setOpen(true);
							else if (found.length) move((active + (event.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length);
						} else if (event.key === 'Enter' && open) {
							event.preventDefault();
							if (found[active]) pick(found[active]);
							else setOpen(false);
						} else if (event.key === 'Escape') setOpen(false);
					}}
				/>
				{value.topic ? (
					<button
						type="button"
						aria-label={sc.clear}
						title={sc.clear}
						onClick={() => {
							onChange({ topic: '', courseId: null });
							setActive(0);
							inputRef.current?.focus();
						}}
					>
						<X size={16} aria-hidden />
					</button>
				) : null}
			</div>
			{open ? (
				<ul id={listId} role="listbox" className="sg-picker__list" tabIndex={-1}>
					{found.map((option, i) => (
						<li
							key={`${option.course.id}::${option.topic}`}
							id={`${listId}-${i}`}
							role="option"
							aria-selected={i === active}
							className={i === active ? 'is-active' : ''}
							onMouseDown={event => event.preventDefault()}
							onClick={() => pick(option)}
						>
							<span className="sg-picker__name">
								<bdi>{option.topic}</bdi>
								<small>
									<bdi>{option.course.title_ar || option.course.title}</bdi>
								</small>
							</span>
							{option.guide ? <ImportanceMark value={option.guide.importance} sc={sc} /> : null}
						</li>
					))}
					{!found.length ? <li className="sg-picker__none">{sc.noMatch}</li> : null}
				</ul>
			) : null}
		</div>
	);
}

function PromptCard({ prompt, text, ready, sc, suggested }) {
	const [open, setOpen] = useState(false);
	const [copied, setCopied] = useState(false);
	const timer = useRef(null);
	const [title, note] = sc.prompt[prompt.id];

	const copy = async () => {
		try {
			await navigator.clipboard.writeText(text);
			setCopied(true);
			clearTimeout(timer.current);
			timer.current = setTimeout(() => setCopied(false), 2000);
			return true;
		} catch {
			setOpen(true);
			toast.error(sc.copyFailed);
			return false;
		}
	};

	return (
		<article className={`sg-prompt${prompt.once ? ' is-once' : ''}${suggested ? ' is-suggested' : ''}`}>
			<div className="sg-prompt__text">
				<h4>
					{title}
					{prompt.once ? <span className="rm-tag">{sc.once}</span> : null}
				</h4>
				<p>{note}</p>
			</div>
			<div className="sg-prompt__actions">
				<button type="button" className={`lrn-btn${prompt.once || suggested ? ' is-primary' : ''}`} disabled={!ready} title={ready ? undefined : sc.needTopic} onClick={() => void copy()}>
					{copied ? <Check size={15} aria-hidden /> : <Copy size={15} aria-hidden />}
					<span aria-live="polite">{copied ? sc.copied : sc.copy}</span>
				</button>
				<button type="button" className="lrn-btn is-ghost" disabled={!ready} aria-expanded={open && ready} onClick={() => setOpen(v => !v)}>
					{open && ready ? sc.hide : sc.show}
				</button>
			</div>
			{open && ready ? (
				<pre className="sg-prompt__body" dir="ltr" tabIndex={0}>
					{text}
				</pre>
			) : null}
		</article>
	);
}

/** Roadmap → Prompts: choose a topic, copy a ready prompt, and study it with an AI chat. */
export default function RoadmapPrompts({ data, guide, sc, value, onChange }) {
	const [lang, setLang] = useState(data.language === 'en' ? 'en' : 'ar');
	const options = useMemo(
		() => (data.levels || []).flatMap(level => (level.courses || []).flatMap(course => course.topics.map(topic => ({ topic, course, guide: topicGuide(guide, course.id, topic) })))),
		[data, guide],
	);
	const chosen = value.courseId ? options.find(o => o.course.id === value.courseId && o.topic === value.topic) : null;
	const topic = value.topic.trim();
	const input = { topic, course: chosen?.course.title, hint: chosen?.guide?.hint, lang };
	const how = chosen?.guide?.how;
	const suggested = { chat: 'document', video: 'video', lab: 'lab' }[how];

	return (
		<div className="sg-prompts" id="sg-prompts">
			<header className="sg-prompts__head">
				<div>
					<h3>{sc.promptsTitle}</h3>
					<p>{sc.promptsText}</p>
				</div>
				<a className="lrn-btn" href={CHAT_URL} target="_blank" rel="noopener noreferrer">
					{sc.openChat}
					<ExternalLink size={14} aria-hidden />
				</a>
			</header>

			<div className="sg-prompts__form">
				<TopicPicker options={options} value={value} sc={sc} onChange={onChange} />
				<div className="sg-lang" role="group" aria-label={sc.answerIn}>
					<span>{sc.answerIn}</span>
					<div className="lrn-seg">
						{[
							['ar', sc.answerAr],
							['en', sc.answerEn],
						].map(([key, label]) => (
							<button key={key} type="button" aria-pressed={lang === key} className={lang === key ? 'is-on' : ''} onClick={() => setLang(key)}>
								{label}
							</button>
						))}
					</div>
				</div>
			</div>

			{chosen?.guide ? (
				<div className="sg-chosen">
					<span className="sg-marks">
						<ImportanceMark value={chosen.guide.importance} sc={sc} />
						<HowMark value={how} sc={sc} />
						<span className="sg-time">{sc.minutes(chosen.guide.minutes)}</span>
					</span>
					<p dir="auto">
						<Mixed text={chosen.guide.hint} />
					</p>
					{how !== 'chat' ? <p className="sg-chosen__warn">{how === 'video' ? sc.videoWarning : sc.labWarning}</p> : null}
				</div>
			) : null}

			<div className="sg-promptlist">
				{STUDY_PROMPTS.map(prompt => (
					<PromptCard key={prompt.id} prompt={prompt} ready={prompt.once || Boolean(topic)} text={prompt.once || topic ? prompt.build(input) : ''} sc={sc} suggested={suggested === prompt.id} />
				))}
			</div>
			<p className="sg-note">{sc.checkNote}</p>
		</div>
	);
}

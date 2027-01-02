/*
 * The study guide of a roadmap: which topics are essential, how to study each one, and what the
 * roadmap still lacks. Pure helpers; the guide itself is in presets/cybersecurity-study-guide.js.
 */
import { topicKey } from './roadmap-model.js';

/** The guide, when it was written for this roadmap (most of its topics are in the guide), else null. */
export function guideFor(data, guide) {
	let known = 0;
	let total = 0;
	for (const level of data?.levels || []) {
		for (const course of level.courses || []) {
			for (const topic of course.topics || []) {
				total += 1;
				if (guide[course.id]?.topics?.[topic]) known += 1;
			}
		}
	}
	return total && known / total >= 0.5 ? guide : null;
}

/** { importance, how, minutes, hint } of one topic, or null. */
export function topicGuide(guide, courseId, topic) {
	const entry = guide?.[courseId]?.topics?.[topic];
	if (!entry) return null;
	const [importance, how, minutes, hint] = entry;
	return { importance, how, minutes, hint };
}

export const isMust = (guide, courseId, topic) => topicGuide(guide, courseId, topic)?.importance === 'must';

/** Counts for the summary: topics per importance, and the essential ones per way of studying. */
export function guideTotals(data, guide, progress) {
	const totals = { must: 0, good: 0, later: 0, mustDone: 0, mustMinutes: 0, chat: 0, video: 0, lab: 0 };
	for (const level of data?.levels || []) {
		for (const course of level.courses || []) {
			for (const topic of course.topics || []) {
				const g = topicGuide(guide, course.id, topic);
				if (!g) continue;
				totals[g.importance] += 1;
				if (g.importance !== 'must') continue;
				totals[g.how] += 1;
				if (progress?.[topicKey(course.id, topic)]) totals.mustDone += 1;
				else totals.mustMinutes += g.minutes;
			}
		}
	}
	return totals;
}

/**
 * What the bundled topics index has and this roadmap does not, as an index to import: only the
 * missing topics, so nothing the user already has is rewritten. null when nothing is missing.
 */
export function missingFromIndex(data, index) {
	const have = new Map();
	for (const level of data?.levels || []) for (const course of level.courses || []) have.set(course.id, new Set((course.topics || []).map(t => t.toLowerCase())));
	const list = [];
	const levels = [];
	for (const level of index?.levels || []) {
		const courses = [];
		for (const course of level.courses || []) {
			const known = have.get(course.course_id);
			const topics = (course.topics_detailed || []).filter(t => !known?.has(t.topic.toLowerCase()));
			if (!topics.length) continue;
			courses.push({ ...course, topics_detailed: topics });
			list.push({ id: course.course_id, title: course.title_ar || course.title, isNew: !known, topics: topics.map(t => t.topic) });
		}
		if (courses.length) levels.push({ level_id: level.level_id, courses });
	}
	if (!list.length) return null;
	return { list, count: list.reduce((n, c) => n + c.topics.length, 0), json: JSON.stringify({ roadmap_topics_index: { levels } }) };
}

/**
 * Cuts mixed Arabic / English text into pieces, so that commands and numbers such as /24, -p- or
 * ../ keep their own order inside an Arabic line. Pieces with ltr: true are shown isolated.
 */
export function mixedText(text) {
	const parts = [];
	let plain = '';
	const push = ltr => {
		if (plain) parts.push({ text: plain, ltr: false });
		plain = '';
		if (ltr) parts.push({ text: ltr, ltr: true });
	};
	for (const piece of String(text || '').split(/([!-~](?:[ -~]*[!-~])?)/)) {
		if (!/[!-~]/.test(piece)) {
			plain += piece;
			continue;
		}
		let start = 0;
		let end = piece.length;
		const count = ch => piece.slice(start, end).split(ch).length - 1;
		for (let changed = true; changed && start < end; ) {
			changed = true;
			if (/[,:]/.test(piece[end - 1]) || (piece[end - 1] === '.' && end - start > 1)) end -= 1;
			else if (piece[end - 1] === ')' && count(')') > count('(')) end -= 1;
			else if (piece[start] === '(' && count('(') > count(')')) start += 1;
			else changed = false;
			while (changed && piece[end - 1] === ' ') end -= 1;
		}
		plain += piece.slice(0, start);
		if (end > start) push(piece.slice(start, end));
		plain += piece.slice(Math.max(end, start));
	}
	push();
	return parts;
}

/** A YouTube search for one topic, in the roadmap's language. */
export function videoSearchUrl(topic, course, arabic) {
	const words = [topic, course?.title || '', arabic ? 'شرح بالعربي' : 'explained'].filter(Boolean).join(' ');
	return `https://www.youtube.com/results?search_query=${encodeURIComponent(words)}`;
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CYBER_GUIDE } from './presets/cybersecurity-study-guide.js';
import { guideFor, guideTotals, missingFromIndex, mixedText, videoSearchUrl } from './study-guide.js';
import { STUDY_COPY } from './study-copy.js';
import { STUDY_PROMPTS } from './study-prompts.js';

const read = name => JSON.parse(readFileSync(new URL(`./presets/${name}`, import.meta.url), 'utf8'));
const { roadmap } = read('cybersecurity-ethical-hacking.json');
const index = read('cybersecurity-topics-index.json').roadmap_topics_index;

test('every topic of the bundled index has a complete mark, and no mark is left over', () => {
	for (const level of index.levels) {
		for (const course of level.courses) {
			const entry = CYBER_GUIDE[course.course_id];
			assert.ok(['full', 'parts', 'later'].includes(entry?.verdict), course.course_id);
			assert.ok(entry.advice);
			assert.deepEqual(Object.keys(entry.topics).sort(), course.topics_detailed.map(t => t.topic).sort());
			for (const [name, [importance, how, minutes, hint]] of Object.entries(entry.topics)) {
				assert.ok(['must', 'good', 'later'].includes(importance), name);
				assert.ok(['chat', 'video', 'lab'].includes(how), name);
				assert.ok(minutes > 0 && hint, name);
			}
		}
	}
});

test('the guide is used for its own roadmap only', () => {
	assert.equal(guideFor(roadmap, CYBER_GUIDE), CYBER_GUIDE);
	assert.equal(guideFor({ levels: [{ courses: [{ id: 'course_01', topics: ['Painting', 'Drawing'] }] }] }, CYBER_GUIDE), null);
	assert.equal(guideFor(null, CYBER_GUIDE), null);
});

test('only what is missing is offered, and nothing once it is all there', () => {
	const missing = missingFromIndex(roadmap, index);
	const ccna = missing.list.find(c => c.id === 'course_01');
	assert.equal(ccna.isNew, false);
	assert.ok(ccna.topics.includes('NAT and Port Forwarding') && !ccna.topics.includes('OSI Model'));
	assert.equal(missing.list.find(c => c.id === 'course_14c').isNew, true);
	const full = { levels: index.levels.map(l => ({ courses: l.courses.map(c => ({ id: c.course_id, topics: c.topics_detailed.map(t => t.topic) })) })) };
	assert.equal(missingFromIndex(full, index), null);
});

test('commands and numbers are kept apart inside Arabic text, and no letter is lost', () => {
	const ltr = text => mixedText(text).filter(p => p.ltr).map(p => p.text);
	assert.deepEqual(ltr('يعني إيه /24 و/16.'), ['/24', '/16']);
	assert.deepEqual(ltr('الـFlags (SYN, ACK).'), ['Flags (SYN, ACK)']);
	assert.deepEqual(ltr('الحمايات (ASLR وDEP).'), ['ASLR', 'DEP']);
	assert.deepEqual(ltr('../ وطرق'), ['../']);
	for (const entry of Object.values(CYBER_GUIDE)) for (const t of Object.values(entry.topics)) assert.equal(mixedText(t[3]).map(p => p.text).join(''), t[3]);
});

test('finished topics leave the time that is left', () => {
	const before = guideTotals(roadmap, CYBER_GUIDE, {});
	const after = guideTotals(roadmap, CYBER_GUIDE, { 'course_01::OSI Model': 'x' });
	assert.equal(after.mustDone, 1);
	assert.equal(before.mustMinutes - after.mustMinutes, 40);
});

test('every prompt has its copy, the topic, and the language asked for', () => {
	for (const prompt of STUDY_PROMPTS) {
		for (const copy of Object.values(STUDY_COPY)) assert.equal(copy.prompt[prompt.id].length, 2);
		const text = prompt.build({ topic: 'OSI Model', course: 'CCNA', hint: 'layers', lang: 'ar' });
		assert.match(text, /Egyptian Arabic/);
		assert.doesNotMatch(text, /undefined/);
		if (!prompt.once) assert.match(text, /Topic: OSI Model/);
		assert.doesNotMatch(prompt.build({ topic: 'X', lang: 'en' }), /undefined|Egyptian/);
	}
	const keys = o => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keys(v).map(x => `${k}.${x}`) : [k])).sort();
	assert.deepEqual(keys(STUDY_COPY.ar), keys(STUDY_COPY.en));
	assert.match(videoSearchUrl('OSI & TCP', { title: 'CCNA' }, true), /OSI%20%26%20TCP/);
});

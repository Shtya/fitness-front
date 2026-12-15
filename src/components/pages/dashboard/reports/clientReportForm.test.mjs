import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanAnswers, currentWeekStart, fieldOn, fieldRequired, missingRequired, sectionOrder } from './clientReportForm.mjs';

const config = {
	groupOrder: ['photos', 'g1', 'diet', 'training', 'measurements'],
	sections: {
		diet: { enabled: true, fields: { wantSpecific: { enabled: true, required: true }, hungry: { enabled: false, removed: true } }, customFields: [{ id: 'a', type: 'text', label: 'Water', required: true }] },
		training: { enabled: false, fields: { cardioAdherence: { enabled: true, required: true } }, customFields: [{ id: 'x', type: 'text', required: true }] },
		measurements: { enabled: true, fields: { weight: { enabled: true, required: true }, hips: { enabled: true } } },
		photos: { enabled: true, fields: { front: { enabled: true, required: true } } },
	},
	customGroups: [{ id: 'g1', label: 'Mood', fields: [{ id: 'b', type: 'boolean', required: true }, { id: 'c', type: 'rating', required: true, label: 'Stress' }] }, { id: 'g2', enabled: false, fields: [{ id: 'd', required: true }] }],
};

test('asks only for visible required questions', () => {
	assert.deepEqual(missingRequired(config, {}), [
		{ section: 'diet', key: 'wantSpecific' },
		{ section: 'measurements', key: 'weight' },
		{ section: 'photos', key: 'front' },
		{ section: 'diet', label: 'Water' },
		{ section: 'g1', label: 'Stress' },
	]);
	assert.deepEqual(missingRequired(config, { wantSpecific: 'x', measurements: { weight: 80 }, photos: { front: 'u' }, answers: { diet_a: '2L', grp_g1_c: 3 } }), []);
});

test('without settings only cardio is required', () => {
	assert.deepEqual(missingRequired(null, {}), [{ section: 'training', key: 'cardioAdherence' }]);
	assert.equal(fieldOn(null, 'measurements', 'weight'), true);
	assert.equal(fieldOn(null, 'measurements', 'hips'), false);
	assert.equal(fieldRequired(config, 'training', 'cardioAdherence'), false);
});

test('keeps the coach order and drops hidden answers', () => {
	assert.ok(sectionOrder(config, 'photos') < sectionOrder(config, 'g1') && sectionOrder(config, 'g1') < sectionOrder(config, 'diet'));
	assert.deepEqual(cleanAnswers(config, { training_x: 'hidden', diet_a: ' 2L ', grp_g1_c: '' }), { diet_a: ' 2L ', grp_g1_b: false });
	assert.equal(cleanAnswers(null, {}), null);
});

test('the week starts on Monday', () => {
	assert.equal(currentWeekStart(new Date(2026, 11, 13)), '2026-12-07');
	assert.equal(currentWeekStart(new Date(2026, 11, 14)), '2026-12-14');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { bulkPeople, durationText, fieldValue, filledTemplate, templateVariables } from './bulk-utils.js';

const template = {
	components: [
		{ type: 'HEADER', format: 'TEXT', text: 'Hi {{1}}' },
		{ type: 'BODY', text: '{{1}} in {{2}}' },
		{ type: 'BUTTONS', buttons: [{ type: 'QUICK_REPLY', text: 'Ok' }, { type: 'URL', text: 'Open', url: 'https://x.test/{{1}}' }] },
	],
};
const lead = { businessName: 'Coach Conan', city: 'Cairo', phone: '+20 100 000 0001' };

test('variables carry the ids the server expects', () => {
	assert.deepEqual(templateVariables(template).map(v => v.id), ['HEADER:1', 'BODY:1', 'BODY:2', 'BUTTON:1:1']);
	assert.deepEqual(templateVariables(null), []);
});

test('the header and the body can use different values for the same number', () => {
	const shown = filledTemplate(template, { 'HEADER:1': 'city', 'BODY:1': 'businessName', 'BODY:2': 'email' }, lead);
	assert.equal(shown.header, 'Hi Cairo');
	assert.equal(shown.body, 'Coach Conan in {{2}}', 'a missing value stays visible as a hole');
});

test('website path matches what the server sends', () => {
	assert.equal(fieldValue({}, 'websitePath'), 'demo');
	assert.equal(fieldValue({ website: 'gym.test/join' }, 'websitePath'), 'join');
	assert.equal(fieldValue({ website: 'gym.test' }, 'websitePath'), 'gym.test');
});

test('people are listed once and by what will happen to them', () => {
	const leads = [lead, { ...lead, phone: '01000000001' }, { businessName: 'B', phone: '01000000002', city: 'Giza' }, { businessName: 'C', phone: '01000000003' }, { businessName: 'D', phone: '12345678' }, { businessName: 'E' }];
	const checked = new Map([
		['+20 100 000 0001', { waId: '201000000001' }],
		['01000000001', { waId: '201000000001' }],
		['01000000002', { waId: '201000000002', alreadySent: true }],
		['01000000003', { waId: '201000000003' }],
	]);
	assert.deepEqual(bulkPeople(leads, checked, ['city']).map(p => p.state), ['new', 'before', 'missing', 'invalid']);
	assert.ok(bulkPeople(leads, null, []).every(p => p.state === 'new'));
});

test('durations use the plural of each language', () => {
	assert.deepEqual([12, 3060, 7200, 7500].map(s => durationText(s, false)), ['1 minute', '51 minutes', '2 hours', '2 hours 5 minutes']);
	assert.equal(durationText(3060, true), '51 دقيقة');
	assert.equal(durationText(7500, true), 'ساعتان و5 دقائق');
});

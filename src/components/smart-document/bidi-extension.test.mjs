import test from 'node:test';
import assert from 'node:assert/strict';
import { getSchema } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { TableKit } from '@tiptap/extension-table';
import { buildBidiDecorations } from './bidi-extension.js';

const schema = getSchema([StarterKit, TableKit]);
const p = text => ({ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] });
const doc = schema.nodeFromJSON({
	type: 'doc',
	content: [
		{ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: '11) تاريخ الـTopologies' }] },
		p('Router بيوصل الشبكات ببعض (زي LAN و WAN).'),
		p('The OSI model has seven layers.'),
		{ type: 'bulletList', content: [{ type: 'listItem', content: [p('الطبقة الأولى Physical')] }, { type: 'listItem', content: [p('Data Link layer')] }] },
		{
			type: 'table',
			content: [
				{ type: 'tableRow', content: [{ type: 'tableHeader', content: [p('المصطلح')] }, { type: 'tableHeader', content: [p('Meaning')] }] },
				{ type: 'tableRow', content: [{ type: 'tableCell', content: [p('Switch')] }, { type: 'tableCell', content: [p('بيوزع الداتا')] }] },
			],
		},
		{ type: 'codeBlock', content: [{ type: 'text', text: 'ping 8.8.8.8 # الاختبار' }] },
	],
});

const describe = (set, source = doc) =>
	set.find().map(d => {
		const attrs = d.type.attrs || {};
		// node decorations carry only `dir`; inline runs also carry a class
		if (!attrs.class) return { kind: 'node', dir: attrs.dir, text: source.nodeAt(d.from).type.name };
		return { kind: attrs.class, dir: attrs.dir, text: source.textBetween(d.from, d.to) };
	});

test('auto: each top-level block takes the direction of its own text, and so does every cell and item', () => {
	const out = describe(buildBidiDecorations(doc, 'auto', 'rtl'));
	const nodes = out.filter(d => d.kind === 'node');
	assert.deepEqual(
		nodes.map(d => `${d.text}:${d.dir}`),
		['heading:rtl', 'paragraph:rtl', 'paragraph:ltr', 'bulletList:rtl', 'table:rtl', 'codeBlock:ltr', 'paragraph:ltr', 'paragraph:ltr', 'paragraph:ltr'],
	);
});

test('rtl: everything follows the document (containers say so explicitly); English runs are isolated', () => {
	const out = describe(buildBidiDecorations(doc, 'rtl', 'rtl'));
	assert.deepEqual(out.filter(d => d.kind === 'node').map(d => `${d.text}:${d.dir}`), [
		'paragraph:ltr',
		'bulletList:rtl',
		'table:rtl',
		'codeBlock:ltr',
		'paragraph:ltr',
		'paragraph:ltr',
		'paragraph:ltr',
	]);
	const runs = out.filter(d => d.kind === 'sd-bidi-run').map(d => d.text);
	assert.ok(runs.includes('Topologies'));
	assert.ok(runs.includes('Router'));
	assert.ok(runs.includes('LAN') && runs.includes('WAN'));
	assert.ok(runs.includes('Physical'));
	assert.ok(!runs.some(r => r.includes('ping')), 'code is never split into runs');
	assert.deepEqual(out.filter(d => d.kind === 'sd-bidi-num').map(d => d.text), ['11)']);
});

test('ltr: Arabic words inside English blocks are isolated instead', () => {
	const only = schema.nodeFromJSON({ type: 'doc', content: [p('11) The term الشبكة means network.')] });
	const out = describe(buildBidiDecorations(only, 'ltr', 'ltr'), only);
	assert.deepEqual(out.map(d => `${d.kind}:${d.text}:${d.dir}`), ['sd-bidi-run:الشبكة:rtl']);
});

test('a cell that opens with an English term but is Arabic reads right to left, on the container side', () => {
	const cell = content => ({ type: 'tableCell', content: [{ type: 'paragraph', content }] });
	const t = text => ({ type: 'text', text });
	const b = text => ({ type: 'text', text, marks: [{ type: 'bold' }] });
	const table = schema.nodeFromJSON({
		type: 'doc',
		content: [{ type: 'table', content: [{ type: 'tableRow', content: [
			cell([t('Confidentiality')]),
			cell([b('Restricted'), t(' = سري، المسموح لهم بس يشوفوه. '), b('Public'), t(' = عادي.')]),
		] }] }],
	});
	const nodes = mode => buildBidiDecorations(table, mode, mode === 'auto' ? 'rtl' : mode).find().sort((a, b) => a.from - b.from || b.to - a.to).map(d => d.type.attrs).filter(a => !a.class);
	assert.deepEqual(nodes('auto'), [{ dir: 'rtl' }, { dir: 'ltr', style: 'text-align: right' }]);
	assert.deepEqual(nodes('ltr'), [{ dir: 'ltr' }, { dir: 'rtl', style: 'text-align: left' }]);
});

test('a phrase cut by bold is one isolate, so its words keep their order', () => {
	const line = schema.nodeFromJSON({
		type: 'doc',
		content: [{ type: 'paragraph', content: [
			{ type: 'text', text: 'استخدم ' },
			{ type: 'text', text: 'Zero', marks: [{ type: 'bold' }] },
			{ type: 'text', text: ' Trust' },
			{ type: 'text', text: ' عشان الأمان' },
		] }],
	});
	const out = describe(buildBidiDecorations(line, 'rtl', 'rtl'), line);
	assert.deepEqual(out.map(d => `${d.kind}:${d.text}`), ['sd-bidi-open is-ltr:Zero', 'sd-bidi-close: Trust']);
});

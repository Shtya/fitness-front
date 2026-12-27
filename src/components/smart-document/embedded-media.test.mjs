import test from 'node:test';
import assert from 'node:assert/strict';
import { getSchema, resolveExtensions } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { TableKit } from '@tiptap/extension-table';
import { MarkdownManager } from '@tiptap/markdown';
import { DocumentImage, ImageParagraph } from './image-extension.js';
import { detachMedia, openMarkdown, resolveMedia, restoreMedia, saveMarkdown, withoutMedia } from '../../lib/smart-document/embedded-media.js';

const extensions = [StarterKit.configure({ paragraph: false }), TaskList, TaskItem.configure({ nested: true }), TableKit, DocumentImage, ImageParagraph];
const manager = new MarkdownManager({ extensions: resolveExtensions(extensions) });
const schema = getSchema(extensions);
const picture = (seed, size = 400) => `data:image/png;base64,${seed.repeat(size)}==`;
const A = picture('iVBO');
const B = picture('Rw0K');

/** What the preview does with a document: read it, then write it back. */
function edit(source) {
	const media = openMarkdown(source);
	const json = manager.parse(media.text);
	schema.nodeFromJSON(json).check(); // the editor refuses an invalid document
	return saveMarkdown(manager.serialize(json), media);
}

test('pictures defined by label survive an edit, in the same form', () => {
	const source = `# خطة\n\n![خريطة][f-map]\n\nكلام ![صغيرة][F2] وسط السطر\n\n[f-map]: ${A}\n[F2]: ${B}`;
	const out = edit(source);
	assert.equal(out, source);
	assert.equal(edit(out), out);
});

test('the direction box around a document is kept, with the definitions after it', () => {
	const source = `<div dir="rtl">\n\n# خطة\n\n![خريطة][f-map]\n\n</div>\n\n[f-map]: ${A}`;
	assert.equal(edit(source), source);
	assert.equal(edit('<div dir="rtl">\n\n# خطة\n\n</div>'), '<div dir="rtl">\n\n# خطة\n\n</div>');
});

test('pictures written in place survive an edit', () => {
	const source = `before\n\n![one](${A})\n\n![again](${A} "t")`;
	assert.equal(edit(source), source);
});

test('ordinary picture links, lists and tables', () => {
	assert.equal(edit('![x](https://a.b/c.png)'), '![x](https://a.b/c.png)');
	assert.match(edit(`- ![x](${A})\n- two`), new RegExp(`^- !\\[x\\]\\(${A.slice(0, 40).replace(/[+/]/g, '\\$&')}`));
	assert.ok(edit(`| a | b |\n| --- | --- |\n| ![x](${A}) | 2 |`).includes(`![x](${A})`));
});

test('definitions are kept when nothing uses them, and never doubled', () => {
	const out = edit(`text\n\n[f-x]: ${A}`);
	assert.equal(out, `text\n\n[f-x]: ${A}`);
	const code = `\`\`\`\n[f-x]: ${A}\n\`\`\``;
	assert.equal(edit(code), code);
});

test('keys resolve to their picture only; counting ignores pictures', () => {
	const media = detachMedia(`![x](${A})`);
	assert.equal(resolveMedia('sd-embedded:0', media), A);
	assert.equal(resolveMedia('sd-embedded:9', media), 'sd-embedded:9');
	assert.equal(resolveMedia('https://a.b/c.png', media), 'https://a.b/c.png');
	assert.equal(withoutMedia(`كلمة ![x](${A})`), 'كلمة ![x]()');
	const plain = 'no pictures';
	assert.equal(detachMedia(plain).text, plain);
	assert.equal(saveMarkdown(plain, openMarkdown(plain)), plain);
	const html = `<p>[f]: ${A}</p><img src="${B}">`;
	const kept = detachMedia(html);
	assert.equal(restoreMedia(kept.text, kept), html);
});

test('a long document full of pictures is read quickly', () => {
	const pictures = Array.from({ length: 36 }, (_, i) => `[p${i}]: ${picture(`Ab${String(i).padStart(2, '0')}`, 8000)}`);
	const body = Array.from({ length: 1500 }, (_, i) => `فقرة رقم ${i} عن التسويق`).join('\n\n');
	const started = performance.now();
	const out = edit(`${body}\n\n${pictures.map((_, i) => `![p][p${i}]`).join('\n\n')}\n\n${pictures.join('\n')}`);
	assert.ok(performance.now() - started < 3000);
	assert.ok(pictures.every(line => out.includes(line)));
	assert.ok(out.startsWith(body));
});

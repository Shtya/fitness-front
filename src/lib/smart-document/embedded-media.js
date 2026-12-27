import { splitFrame } from './markdown-frame.js';

/**
 * Pictures written inside a document as text (`data:image/png;base64,…`).
 *
 * One picture is tens of thousands of characters. The Markdown reader goes over the rest of the
 * text again for every paragraph, so a document with a few dozen of them froze the page. Each
 * picture is swapped for a short key before reading (`openMarkdown`) and put back in whatever is
 * saved (`saveMarkdown`), so the stored document always holds the real pictures.
 */

const KEY = 'sd-embedded:';
const DATA_URI = /data:[\w.+-]+\/[\w.+-]+(?:;[\w.+-]+=[\w.+-]+)*;base64,[A-Za-z0-9+/]{200,}={0,2}/g;
const KEY_RE = /sd-embedded:(\d+)/g;
const KEY_ONLY_RE = /^sd-embedded:(\d+)$/;
// `[f-map]: sd-embedded:3 "title"` on its own line: a picture defined once and used by its label.
const DEFINITION_RE = /^ {0,3}\[([^\]\n]+)\]:[ \t]*<?sd-embedded:(\d+)>?[^\n]*$/gm;
const IMAGE_RE = /!\[((?:\\.|[^\]\\])*)\]\(<?sd-embedded:(\d+)>?(?:[ \t]+"(?:\\.|[^"\\])*")?\)/g;

const hasMedia = text => text.includes(';base64,');

/** The text without its embedded pictures: for counting words and reading the language. */
export function withoutMedia(raw) {
	const text = String(raw ?? '');
	return hasMedia(text) ? text.replace(DATA_URI, '') : text;
}

/** → { text, uris, definitions }: the text with short keys, and what they stand for. */
export function detachMedia(raw) {
	const source = String(raw ?? '');
	if (!hasMedia(source)) return { text: source, uris: [], definitions: [] };
	const uris = [];
	const known = new Map();
	const text = source.replace(DATA_URI, uri => {
		if (!known.has(uri)) {
			known.set(uri, uris.length);
			uris.push(uri);
		}
		return `${KEY}${known.get(uri)}`;
	});
	const definitions = [...text.matchAll(DEFINITION_RE)].map(m => ({ label: m[1], index: Number(m[2]), line: m[0].trim() }));
	return { text, uris, definitions };
}

/** `detachMedia` for a Markdown source, with the box around it (see markdown-frame) put aside too. */
export function openMarkdown(raw) {
	const frame = splitFrame(raw);
	return { ...detachMedia(frame ? frame.body : raw), frame };
}

/** The picture a key stands for; any other address comes back as it is. */
export function resolveMedia(src, media) {
	const m = KEY_ONLY_RE.exec(String(src ?? ''));
	return (m && media?.uris[Number(m[1])]) || src;
}

/** Keys → pictures, everywhere in the text. */
export function restoreMedia(text, media) {
	if (!media?.uris.length) return text;
	return text.replace(KEY_RE, (key, index) => media.uris[Number(index)] ?? key);
}

/**
 * Markdown written by the editor from what `openMarkdown` gave it → the Markdown to save. A picture
 * that was defined at the end of the document and used by its label goes back to that form, so the
 * text stays readable in Edit.
 */
export function saveMarkdown(markdown, media) {
	let text = markdown;
	const { frame, definitions } = media;
	const labels = new Map();
	for (const { label, index } of definitions) if (!labels.has(index)) labels.set(index, label);
	if (labels.size) {
		text = text.replace(IMAGE_RE, (whole, alt, index) => (labels.has(Number(index)) ? `![${alt}][${labels.get(Number(index))}]` : whole));
	}
	if (frame) text = [frame.open, text.trim(), frame.close].filter(Boolean).join('\n\n');
	if (definitions.length) {
		const present = new Set(text.split('\n').map(line => line.trim()));
		const missing = definitions.map(d => d.line).filter(line => !present.has(line));
		if (missing.length) text = `${text.trimEnd()}\n\n${missing.join('\n')}`;
	}
	return restoreMedia(text, media);
}

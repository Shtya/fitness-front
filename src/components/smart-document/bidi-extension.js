import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { normalizeDirection, numberedPrefix, oppositeRuns, textDirection } from './bidi.js';

export const bidiKey = new PluginKey('sdBidi');

/* Blocks that set a direction for everything inside them (one direction per list / table / quote). */
const CONTAINERS = new Set(['bulletList', 'orderedList', 'taskList', 'table', 'blockquote']);

/**
 * Direction for every block, as decorations only (dir attributes and isolating spans on the
 * rendered DOM). Nothing is written into the document, so the saved Markdown / HTML is exactly
 * what the author typed.
 *
 * mode 'rtl' / 'ltr': the whole document reads that way — paragraphs, lists (markers on the
 *   start side), tables (first column on the start side), quotes — whatever the first word is.
 * mode 'auto': each top-level block (paragraph, heading, list, table, quote) takes the
 *   direction of its own text (see `textDirection`); items inside a list or table line up with
 *   their container.
 * Always: the words of every block are ordered by that block's own language, so an English
 *   sentence in an Arabic table keeps its full stop and brackets, and an Arabic one that opens
 *   with an English term is not turned around. Only its side of the page follows the container.
 * Always: English inside Arabic (and Arabic inside English) is isolated so brackets and
 *   punctuation stay put, a leading "11)" shows as typed, and code reads left to right.
 */
export function buildBidiDecorations(doc, mode, rootDir) {
	// Blocks and line breaks separate words (textContent would glue neighbouring cells together).
	const wordsOf = node => node.textBetween(0, node.content.size, ' ', ' ');
	const decorations = [];

	const isolateInline = (node, pos, dir) => {
		// The block as one string with the same offsets as the document. Bold / italic / links cut
		// a phrase into pieces, and a phrase must be found whole: isolated piece by piece,
		// "**Zero** Trust" would read "Trust Zero". Inline code counts as an English word.
		let text = '';
		const pieces = [];
		node.descendants((child, offset) => {
			if (!child.isText) {
				if (child.isLeaf) text = text.padEnd(offset, '\n') + '\n'.repeat(child.nodeSize);
				return;
			}
			const inCode = child.marks.some(mark => mark.type.name === 'code');
			text = text.padEnd(offset, '\n') + (inCode ? 'x'.repeat(child.text.length) : child.text);
			pieces.push({ from: offset, to: offset + child.text.length, inCode });
		});
		const start = pos + 1;
		const prefix = dir === 'rtl' && !pieces[0]?.inCode ? numberedPrefix(text) : null;
		if (prefix) decorations.push(Decoration.inline(start + prefix.from, start + prefix.to, { dir: 'ltr', class: 'sd-bidi-num' }));
		for (const run of oppositeRuns(text, dir)) {
			const parts = pieces
				.map(piece => ({ ...piece, from: Math.max(piece.from, run.from), to: Math.min(piece.to, run.to) }))
				.filter(part => part.from < part.to);
			// Code at either end is already isolated by its own style.
			while (parts[0]?.inCode) parts.shift();
			while (parts.at(-1)?.inCode) parts.pop();
			if (parts.length === 1) {
				decorations.push(Decoration.inline(start + parts[0].from, start + parts[0].to, { dir: run.dir, class: 'sd-bidi-run' }));
				continue;
			}
			// Several pieces, one isolate: opened before the first, closed after the last (CSS marks).
			parts.forEach((part, index) => {
				if (index > 0 && index < parts.length - 1) return;
				const edge = index === 0 ? `sd-bidi-open is-${run.dir}` : 'sd-bidi-close';
				decorations.push(Decoration.inline(start + part.from, start + part.to, { class: edge }));
			});
		}
	};

	const side = dir => `text-align: ${dir === 'rtl' ? 'right' : 'left'}`;

	const visit = (node, pos, dir, nested) => {
		const name = node.type.name;
		if (name === 'codeBlock') {
			decorations.push(Decoration.node(pos, pos + node.nodeSize, { dir: 'ltr' }));
			return;
		}
		if (CONTAINERS.has(name)) {
			const own = mode === 'auto' && !nested ? textDirection(wordsOf(node), rootDir) || dir : dir;
			// Every list / table / quote carries its dir explicitly (any depth, any mode): the stylesheet
			// keys list indents, quote bars and cell rules on it, because the build turns logical
			// properties into :lang() rules that follow the page language, not the text.
			decorations.push(Decoration.node(pos, pos + node.nodeSize, { dir: own }));
			node.forEach((child, offset) => visit(child, pos + 1 + offset, own, true));
			return;
		}
		if (node.isTextblock) {
			const own = textDirection(wordsOf(node), dir) || dir;
			if (mode === 'auto' && !nested) {
				decorations.push(Decoration.node(pos, pos + node.nodeSize, { dir: own }));
			} else if (own !== dir) {
				decorations.push(Decoration.node(pos, pos + node.nodeSize, { dir: own, style: side(dir) }));
			}
			isolateInline(node, pos, own);
			return;
		}
		node.forEach((child, offset) => visit(child, pos + 1 + offset, dir, nested));
	};

	doc.forEach((child, offset) => visit(child, offset, rootDir, false));
	return DecorationSet.create(doc, decorations);
}

/**
 * `getDirection()` returns the chosen mode; `getRootDir()` the document's own direction (used
 * by 'auto' for blocks with no letters). After the mode changes, dispatch a transaction with
 * `tr.setMeta(bidiKey, true)` to recompute.
 */
export const BidiDirection = Extension.create({
	name: 'sdBidi',

	addOptions() {
		return {
			getDirection: () => 'auto',
			getRootDir: () => 'ltr',
		};
	},

	addProseMirrorPlugins() {
		const { getDirection, getRootDir } = this.options;
		const compute = doc => {
			const mode = normalizeDirection(getDirection());
			return buildBidiDecorations(doc, mode, mode === 'auto' ? getRootDir() : mode);
		};
		return [
			new Plugin({
				key: bidiKey,
				state: {
					init: (_, state) => compute(state.doc),
					apply: (tr, old) => (tr.docChanged || tr.getMeta(bidiKey) ? compute(tr.doc) : old),
				},
				props: {
					decorations: state => bidiKey.getState(state),
				},
			}),
		];
	},
});

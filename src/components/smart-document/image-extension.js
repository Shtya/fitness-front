import { Node, mergeAttributes } from '@tiptap/core';
import { Paragraph } from '@tiptap/extension-paragraph';

const escapeAlt = text => String(text || '').replace(/([\\[\]])/g, '\\$1').replace(/\s*\n\s*/g, ' ');
const address = src => (/[\s()<>]/.test(src) ? `<${src.replace(/[<>\n]/g, encodeURIComponent)}>` : src);

/**
 * Pictures in a document. Without this node the editor dropped every picture it read, and the
 * next edit in the preview saved the document without them.
 * `resolveSrc` turns a stored address into the one to show (see lib/smart-document/embedded-media).
 */
export const DocumentImage = Node.create({
	name: 'image',
	group: 'inline',
	inline: true,
	draggable: true,

	addOptions() {
		return { resolveSrc: src => src };
	},

	addAttributes() {
		return { src: { default: null }, alt: { default: null }, title: { default: null } };
	},

	parseHTML() {
		return [{ tag: 'img[src]:not(.ProseMirror-separator)' }];
	},

	renderHTML({ HTMLAttributes }) {
		return ['img', mergeAttributes(HTMLAttributes, { src: this.options.resolveSrc(HTMLAttributes.src), decoding: 'async' })];
	},

	parseMarkdown: (token, helpers) => helpers.createNode('image', { src: token.href, alt: token.text || null, title: token.title || null }),

	renderMarkdown: node => {
		const { src, alt, title } = node.attrs || {};
		if (!src) return '';
		return `![${escapeAlt(alt)}](${address(src)}${title ? ` "${String(title).replace(/(["\\])/g, '\\$1')}"` : ''})`;
	},
});

/** The stock paragraph takes a lone picture out of its paragraph, where an inline one cannot stand. */
export const ImageParagraph = Paragraph.extend({
	parseMarkdown(token, helpers) {
		const tokens = token.tokens || [];
		if (tokens.length === 1 && tokens[0].type === 'image') return helpers.createNode('paragraph', undefined, helpers.parseInline(tokens));
		return Paragraph.config.parseMarkdown(token, helpers);
	},
});

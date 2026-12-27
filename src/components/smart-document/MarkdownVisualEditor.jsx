'use client';

import { useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { TableKit } from '@tiptap/extension-table';
import { Markdown } from '@tiptap/markdown';
import 'prosemirror-view/style/prosemirror.css';
import { BidiDirection, bidiKey } from './bidi-extension';
import { normalizeDirection } from './bidi';
import { formatHtmlSource, htmlForEditor, isHtmlSource } from './source-format';
import { useTableTools } from './TableTools';
import { LineBookmarks, useLineBookmarks } from './LineBookmarks';
import { findHeadingIndex } from './heading-links';
import { flashElement } from './line-bookmarks';
import { DocumentImage, ImageParagraph } from './image-extension';
import { detachMedia, openMarkdown, resolveMedia, restoreMedia, saveMarkdown } from '@/lib/smart-document/embedded-media';

/** A "#…" link (table of contents) scrolls to its heading; returns true when handled. */
function followInDocumentLink(view, event) {
	const link = event.target?.closest?.('a[href]');
	if (!link || !view.dom.contains(link)) return false;
	const href = link.getAttribute('href') || '';
	if (!href.startsWith('#')) return false;
	event.preventDefault();
	const headings = [...view.dom.querySelectorAll('h1, h2, h3, h4, h5, h6')];
	const index = findHeadingIndex(
		headings.map(heading => heading.textContent),
		href,
		link.textContent,
	);
	const target = headings[index];
	if (!target) return true;
	target.scrollIntoView({ behavior: 'smooth', block: 'start' });
	window.setTimeout(() => flashElement(target, view.dom.closest('.sd-preview-host')), 450);
	return true;
}

/**
 * Formatted preview of the Edit-pane source.
 * HTML source is parsed as HTML; everything else is Markdown.
 * Parses on mount only; remount (via `key`) to load a different document.
 * `onChange` fires on user edits only, so an untouched document keeps its exact source.
 * `direction` ('auto' | 'rtl' | 'ltr') lays the document out without changing its content.
 */
export default function MarkdownVisualEditor({
	markdown,
	onChange,
	onBlur,
	placeholder,
	dir,
	direction = 'auto',
	autoFocus = false,
	layoutKey = null,
	/** Where this document's line bookmarks are saved (null: no bookmarks). */
	bookmarkKey = null,
	labels = {},
}) {
	const html = isHtmlSource(markdown);
	// Embedded pictures are read as short keys (see embedded-media); like the content, once per mount.
	const [media] = useState(() => (html ? detachMedia(markdown) : openMarkdown(markdown)));
	const hostRef = useRef(null);
	const bookmarksRef = useRef([]);
	// Last source handed out; column widths are not part of Markdown, so resizing a column
	// re-serialises to the same text and must not count as an edit.
	const lastSourceRef = useRef(null);
	const onChangeRef = useRef(onChange);
	const onBlurRef = useRef(onBlur);
	onChangeRef.current = onChange;
	onBlurRef.current = onBlur;
	const mode = normalizeDirection(direction);
	const modeRef = useRef(mode);
	const rootDirRef = useRef(dir || 'ltr');
	modeRef.current = mode;
	rootDirRef.current = dir || 'ltr';

	const editor = useEditor({
		immediatelyRender: false,
		extensions: [
			StarterKit.configure({ paragraph: false, link: { openOnClick: false, autolink: true } }),
			TaskList,
			TaskItem.configure({ nested: true }),
			TableKit.configure({ table: { resizable: false } }),
			DocumentImage.configure({ resolveSrc: src => resolveMedia(src, media) }),
			ImageParagraph,
			Placeholder.configure({ placeholder }),
			Markdown,
			BidiDirection.configure({ getDirection: () => modeRef.current, getRootDir: () => rootDirRef.current }),
			LineBookmarks.configure({ getBookmarks: () => bookmarksRef.current }),
		],
		content: html ? htmlForEditor(media.text) : media.text,
		contentType: html ? 'html' : 'markdown',
		editorProps: {
			attributes: {
				class: 'sd-md sd-visual',
				spellcheck: 'true',
				style: 'caret-color: var(--sd-ink); -webkit-text-fill-color: currentColor;',
			},
			handleDOMEvents: {
				mousedown: (view) => {
					if (!view.hasFocus()) view.focus();
					return false;
				},
				// Link clicks are off in the editor (so links can be edited); in-document ones
				// (the contents list) still jump to their heading.
				click: (view, event) => followInDocumentLink(view, event),
			},
		},
		onCreate: ({ editor: ed }) => {
			lastSourceRef.current = html ? formatHtmlSource(ed.getHTML()) : ed.getMarkdown();
		},
		onUpdate: ({ editor: ed }) => {
			const source = html ? formatHtmlSource(ed.getHTML()) : ed.getMarkdown();
			if (source === lastSourceRef.current) return;
			lastSourceRef.current = source;
			onChangeRef.current?.(html ? restoreMedia(source, media) : saveMarkdown(source, media));
		},
		onBlur: () => onBlurRef.current?.(),
	});

	useEffect(() => {
		if (editor && autoFocus) editor.commands.focus('end');
	}, [editor, autoFocus]);

	// A new direction only re-lays the document out (decorations); the content is untouched.
	useEffect(() => {
		if (!editor || editor.isDestroyed) return;
		editor.view.dispatch(editor.state.tr.setMeta(bidiKey, true).setMeta('addToHistory', false));
	}, [editor, mode, dir]);

	const tableTools = useTableTools(editor, { hostRef, layoutKey, labels });
	const bookmarkTools = useLineBookmarks(editor, { hostRef, bookmarksRef, storageKey: bookmarkKey, labels });

	return (
		<div ref={hostRef} className="sd-preview-host">
			{bookmarkKey ? bookmarkTools : null}
			<EditorContent editor={editor} className="sd-markdown-preview" dir={mode === 'auto' ? dir : mode} data-direction={mode} />
			{tableTools}
		</div>
	);
}

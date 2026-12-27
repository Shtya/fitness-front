/**
 * Markdown wrapped in one HTML box, the usual way to give a file a direction on GitHub:
 *
 *   <div dir="rtl">
 *
 *   # Title …
 *
 *   </div>
 *
 * It starts with a tag but it is Markdown: read as HTML, the whole file became one endless
 * paragraph. The box is put aside while the text is read and put back when it is saved.
 */

const OPEN_RE = /^\uFEFF?\s*(<div\b[^<>\n]*>)[ \t]*\r?\n[ \t]*\r?\n\s*(?=[^\s<])/i;
const MARK_RE = /^ {0,3}(?:#{1,6} |[-*+] |\d{1,3}[.)] |> |```|\|.*\|)/m;
const CLOSE_RE = /^[ \t]*<\/div>[ \t]*\r?$/gim;

/** → { open, close, body } when the text is Markdown inside a box, otherwise null. */
export function splitFrame(raw) {
	const source = String(raw ?? '');
	const opening = OPEN_RE.exec(source);
	if (!opening) return null;
	const inside = source.slice(opening[0].length);
	if (!MARK_RE.test(inside)) return null;
	const last = [...inside.matchAll(CLOSE_RE)].at(-1);
	if (!last) return { open: opening[1], close: '', body: inside };
	return {
		open: opening[1],
		close: last[0].trim(),
		body: inside.slice(0, last.index) + inside.slice(last.index + last[0].length),
	};
}

export const withoutFrame = raw => splitFrame(raw)?.body ?? String(raw ?? '');

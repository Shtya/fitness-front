/** The colours a category can have; the shades are in meta-whatsapp.css. The server accepts only these. */
export const LABEL_COLORS = ['green', 'blue', 'violet', 'pink', 'red', 'orange', 'yellow', 'gray'];

/** The first colour not taken yet, so new categories look different without choosing. */
export function nextLabelColor(labels = []) {
	const used = new Set(labels.map(l => l.color));
	return LABEL_COLORS.find(c => !used.has(c)) || LABEL_COLORS[labels.length % LABEL_COLORS.length];
}

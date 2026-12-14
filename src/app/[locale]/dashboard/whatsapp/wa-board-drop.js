/**
 * Where a dropped task card lands, from its column as it is shown on screen. Returns the
 * column's cards in their new order, or null when nothing changed (same column, same place).
 *   ordered  — the target column in display order, the dragged card included
 *   overId   — what it was dropped on: a card id, or null for the column itself
 *   moved    — true when the card came from another column
 *   below    — for a card from another column: it was let go on the lower half of overId
 */
export function dropOrder(ordered, activeId, overId, moved, below = false) {
	const from = ordered.findIndex(card => card.id === activeId);
	if (from < 0) return null;
	if (moved && overId && overId !== activeId) {
		const rest = ordered.filter(card => card.id !== activeId);
		const at = rest.findIndex(card => card.id === overId);
		if (at >= 0) {
			rest.splice(at + (below ? 1 : 0), 0, ordered[from]);
			return rest;
		}
	}
	if (overId && overId !== activeId) {
		const to = ordered.findIndex(card => card.id === overId);
		if (to >= 0) {
			if (!moved && from === to) return null;
			const next = ordered.slice();
			const [card] = next.splice(from, 1);
			next.splice(to, 0, card);
			return next;
		}
	}
	if (!moved) return null;
	// Dropped on the column, or on its own placeholder: it stays where it is in the new column.
	return ordered;
}

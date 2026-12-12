/*
 * The tasks board is shared by the account's owner and the people who work on its chats.
 * The workspace socket hears "board_changed"; whoever shows the board reloads it.
 */

const listeners = new Set();

export function notifyBoardChanged(accountId) {
	listeners.forEach(item => {
		if (item.accountId === accountId) item.fn();
	});
}

export function onBoardChanged(accountId, fn) {
	const item = { accountId, fn };
	listeners.add(item);
	return () => listeners.delete(item);
}

/**
 * The open task, updated with the latest saved copy. `pending` (typed here, not sent yet) wins;
 * and since the server trims the title and description, a trailing space just typed is kept.
 */
export function mergeSharedCard(current, incoming, pending = {}) {
	if (!current || current.id !== incoming.id) return incoming;
	const next = { ...incoming, ...pending };
	for (const key of ['title', 'description']) {
		if (key in pending) continue;
		const here = String(current[key] || '');
		if (here.trim() === String(incoming[key] || '').trim()) next[key] = current[key];
	}
	return next;
}

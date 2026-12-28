const AT_ONCE = 3;

/** Open chats by time left to reply freely ("least" or "most" first); closed ones stay last, as they were. */
export function sortByWindowLeft(chats, order, leftMs) {
	if (!order) return chats;
	const rows = chats.map(chat => ({ chat, left: leftMs(chat.lastInboundAt) }));
	const open = rows.filter(row => row.left > 0).sort((a, b) => (order === 'least' ? a.left - b.left : b.left - a.left));
	return [...open, ...rows.filter(row => !(row.left > 0))].map(row => row.chat);
}

/**
 * Sends every part, in order, to every chat, a few chats at a time.
 * `done` (chat id -> parts already sent) is kept by the caller, so a retry never repeats a part.
 */
export async function sendToChats({ chatIds, parts, send, done, onState, isStopped = () => false }) {
	const queue = [...chatIds];
	async function worker() {
		while (queue.length && !isStopped()) {
			const id = queue.shift();
			onState(id, { state: 'sending' });
			try {
				for (let at = done.get(id) || 0; at < parts.length; at += 1) {
					await send(id, parts[at]);
					done.set(id, at + 1);
				}
				onState(id, { state: 'sent' });
			} catch (error) {
				onState(id, { state: 'failed', error });
			}
		}
	}
	await Promise.all(Array.from({ length: AT_ONCE }, worker));
}

/** For one-line previews: WhatsApp's bold and crossed-out marks removed. */
export const plainText = text => String(text || '').replace(/([*~])(\S(?:[^\n]*?\S)?)\1/g, '$2');

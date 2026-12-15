/**
 * Chats worth loading before they are tapped. A phone has no hover, so the desktop hover
 * prefetch never runs there: unread chats first (those get opened next), then the newest.
 */
export const WARM_CHATS_MAX = 4;

export function chatsToWarm(conversations = [], { isWarm = () => false, max = WARM_CHATS_MAX } = {}) {
	const rows = (Array.isArray(conversations) ? conversations : []).filter(
		item =>
			item?.id &&
			!item.isArchived &&
			!item.isEmailMemoAi &&
			!String(item.providerChatId || '').endsWith('@newsletter'),
	);
	const unread = rows.filter(item => Number(item.unreadCount) > 0);
	const rest = rows.filter(item => !(Number(item.unreadCount) > 0));
	return [...unread, ...rest]
		.slice(0, max)
		.map(item => item.id)
		.filter(id => !isWarm(id));
}

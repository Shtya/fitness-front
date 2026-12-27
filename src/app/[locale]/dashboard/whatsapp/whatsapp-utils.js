import { waScrollApply, waScrollLog, waScrollMark } from './wa-scroll-debug.js';
import { setBounded } from './wa-bounded-cache.js';

/** Drops anything that belongs to a different chat. Messages carry their own
 *  conversationId, so a slow response for a previously opened chat can never
 *  paint into the chat the user is looking at now. */
/** Arabic-Indic (٠١٢) and Persian (۰۱۲) digits as 0-9, so a number typed in Arabic still matches. */
export function asciiDigits(value) {
	return String(value || '').replace(/[٠-٩۰-۹]/g, ch => String(ch.charCodeAt(0) & 0xf));
}

export function foldWhatsAppSearchText(value) {
	return asciiDigits(value)
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
		.replace(/[إأآا]/g, 'ا')
		.replace(/ى/g, 'ي')
		.replace(/ؤ/g, 'و')
		.replace(/ئ/g, 'ي')
		.replace(/ة/g, 'ه')
		.replace(/\s+/g, ' ')
		.trim();
}

export function scopeMessagesToConversation(items = [], conversationId = null) {
	if (!conversationId) return Array.isArray(items) ? items : [];
	return (Array.isArray(items) ? items : []).filter(
		item => !item?.conversationId || item.conversationId === conversationId,
	);
}

/** Normalize provider / socket / optimistic timestamps to epoch ms. */
export function messageSortTime(message) {
	const value =
		message?.providerTimestamp ?? message?.timestamp ?? message?.created_at ?? 0;
	if (value == null || value === '') return 0;
	if (typeof value === 'number' && Number.isFinite(value)) {
		// WhatsApp / Baileys often send seconds; ISO Date ms is >= 1e12.
		return value < 1e12 ? Math.round(value * 1000) : Math.round(value);
	}
	if (value instanceof Date) {
		const ms = value.getTime();
		return Number.isFinite(ms) ? ms : 0;
	}
	const parsed = Date.parse(value);
	return Number.isFinite(parsed) ? parsed : 0;
}

const WHATSAPP_ACK_RANK = {
	pending: 0,
	sent: 1,
	delivered: 2,
	read: 3,
	played: 4,
};

export function isLocalMediaUrl(url) {
	return typeof url === 'string' && (url.startsWith('blob:') || url.startsWith('data:'));
}

export function isInlineImageDataUrl(url) {
	return typeof url === 'string' && /^data:image\//i.test(url);
}

/** Actual local file (blob/data), never a JPEG thumbnail used as the media src. */
export function localMediaFileUrl(attachment, kind = '') {
	const type = String(kind || attachment?.type || '').toLowerCase();
	const fileUrl = isLocalMediaUrl(attachment?.url) ? attachment.url : null;
	if (!fileUrl) return null;
	if (['video', 'audio', 'ptt', 'voice'].includes(type) && isInlineImageDataUrl(fileUrl)) {
		return null;
	}
	return fileUrl;
}

export function isPlayableVideoUrl(url) {
	if (!url || typeof url !== 'string') return false;
	if (isInlineImageDataUrl(url)) return false;
	return (
		url.startsWith('blob:') ||
		/^data:video\//i.test(url) ||
		/^https?:/i.test(url) ||
		url.startsWith('/')
	);
}

export function preferWhatsAppAckStatus(current, incoming) {
	const next = String(incoming || '').toLowerCase();
	const prev = String(current || '').toLowerCase();
	if (next === 'failed') return 'failed';
	if (!next) return prev || 'sent';
	if (prev === 'failed') return next;
	const prevRank = WHATSAPP_ACK_RANK[prev] ?? -1;
	const nextRank = WHATSAPP_ACK_RANK[next] ?? -1;
	if (nextRank < 0) return prev || next;
	return nextRank >= prevRank ? next : prev;
}

function sameMediaFamily(left, right) {
	const normalize = value => {
		const type = String(value || '').toLowerCase();
		if (['audio', 'ptt', 'voice'].includes(type)) return 'voice';
		return type;
	};
	return normalize(left) === normalize(right);
}

function mergeAttachments(existing = [], incoming = []) {
	if (!incoming?.length) return existing;
	if (!existing?.length) return incoming;
	return incoming.map((attachment, index) => {
		const previous = existing[index] || {};
		return {
			...previous,
			...attachment,
			url: attachment?.url || previous.url || null,
			previewDataUrl: attachment?.previewDataUrl || previous.previewDataUrl || null,
		};
	});
}

function isOutbound(message) {
	return String(message?.direction || 'outbound').toLowerCase() === 'outbound';
}

function uniqueSingle(matches) {
	const unique = [...new Set(matches)];
	return unique.length === 1 ? unique[0] : null;
}

function findOptimisticTwin(pending, item) {
	if (!item || item.optimistic) return null;
	if (!isOutbound(item)) return null;
	return uniqueSingle(
		pending.filter(
			message =>
				message?.optimistic &&
				!message.providerMessageId &&
				isOutbound(message) &&
				sameMediaFamily(message.type, item.type) &&
				(!item.clientMessageId ||
					!message.clientMessageId ||
					message.clientMessageId === item.clientMessageId),
		),
	);
}

/**
 * A send the browser gave up on (timeout, dropped connection) can still reach WhatsApp.
 * When the real message then arrives, it replaces the red "Retry" bubble instead of
 * sitting next to it.
 */
const FAILED_TWIN_WINDOW_MS = 10 * 60_000;

function findFailedTwin(failed, item) {
	if (!item || item.optimistic || item.status === 'failed') return null;
	if (!isOutbound(item) || !item.providerMessageId) return null;
	const itemTime = messageSortTime(item);
	const itemText = String(item.text || '').trim();
	const isText = String(item.type || 'text').toLowerCase() === 'text';
	return uniqueSingle(
		failed.filter(message => {
			if (!message || message.status !== 'failed' || message.providerMessageId) return false;
			if (!isOutbound(message) || !sameMediaFamily(message.type || 'text', item.type || 'text')) return false;
			if (item.clientMessageId && message.clientMessageId && item.clientMessageId !== message.clientMessageId) {
				return false;
			}
			if (isText && String(message.text || '').trim() !== itemText) return false;
			const delta = itemTime - messageSortTime(message);
			// The real copy is stamped when WhatsApp took it: never long before the attempt.
			return delta > -60_000 && delta < FAILED_TWIN_WINDOW_MS;
		}),
	);
}

function findConfirmedTwinForOptimistic(pending, item) {
	if (!item?.optimistic || item.providerMessageId) return null;
	if (!isOutbound(item)) return null;
	const itemTime = messageSortTime(item);
	return uniqueSingle(
		pending.filter(message => {
			if (
				!message ||
				message.optimistic ||
				!isOutbound(message) ||
				!sameMediaFamily(message.type, item.type)
			) {
				return false;
			}
			if (
				message.clientMessageId &&
				item.clientMessageId &&
				message.clientMessageId !== item.clientMessageId
			) {
				return false;
			}
			return Math.abs(messageSortTime(message) - itemTime) < 20_000;
		}),
	);
}

/**
 * Idempotent merge for API pages, socket events, and optimistic sends.
 * Collapses pending:* rows into the confirmed provider/DB message when the
 * same clientMessageId or providerMessageId arrives later.
 */
export function mergeMessages(current = [], incoming = [], conversationId = null) {
	const byProvider = new Map();
	const byClient = new Map();
	const byStableId = new Map();
	const orphans = [];
	const orphanSet = new Set();
	// Candidates for findOptimisticTwin, kept so a thread merge stays linear
	// instead of rebuilding and scanning every row for each incoming message.
	const pendingOptimistic = new Set();
	const isPendingOptimistic = message =>
		Boolean(message?.optimistic) && !message.providerMessageId && isOutbound(message);
	const failedOutbound = new Set();
	const isFailedOutbound = message =>
		message?.status === 'failed' && !message.providerMessageId && isOutbound(message);

	const isRemembered = message => {
		if (orphanSet.has(message)) return true;
		if (message.providerMessageId && byProvider.get(message.providerMessageId) === message) return true;
		if (message.clientMessageId && byClient.get(message.clientMessageId) === message) return true;
		const id = String(message.id || '');
		return Boolean(id) && byStableId.get(id) === message;
	};

	const livePendingOptimistic = () => {
		const live = [];
		for (const message of pendingOptimistic) {
			if (isRemembered(message)) live.push(message);
			else pendingOptimistic.delete(message);
		}
		return live;
	};

	const fullPool = () => [
		...byProvider.values(),
		...byClient.values(),
		...byStableId.values(),
		...orphans,
	];

	const forget = message => {
		if (!message) return;
		if (message.providerMessageId && byProvider.get(message.providerMessageId) === message) {
			byProvider.delete(message.providerMessageId);
		}
		if (message.clientMessageId && byClient.get(message.clientMessageId) === message) {
			byClient.delete(message.clientMessageId);
		}
		const id = String(message.id || '');
		if (id && !id.startsWith('pending:') && !id.startsWith('live:') && byStableId.get(id) === message) {
			byStableId.delete(id);
		}
	};

	const remember = message => {
		if (message.providerMessageId) byProvider.set(message.providerMessageId, message);
		if (message.clientMessageId) byClient.set(message.clientMessageId, message);
		const id = String(message.id || '');
		if (id && !id.startsWith('pending:') && !id.startsWith('live:')) {
			byStableId.set(id, message);
		}
		if (isPendingOptimistic(message)) pendingOptimistic.add(message);
		if (isFailedOutbound(message)) failedOutbound.add(message);
	};

	[
		...scopeMessagesToConversation(current, conversationId),
		...scopeMessagesToConversation(incoming, conversationId),
	].forEach((item, index) => {
		let existing =
			(item?.providerMessageId && byProvider.get(item.providerMessageId)) ||
			(item?.clientMessageId && byClient.get(item.clientMessageId)) ||
			null;
		const stableId = String(item?.id || '');
		if (
			!existing &&
			stableId &&
			!stableId.startsWith('pending:') &&
			!stableId.startsWith('live:')
		) {
			existing = byStableId.get(stableId) || null;
		}

		if (existing) {
			forget(existing);
			const merged = {
				...existing,
				...item,
				clientMessageId: item.clientMessageId || existing.clientMessageId,
				optimistic: Boolean(item.optimistic) && !item.providerMessageId,
				status: preferWhatsAppAckStatus(existing.status, item.status),
				providerTimestamp: existing.optimistic
					? existing.providerTimestamp || item.providerTimestamp
					: item.providerTimestamp || existing.providerTimestamp,
				created_at: existing.created_at || item.created_at,
				attachments: mergeAttachments(existing.attachments, item.attachments),
				reactions: item.reactions?.length ? item.reactions : existing.reactions,
				replyTo: item.replyTo || existing.replyTo,
			};
			remember(merged);
			return;
		}

		const optimisticTwin =
			item && !item.optimistic && isOutbound(item)
				? findOptimisticTwin(livePendingOptimistic(), item)
				: null;
		if (optimisticTwin) {
			forget(optimisticTwin);
			const merged = {
				...optimisticTwin,
				...item,
				id: item.id || optimisticTwin.id,
				clientMessageId: item.clientMessageId || optimisticTwin.clientMessageId,
				optimistic: false,
				status: preferWhatsAppAckStatus(optimisticTwin.status, item.status),
				providerTimestamp: optimisticTwin.providerTimestamp || item.providerTimestamp,
				created_at: optimisticTwin.created_at || item.created_at,
				attachments: mergeAttachments(optimisticTwin.attachments, item.attachments),
				reactions: item.reactions?.length ? item.reactions : optimisticTwin.reactions,
				replyTo: item.replyTo || optimisticTwin.replyTo,
			};
			remember(merged);
			return;
		}

		const liveFailed = [...failedOutbound].filter(message => {
			if (isRemembered(message)) return true;
			failedOutbound.delete(message);
			return false;
		});
		const failedTwin =
			liveFailed.length && item && !item.optimistic ? findFailedTwin(liveFailed, item) : null;
		if (failedTwin) {
			forget(failedTwin);
			failedOutbound.delete(failedTwin);
			const merged = {
				...failedTwin,
				...item,
				id: item.id || failedTwin.id,
				clientMessageId: item.clientMessageId || failedTwin.clientMessageId,
				optimistic: false,
				status: item.status || 'sent',
				sendError: undefined,
				sendErrorCode: undefined,
				attachments: mergeAttachments(failedTwin.attachments, item.attachments),
				replyTo: item.replyTo || failedTwin.replyTo,
			};
			remember(merged);
			return;
		}

		const confirmedTwin = isPendingOptimistic(item)
			? findConfirmedTwinForOptimistic(fullPool(), item)
			: null;
		if (confirmedTwin) {
			forget(confirmedTwin);
			const merged = {
				...confirmedTwin,
				...item,
				id: confirmedTwin.id,
				providerMessageId: confirmedTwin.providerMessageId || item.providerMessageId,
				clientMessageId: item.clientMessageId || confirmedTwin.clientMessageId,
				optimistic: false,
				status: preferWhatsAppAckStatus(confirmedTwin.status, item.status),
				providerTimestamp: item.providerTimestamp || confirmedTwin.providerTimestamp,
				created_at: item.created_at || confirmedTwin.created_at,
				attachments: mergeAttachments(item.attachments, confirmedTwin.attachments),
				reactions: confirmedTwin.reactions?.length ? confirmedTwin.reactions : item.reactions,
				replyTo: confirmedTwin.replyTo || item.replyTo,
			};
			remember(merged);
			return;
		}

		const hasIdentity =
			item?.providerMessageId ||
			item?.clientMessageId ||
			(stableId && !stableId.startsWith('pending:') && !stableId.startsWith('live:'));
		if (hasIdentity) {
			remember(item);
			return;
		}

		const orphan = {
			...item,
			__anonKey: `anon:${index}:${item?.providerTimestamp || item?.created_at || ''}:${item?.text || item?.type || ''}`,
		};
		orphans.push(orphan);
		orphanSet.add(orphan);
		if (isPendingOptimistic(orphan)) pendingOptimistic.add(orphan);
	});

	const deduped = new Set();
	const merged = [];
	for (const message of [
		...byProvider.values(),
		...byClient.values(),
		...byStableId.values(),
	]) {
		if (deduped.has(message)) continue;
		deduped.add(message);
		merged.push(message);
	}
	for (const orphan of orphans) {
		const { __anonKey, ...rest } = orphan;
		merged.push(rest);
	}

	return merged.sort(compareThreadMessages);
}

/** When our server stored the message (ms). 0 when unknown. */
function messageArrivalTime(message) {
	const value = message?.created_at ?? message?.createdAt;
	if (!value) return 0;
	const ms = value instanceof Date ? value.getTime() : Date.parse(value);
	return Number.isFinite(ms) ? ms : 0;
}

/**
 * Thread order. WhatsApp times are whole seconds, so two messages sent in the same second
 * tie; they are then ordered by when they reached us (stored to the millisecond), which is
 * the order they were sent in. The id (random) only breaks what is still tied after that.
 */
export function compareThreadMessages(a, b) {
	const difference = messageSortTime(a) - messageSortTime(b);
	if (difference) return difference;
	const arrivedA = messageArrivalTime(a);
	const arrivedB = messageArrivalTime(b);
	if (arrivedA && arrivedB && arrivedA !== arrivedB) return arrivedA - arrivedB;
	return String(a?.id || a?.providerMessageId || '').localeCompare(
		String(b?.id || b?.providerMessageId || ''),
	);
}

/** WhatsApp-style delivery ticks: pending → sent → delivered → read/played. */
export function messageDeliveryState(message, options = {}) {
	if (!message) return 'hidden';
	if (message.showReadReceipt === false) return 'hidden';
	if (message.optimistic || message.status === 'pending') return 'pending';
	if (message.status === 'failed') return 'failed';
	if (['read', 'played'].includes(message.status)) {
		if (options.selfChat) return 'delivered';
		return 'read';
	}
	if (message.status === 'delivered') return 'delivered';
	return 'sent';
}

export function isSelfChatConversation(conversation, account) {
	if (!conversation) return false;
	const title = String(conversationTitle(conversation) || '').trim();
	if (/^(you|me|أنت|انت|أنا|انا)$/i.test(title)) return true;
	const ownDigits = String(account?.phoneNumber || account?.wid || '').replace(/\D/g, '');
	if (ownDigits.length < 7) return false;
	const chatDigits = String(conversation.providerChatId || '')
		.split('@')[0]
		.split(':')[0]
		.replace(/\D/g, '');
	const phoneDigits = String(conversation.contact?.phoneNumber || '').replace(/\D/g, '');
	const samePhone = (left, right) =>
		left.length >= 7 &&
		right.length >= 7 &&
		(left === right || left.endsWith(right) || right.endsWith(left));
	return samePhone(ownDigits, chatDigits) || samePhone(ownDigits, phoneDigits);
}

export function messageMatchesAckTarget(message, payload = {}) {
	if (!message) return false;
	const ids = [
		payload.messageId,
		payload.providerMessageId,
		payload.clientMessageId,
		payload.id,
	]
		.map(value => String(value || '').trim())
		.filter(Boolean);
	if (!ids.length) return false;
	const own = [
		message.id,
		message.providerMessageId,
		message.clientMessageId,
	]
		.map(value => String(value || '').trim())
		.filter(Boolean);
	return own.some(id => ids.includes(id));
}

function isWeakConversationLabel(value, chatId, phone) {
	const n = String(value || '').trim();
	if (!n) return true;
	if (/^you$/i.test(n)) return false;
	const stripped = n.replace(
		/@(c\.us|s\.whatsapp\.net|g\.us|lid|hosted\.lid|newsletter)$/i,
		'',
	);
	const lidUser = String(chatId || '').includes('@')
		? String(chatId).split('@')[0]
		: '';
	const phoneDigits = String(phone || '').replace(/\D/g, '');
	if (phoneDigits && stripped.replace(/\D/g, '') === phoneDigits) return true;
	if (lidUser && (n === lidUser || stripped === lidUser)) return true;
	if (/^\+?\d[\d\s-]{6,32}$/.test(stripped) && !/[A-Za-z\u0600-\u06ff]/.test(stripped)) {
		return true;
	}
	return false;
}

export function formatWhatsAppPhone(phone) {
	const digits = String(phone || '').replace(/\D/g, '');
	if (digits.length < 8) return '';
	if (digits.startsWith('00')) return `+${digits.slice(2)}`;
	return `+${digits}`;
}

export function conversationAvatarUrl(conversation) {
	return String(
		conversation?.contact?.avatarUrl || conversation?.group?.avatarUrl || '',
	).trim();
}

export function inboxAvatarForWaId(conversations, waId) {
	const id = String(waId || '').trim();
	if (!id) return '';
	const digits = id.replace(/@.*$/, '').replace(/\D/g, '');
	const match = (conversations || []).find(item => {
		if (item?.type === 'group') return false;
		const contactId = String(item?.contact?.waId || item?.providerChatId || '');
		if (contactId === id) return true;
		return Boolean(digits) && contactId.replace(/@.*$/, '').replace(/\D/g, '') === digits;
	});
	return conversationAvatarUrl(match);
}

/**
 * One group member as a person: { title, phoneHint, avatarSrc }.
 * Newer groups list members by a hidden WhatsApp id (…@lid). Those digits are not a phone
 * number, so they are never shown as one: the number comes from the server (`phoneNumber`,
 * resolved through WhatsApp's LID map) or from the id itself when it is a real phone JID.
 * The name: the group's own name for them, else their chat in the inbox, else the number.
 */
export function describeGroupMember(participant, conversations, locale = 'en') {
	const waId = String(participant?.waId || '');
	const isLid = /@(hosted\.)?lid$/i.test(waId);
	const phoneHint =
		String(participant?.phoneNumber || '').replace(/\D/g, '') ||
		(isLid ? '' : waId.replace(/@.*$/, '').split(':')[0].replace(/\D/g, ''));
	const fromInbox = (conversations || []).find(item => {
		if (item?.type === 'group') return false;
		const contactId = String(item?.contact?.waId || item?.providerChatId || '');
		if (contactId && contactId === waId) return true;
		if (!phoneHint) return false;
		const digits = String(item?.contact?.phoneNumber || '').replace(/\D/g, '');
		return digits === phoneHint || contactId.replace(/@.*$/, '').replace(/\D/g, '') === phoneHint;
	});
	const title =
		String(participant?.displayName || '').trim() ||
		String(fromInbox?.contact?.name || '').trim() ||
		(fromInbox ? conversationTitle(fromInbox) : '') ||
		(phoneHint ? `+${phoneHint}` : '') ||
		(locale === 'ar' ? 'رقم مخفي' : 'Hidden number');
	const avatarSrc =
		(fromInbox ? conversationAvatarUrl(fromInbox) : '') ||
		String(participant?.avatarUrl || '').trim() ||
		(phoneHint ? inboxAvatarForWaId(conversations, `${phoneHint}@s.whatsapp.net`) : '') ||
		inboxAvatarForWaId(conversations, waId);
	return { title, phoneHint, avatarSrc };
}

export function isChannelConversation(conversation) {
	const chatId = String(conversation?.providerChatId || '').toLowerCase();
	const waId = String(conversation?.contact?.waId || '').toLowerCase();
	return chatId.endsWith('@newsletter') || waId.endsWith('@newsletter');
}

export function conversationTitle(conversation) {
	if (isEmailMemoAiConversation(conversation)) {
		const name = String(conversation?.contact?.name || '').trim();
		return name || 'AI Memo Emails';
	}
	const chatId = String(conversation?.providerChatId || '');
	const isGroup =
		conversation?.type === 'group' || chatId.endsWith('@g.us');
	const isChannel = isChannelConversation(conversation);
	const phone = String(conversation?.contact?.phoneNumber || '').trim();
	const contactName = String(conversation?.contact?.name || '').trim();
	const pushName = String(
		conversation?.contact?.pushName ||
			conversation?.contact?.pushname ||
			conversation?.contact?.notify ||
			'',
	).trim();
	const groupSubject = String(conversation?.group?.subject || '').trim();

	if (groupSubject && !isWeakConversationLabel(groupSubject, chatId, phone)) {
		return groupSubject;
	}
	if (isGroup) return 'Group';
	// WhatsApp order: saved contact → profile display name → phone.
	if (contactName && !isWeakConversationLabel(contactName, chatId, phone)) {
		return contactName;
	}
	if (pushName && !isWeakConversationLabel(pushName, chatId, phone)) {
		return pushName;
	}
	if (isChannel) return 'Channel';

	const phoneFromChat = chatId.match(/^(\d{8,15})@(c\.us|s\.whatsapp\.net)$/i);
	return (
		formatWhatsAppPhone(phone) ||
		formatWhatsAppPhone(phoneFromChat?.[1]) ||
		'Chat'
	);
}

export const EMAIL_MEMO_AI_CHAT_ID = 'email-memo-ai@so7ba.internal';

export function isEmailMemoAiConversation(conversation) {
	if (!conversation) return false;
	if (conversation.isEmailMemoAi) return true;
	return String(conversation.providerChatId || '') === EMAIL_MEMO_AI_CHAT_ID;
}

export function normalizeWhatsAppIdentity(value) {
	return String(value || '')
		.trim()
		.toLowerCase()
		.replace(/@(c\.us|s\.whatsapp\.net|g\.us|lid)$/i, '');
}

function conversationSortTime(conversation) {
	return new Date(
		conversation?.lastMessage?.providerTimestamp ||
			conversation?.lastMessageAt ||
			conversation?.created_at ||
			0,
	).getTime();
}

function conversationPinnedAtTime(conversation) {
	const raw = conversation?.pinnedAt;
	if (!raw) return 0;
	const time = new Date(raw).getTime();
	return Number.isFinite(time) ? time : 0;
}

/**
 * Pinned chats stay on top in stable pin order (most recently pinned first).
 * New messages must NOT reshuffle the pinned section — only unpinned chats
 * reorder by newest activity.
 */
export function sortConversationsByActivity(conversations = []) {
	return [...conversations].sort((a, b) => {
		const aAi = isEmailMemoAiConversation(a);
		const bAi = isEmailMemoAiConversation(b);
		if (aAi !== bAi) return aAi ? -1 : 1;
		const aPinned = Boolean(a?.isPinned);
		const bPinned = Boolean(b?.isPinned);
		if (aPinned !== bPinned) return aPinned ? -1 : 1;
		if (aPinned && bPinned) {
			const pinDiff = conversationPinnedAtTime(b) - conversationPinnedAtTime(a);
			if (pinDiff) return pinDiff;
			return String(a?.id).localeCompare(String(b?.id));
		}
		const difference = conversationSortTime(b) - conversationSortTime(a);
		if (difference) return difference;
		return String(a?.id).localeCompare(String(b?.id));
	});
}

export function updateConversationPreview(conversations = [], payload = {}) {
	const conversationId = payload?.conversationId;
	const preview = payload?.preview;
	if (!conversationId || !preview) return conversations;
	const hasRenderablePreview = isRenderableWhatsAppMessage(preview);

	let changed = false;
	let reorder = false;
	const next = conversations.map(conversation => {
		if (conversation.id !== conversationId) return conversation;

		const nextTimestamp = preview.providerTimestamp || payload.lastMessageAt;
		const currentTimestamp =
			conversation.lastMessage?.providerTimestamp || conversation.lastMessageAt;
		const nextTime = new Date(nextTimestamp || 0).getTime();
		const currentTime = new Date(currentTimestamp || 0).getTime();
		const isLatest =
			!Number.isFinite(currentTime) ||
			!currentTimestamp ||
			(Number.isFinite(nextTime) && nextTime >= currentTime);
		const unreadCount =
			isLatest && String(preview.direction || '').toLowerCase() === 'outbound'
				? 0
				: payload.unreadCount == null
					? conversation.unreadCount
					: Math.max(0, Number(payload.unreadCount) || 0);

		changed = true;
		if (isLatest && hasRenderablePreview) reorder = true;
		const sameLastMessage = Boolean(
			(preview.id && conversation.lastMessage?.id === preview.id) ||
				(preview.providerMessageId &&
					conversation.lastMessage?.providerMessageId === preview.providerMessageId) ||
				(preview.clientMessageId &&
					conversation.lastMessage?.clientMessageId === preview.clientMessageId),
		);
		const mergedReactions =
			preview.reactions != null
				? normalizeWhatsAppReactions(preview.reactions)
				: conversation.lastMessage?.reactions;
		const lastMessage =
			isLatest && hasRenderablePreview
				? sameLastMessage
					? {
							...conversation.lastMessage,
							...preview,
							status: preferWhatsAppAckStatus(
								conversation.lastMessage?.status,
								preview.status,
							),
							providerTimestamp:
								nextTimestamp || conversation.lastMessage?.providerTimestamp,
							...(preview.reactions != null ? { reactions: mergedReactions } : {}),
						}
					: {
							...preview,
							providerTimestamp:
								nextTimestamp || preview.providerTimestamp,
							...(preview.reactions != null ? { reactions: mergedReactions } : {}),
						}
				: sameLastMessage && conversation.lastMessage
					? {
							...conversation.lastMessage,
							status: preferWhatsAppAckStatus(conversation.lastMessage.status, preview.status),
							...(preview.reactions != null ? { reactions: mergedReactions } : {}),
						}
					: conversation.lastMessage;
		const reactionBumpAt = latestPeerReaction({
			reactions: preview.reactions != null ? mergedReactions : lastMessage?.reactions,
		})?.reactedAt;
		const reactionBumpTime = new Date(reactionBumpAt || 0).getTime();
		const shouldBumpForReaction =
			Number.isFinite(reactionBumpTime) &&
			reactionBumpTime > 0 &&
			(!Number.isFinite(currentTime) || reactionBumpTime >= currentTime);
		if (shouldBumpForReaction) reorder = true;
		return {
			...conversation,
			unreadCount,
			...(isLatest && hasRenderablePreview
				? {
						lastMessageAt:
							(shouldBumpForReaction && reactionBumpAt) ||
							nextTimestamp ||
							conversation.lastMessageAt,
						lastMessage,
					}
				: lastMessage !== conversation.lastMessage
					? {
							lastMessage,
							...(shouldBumpForReaction && reactionBumpAt
								? { lastMessageAt: reactionBumpAt }
								: {}),
						}
					: shouldBumpForReaction && reactionBumpAt
						? { lastMessageAt: reactionBumpAt }
						: {}),
		};
	});

	if (!changed) return conversations;
	return reorder ? sortConversationsByActivity(next) : next;
}

export function conversationUnreadCount(conversation) {
	return Math.max(0, Number(conversation?.unreadCount) || 0);
}

/** Normalize reaction rows from REST/socket/optimistic payloads. */
export function normalizeWhatsAppReactions(reactions) {
	if (!Array.isArray(reactions)) return [];
	const byActor = new Map();
	for (const reaction of reactions) {
		if (!reaction || typeof reaction !== 'object') continue;
		const actorKey = String(reaction.actorKey || reaction.actor_key || '').trim();
		const emoji = String(reaction.emoji || '').trim();
		if (!actorKey || !emoji) continue;
		byActor.set(actorKey, {
			id: reaction.id || `${actorKey}:${emoji}`,
			actorKey,
			emoji,
			reactedAt: reaction.reactedAt || reaction.reacted_at || reaction.timestamp || null,
			actorName: String(reaction.actorName || reaction.actor_name || '').trim() || null,
			actorPhone: String(reaction.actorPhone || reaction.actor_phone || '').trim() || null,
			actorAvatarUrl: reaction.actorAvatarUrl || reaction.actor_avatar_url || null,
		});
	}
	return [...byActor.values()];
}

/** Newest peer reaction (not from us) — drives WhatsApp-style inbox preview. */
export function latestPeerReaction(message) {
	const peers = normalizeWhatsAppReactions(message?.reactions).filter(
		reaction => reaction.actorKey !== 'me',
	);
	if (!peers.length) return null;
	return peers.reduce((best, reaction) => {
		const bestTime = new Date(best?.reactedAt || 0).getTime();
		const nextTime = new Date(reaction.reactedAt || 0).getTime();
		if (!Number.isFinite(bestTime)) return reaction;
		if (Number.isFinite(nextTime) && nextTime >= bestTime) return reaction;
		return best;
	}, peers[0]);
}

/** View-once media only opens on the phone; the server already withholds bytes and caption. */
export function isViewOnceMessage(message) {
	if (!message) return false;
	return message.isViewOnce === true || String(message.type || '').toLowerCase() === 'view_once';
}

/** Touch-first devices open the on-screen keyboard on focus, so pickers must not autofocus there. */
export function shouldAutoFocusTextEntry(win) {
	if (!win || typeof win.matchMedia !== 'function') return false;
	return !win.matchMedia('(hover: none), (pointer: coarse)').matches;
}

export function viewOnceMessageLabel(message, locale = 'en') {
	const ar = String(locale || 'en').toLowerCase().startsWith('ar');
	const type = String(message?.type || '').toLowerCase();
	if (type === 'image' || type === 'photo') return ar ? 'صورة للعرض مرة واحدة' : 'View once photo';
	if (type === 'video') return ar ? 'فيديو للعرض مرة واحدة' : 'View once video';
	if (['audio', 'ptt', 'voice'].includes(type)) {
		return ar ? 'رسالة صوتية للعرض مرة واحدة' : 'View once voice message';
	}
	return ar ? 'رسالة للعرض مرة واحدة' : 'View once message';
}

/** Second line under the view-once label: the recipient opens it on the phone; the sender never can. */
export function viewOnceMessageHint(message, locale = 'en') {
	const ar = String(locale || 'en').toLowerCase().startsWith('ar');
	if (message?.direction === 'outbound') {
		if (['read', 'played'].includes(message?.status)) return ar ? 'تم الفتح' : 'Opened';
		return ar ? 'يفتحها المستلم مرة واحدة فقط' : 'Only the recipient can open it, once';
	}
	return ar ? 'افتحها على هاتفك' : 'Open it on your phone';
}

/** Quoted view-once content (a reply's contextInfo copy) — wrapped or flagged on the media node. */
function isViewOnceQuotedContent(quoted) {
	if (!quoted || typeof quoted !== 'object') return false;
	const content = quoted.ephemeralMessage?.message || quoted;
	if (content.viewOnceMessage || content.viewOnceMessageV2 || content.viewOnceMessageV2Extension) {
		return true;
	}
	return ['imageMessage', 'videoMessage', 'audioMessage'].some(key => content[key]?.viewOnce === true);
}

export function conversationMessageTypeLabel(message, locale = 'en') {
	if (isViewOnceMessage(message)) return viewOnceMessageLabel(message, locale);
	const ar = String(locale || 'en').toLowerCase().startsWith('ar');
	const type = String(message?.type || '').toLowerCase();
	const labels = ar
		? {
				image: 'صورة',
				photo: 'صورة',
				video: 'فيديو',
				audio: 'رسالة صوتية',
				ptt: 'رسالة صوتية',
				voice: 'رسالة صوتية',
				location: 'موقع',
				live_location: 'موقع مباشر',
				document: 'مستند',
				sticker: 'ملصق',
				contact: 'جهة اتصال',
				contacts: 'جهات اتصال',
			}
		: {
				image: 'Photo',
				photo: 'Photo',
				video: 'Video',
				audio: 'Voice message',
				ptt: 'Voice message',
				voice: 'Voice message',
				location: 'Location',
				live_location: 'Live location',
				document: 'Document',
				sticker: 'Sticker',
				contact: 'Contact',
				contacts: 'Contacts',
			};
	if (labels[type]) return labels[type];
	const text = String(message?.text || '')
		.replace(/\s+/g, ' ')
		.trim();
	if (!text) return ar ? 'رسالة' : 'Message';
	return text.length > 40 ? `${text.slice(0, 37)}…` : text;
}

/**
 * WhatsApp chat-list line when someone reacted to the latest message.
 * Returns null when there is no peer reaction to surface.
 */
export function conversationReactionPreviewText(message, locale = 'en') {
	const peer = latestPeerReaction(message);
	if (!peer?.emoji) return null;
	const ar = String(locale || 'en').toLowerCase().startsWith('ar');
	const target = conversationMessageTypeLabel(message, locale);
	const outbound = String(message?.direction || '').toLowerCase() === 'outbound';
	if (ar) {
		return outbound
			? `تفاعل بـ ${peer.emoji} على ${target}`
			: `تفاعل بـ ${peer.emoji} مع «${target}»`;
	}
	return outbound
		? `Reacted ${peer.emoji} to your ${String(target).toLowerCase()}`
		: `Reacted ${peer.emoji} to «${target}»`;
}

/** A business message (buttons, list, template) an older server saved without its words: the server asks the phone for it. */
export function isWaitingForPhone(message) {
	return (
		String(message?.type || '').toLowerCase() === 'unsupported' &&
		!message?.raw?.unsupportedContent &&
		/(template|buttons|list|interactive)Message/.test(String(message?.text || ''))
	);
}

/** Inbox subtitle for a conversation row (reaction > deleted > text/media). */
export function conversationPreview(conversation, locale = 'en') {
	const message = conversation?.lastMessage;
	if (!message) return '';
	if (isDeletedWhatsAppMessage(message)) {
		return deletedWhatsAppMessageLabel(locale);
	}
	const reactionText = conversationReactionPreviewText(message, locale);
	if (reactionText) return reactionText;
	const ar = String(locale || 'en').toLowerCase().startsWith('ar');
	// "@188880363991152" shows as "@Muhammad", as in the thread (labels come with the message).
	const text = textWithMentionLabels(String(message.text || '').trim(), null, message.mentionLabels);
	const type = String(message.type || '').toLowerCase();
	const mediaTypes = new Set([
		'image',
		'photo',
		'video',
		'audio',
		'ptt',
		'voice',
		'location',
		'live_location',
		'document',
		'sticker',
		'contact',
		'contacts',
	]);
	if (isViewOnceMessage(message)) return viewOnceMessageLabel(message, locale);
	// its text holds the kinds of a message we cannot show; the list says so plainly
	if (type === 'notice' || (type === 'unsupported' && text.includes('messageHistoryNotice'))) {
		return ar ? 'اتشارك سجل الرسايل' : 'Message history shared';
	}
	if (isWaitingForPhone(message)) return ar ? 'رسالة من نشاط تجاري' : 'Business message';
	if (type === 'unsupported' && /placeholderMessage|richResponseMessage/.test(text)) return ar ? 'رسالة على الموبايل بس' : 'Message on your phone only';
	if (type === 'unsupported') return ar ? '⚠ رسالة مش مدعومة' : '⚠ Unsupported message';
	const mediaLabel = mediaTypes.has(type)
		? conversationMessageTypeLabel(message, locale)
		: '';
	// bold marks of a Meta AI reply are not shown in the chat list
	const preview = text.replace(/\*\*(?=\S)(.+?)\*\*/g, '$1') || mediaLabel || '';
	if (!preview) return '';
	const shouldShowSender = message.direction === 'outbound' && !mediaLabel;
	if (!shouldShowSender) return preview;
	// The message keeps its own direction next to the label: without the isolate, "أنت: Can I pay?"
	// showed "?Can I pay" and "You: ممكن؟" showed "؟ممكن" (U+2068 first-strong isolate … U+2069).
	const isolated = `\u2068${preview}\u2069`;
	return ar ? `أنت: ${isolated}` : `You: ${isolated}`;
}

export function conversationPreviewShowsReaction(conversation, locale = 'en') {
	return Boolean(conversationReactionPreviewText(conversation?.lastMessage, locale));
}

/** Chip filters that can be applied to the already-loaded All inbox. */
export const WHATSAPP_INBOX_CHIP_FILTERS = new Set([
	'unread',
	'favorites',
	'important',
	'starred',
]);

/** Fake Chat stays hidden except for this local owner account. */
export const FAKE_CHAT_ADMIN_EMAIL = 'admin@gmail.com';

export function canShowFakeChat(email) {
	return String(email || '').trim().toLowerCase() === FAKE_CHAT_ADMIN_EMAIL;
}

export function isChannelsInboxFilter(filter) {
	return String(filter || '').toLowerCase() === 'channels';
}

/**
 * Client-side match for All / Unread / Favorites / Important chips.
 * Important uses hasImportantMessages (set when starring or after a background important fetch).
 */
export function conversationMatchesInboxFilter(conversation, filter = 'all', options = {}) {
	const normalized = String(filter || 'all').toLowerCase();
	if (!normalized || normalized === 'all') return true;
	if (normalized === 'unread') return conversationUnreadCount(conversation) > 0;
	if (normalized === 'favorites') return Boolean(conversation?.isFavorite);
	if (normalized === 'important' || normalized === 'starred') {
		if (conversation?.hasImportantMessages) return true;
		const messagesCache = options.messagesCache;
		if (!messagesCache || typeof messagesCache.get !== 'function' || !conversation?.id) {
			return false;
		}
		const main = messagesCache.get(conversation.id);
		if ((main?.items || []).some(item => item?.isStarred)) return true;
		const important = messagesCache.get(`${conversation.id}:important`);
		return (important?.items || []).length > 0;
	}
	return true;
}

export function seekRatio(clientX, left, width, isRtl = false) {
	if (!(width > 0)) return 0;
	const physicalRatio = (clientX - left) / width;
	return Math.min(1, Math.max(0, isRtl ? 1 - physicalRatio : physicalRatio));
}

export function relativeTime(dateStr, nowOrLocale = Date.now(), locale = 'en') {
	if (!dateStr) return '';
	const now = typeof nowOrLocale === 'number' ? nowOrLocale : Date.now();
	const language = typeof nowOrLocale === 'string' ? nowOrLocale : locale;
	const time = new Date(dateStr).getTime();
	if (!Number.isFinite(time)) return '';
	const diff = Math.max(0, now - time);
	const min = Math.floor(diff / 60000);
	if (min < 1) return language === 'ar' ? 'الآن' : 'now';
	if (min < 60) return language === 'ar' ? `${min} د` : `${min} min`;
	const hr = Math.floor(min / 60);
	if (hr < 24) return language === 'ar' ? `${hr} س` : `${hr} hr`;
	const day = Math.floor(hr / 24);
	if (day < 30) return language === 'ar' ? `${day} ي` : `${day}d`;
	const month = Math.floor(day / 30);
	if (month < 12) return language === 'ar' ? `${month} ش` : `${month} mo`;
	const year = Math.floor(day / 365);
	return language === 'ar' ? `${year} سنة` : `${year}y`;
}

const ARABIC_SCRIPT_RE = /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/g;
const LATIN_SCRIPT_RE = /[A-Za-z]/g;
const ARABIC_CHAR_RE = /[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff\ufb50-\ufdff\ufe70-\ufeff]/;
const LATIN_CHAR_RE = /[A-Za-z]/;

export const ARABIC_MESSAGE_FONT_FAMILY =
	'"Segoe UI", -apple-system, BlinkMacSystemFont, "SF Arabic", "Noto Sans Arabic", "Noto Naskh Arabic", Tahoma, Roboto, Arial, sans-serif';

export const DEFAULT_MESSAGE_FONT_FAMILY =
	'"Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, "Helvetica Neue", Helvetica, Arial, "Noto Sans", sans-serif';

export const WA_UI_FONT_FAMILY =
	'"Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, "Helvetica Neue", Helvetica, Arial, "Noto Sans", sans-serif';

/** First strong letter wins: Arabic → rtl, Latin → ltr. Skips digits/punctuation/space. */
export function firstStrongTextDirection(text) {
	const value = String(text || '');
	for (const ch of value) {
		if (ARABIC_CHAR_RE.test(ch)) return 'rtl';
		if (LATIN_CHAR_RE.test(ch)) return 'ltr';
	}
	return 'ltr';
}

/** Latin message that is not mostly Arabic — safe to offer an Arabic translation. */
export function isEnglishMessageText(text) {
	const value = String(text || '').trim();
	if (!value || !LATIN_CHAR_RE.test(value)) return false;
	return !isMostlyArabicText(value);
}

export function isMostlyArabicText(text) {
	const value = String(text || '');
	if (!value.trim()) return false;
	const arabic = (value.match(ARABIC_SCRIPT_RE) || []).length;
	if (!arabic) return false;
	const latin = (value.match(LATIN_SCRIPT_RE) || []).length;
	return arabic >= latin;
}

export function messageTextPresentation(text) {
	const value = String(text || '');
	// The face follows the script most of the text is in; the direction follows the first
	// letter, as in WhatsApp, so "Done ✅ اتبعت" starts with "Done" on the left.
	const isArabic = isMostlyArabicText(value);
	const dir = firstStrongTextDirection(value);
	const arabicStyle = {
		fontFamily: ARABIC_MESSAGE_FONT_FAMILY,
		fontWeight: 400,
		fontFeatureSettings: 'normal',
		letterSpacing: 'normal',
		lineHeight: '19px',
		direction: dir,
		unicodeBidi: 'plaintext',
		textAlign: 'start',
		overflowWrap: 'break-word',
		wordBreak: 'normal',
		wordWrap: 'break-word',
		hyphens: 'none',
		whiteSpace: 'pre-wrap',
	};
	const englishStyle = {
		direction: dir,
		textAlign: 'start',
		unicodeBidi: 'plaintext',
		overflowWrap: 'break-word',
		wordBreak: 'normal',
		wordWrap: 'break-word',
		hyphens: 'none',
		whiteSpace: 'pre-wrap',
		fontFamily: DEFAULT_MESSAGE_FONT_FAMILY,
		fontWeight: 400,
		letterSpacing: 'normal',
		fontFeatureSettings: 'normal',
		lineHeight: '19px',
	};
	if (isArabic) {
		return {
			dir,
			lang: 'ar',
			isArabic: true,
			className: 'wa-message-text--ar',
			style: arabicStyle,
		};
	}
	return {
		dir,
		lang: 'en',
		isArabic: false,
		className: 'wa-message-text--en',
		style: englishStyle,
	};
}

/**
 * Detect Markdown that WhatsApp native formatting does not cover
 * (headings, fenced code, **bold**, [links](url)\u2026).
 * Numbered lists ("1. "), bullet lists ("- ", "* ") and quotes ("> ") are WhatsApp's own
 * formatting: they stay on the WhatsApp path, which shows them as typed (numbers included) in
 * the line's own direction and reads *x* as bold. Sending them to Markdown dropped the numbers,
 * turned *x* into italics and laid Arabic list items out left-to-right.
 */
export function looksLikeMarkdown(text) {
	const value = String(text || '')
		.replace(/^\uFEFF/, '')
		.replace(/[\u200B-\u200D\uFEFF]/g, '')
		.replace(/\r\n/g, '\n');
	if (!value.trim()) return false;
	if (/(^|\n)\s{0,3}#{1,6}\s+\S/.test(value)) return true;
	if (/(^|\n)\s*```/.test(value)) return true;
	if (/\*\*[^*\n][\s\S]*?\*\*/.test(value)) return true;
	if (/\[[^\]]+\]\([^)\s]+\)/.test(value)) return true;
	if (/`[^`\n]+`/.test(value) && /\n/.test(value)) return true;
	return false;
}

/**
 * WhatsApp-style inline formatting: *bold* _italic_ ~strike~ `code`
 * (also accepts **bold**). Nested markers are left as plain text.
 * Like WhatsApp, a marker only counts at a word edge: `read_all_orders` and `2*3*4` stay as typed.
 */
export function parseWhatsAppBold(text) {
	const value = String(text || '');
	if (!value) return [{ text: '', bold: false, italic: false, strike: false, code: false }];
	const pattern =
		/`([^`\n]+)`|(?<![\p{L}\p{N}*])\*{1,2}(?=\S)([\s\S]*?\S)\*{1,2}(?![\p{L}\p{N}])|(?<![\p{L}\p{N}_])_(?=\S)([\s\S]*?\S)_(?![\p{L}\p{N}])|(?<![\p{L}\p{N}~])~(?=\S)([\s\S]*?\S)~(?![\p{L}\p{N}])/gu;
	const parts = [];
	let cursor = 0;
	let match;
	while ((match = pattern.exec(value)) !== null) {
		if (match.index > cursor) {
			parts.push({
				text: value.slice(cursor, match.index),
				bold: false,
				italic: false,
				strike: false,
				code: false,
			});
		}
		if (match[1] != null) {
			parts.push({ text: match[1], bold: false, italic: false, strike: false, code: true });
		} else if (match[2] != null) {
			parts.push({ text: match[2], bold: true, italic: false, strike: false, code: false });
		} else if (match[3] != null) {
			parts.push({ text: match[3], bold: false, italic: true, strike: false, code: false });
		} else if (match[4] != null) {
			parts.push({ text: match[4], bold: false, italic: false, strike: true, code: false });
		}
		cursor = match.index + match[0].length;
	}
	if (cursor < value.length) {
		parts.push({
			text: value.slice(cursor),
			bold: false,
			italic: false,
			strike: false,
			code: false,
		});
	}
	return parts.length
		? parts
		: [{ text: value, bold: false, italic: false, strike: false, code: false }];
}

/** Race a promise against a timeout; rejects if the deadline is exceeded. */
export function withAsyncTimeout(promise, timeoutMs, label = 'Operation') {
	const ms = Math.max(1, Number(timeoutMs) || 1);
	return new Promise((resolve, reject) => {
		const timer = setTimeout(() => {
			reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s`));
		}, ms);
		Promise.resolve(promise)
			.then(value => {
				clearTimeout(timer);
				resolve(value);
			})
			.catch(error => {
				clearTimeout(timer);
				reject(error);
			});
	});
}

/** Compress large images before upload while keeping the 25MB hard cap elsewhere. */
export async function compressImageForWhatsApp(file, options = {}) {
	if (!file || !String(file.type || '').startsWith('image/')) return file;
	if (String(file.type || '').includes('gif')) return file;
	const maxEdge = Number(options.maxEdge) || 1920;
	const quality = Number(options.quality) || 0.82;
	const minBytesToCompress = Number(options.minBytes) || 350 * 1024;
	const decodeTimeoutMs = Number(options.decodeTimeoutMs) || 12_000;
	if (file.size < minBytesToCompress) return file;
	if (typeof createImageBitmap !== 'function' || typeof OffscreenCanvas === 'undefined') {
		return file;
	}
	try {
		const bitmap = await withAsyncTimeout(
			createImageBitmap(file),
			decodeTimeoutMs,
			'Image decode',
		);
		const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
		const width = Math.max(1, Math.round(bitmap.width * scale));
		const height = Math.max(1, Math.round(bitmap.height * scale));
		const canvas = new OffscreenCanvas(width, height);
		const ctx = canvas.getContext('2d');
		if (!ctx) {
			bitmap.close?.();
			return file;
		}
		ctx.drawImage(bitmap, 0, 0, width, height);
		bitmap.close?.();
		const blob = await withAsyncTimeout(
			canvas.convertToBlob({ type: 'image/jpeg', quality }),
			decodeTimeoutMs,
			'Image encode',
		);
		if (!blob || blob.size >= file.size) return file;
		const name = String(file.name || 'image.jpg').replace(/\.\w+$/, '.jpg');
		return new File([blob], name, { type: 'image/jpeg', lastModified: Date.now() });
	} catch {
		return file;
	}
}

const MESSAGE_URL_PATTERN =
	/(?:https?:\/\/|www\.)[^\s<>"']+|(?:(?:m\.|www\.)?(?:facebook|instagram|youtube|tiktok|twitter|x)\.com|fb\.watch|youtu\.be)\/[^\s<>"']+/gi;
const TRAILING_URL_PUNCTUATION = /[),.!?;:\]}]+$/;
const MESSAGE_MENTION_PATTERN = /@\d{8,32}\b/g;
const MESSAGE_EMOJI_PATTERN =
	/\p{Extended_Pictographic}(?:\uFE0F|\u20E3)?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\u20E3)?)*/gu;

export function normalizeHttpUrl(value) {
	const trimmed = String(value || '').trim();
	if (!trimmed) return '';
	if (/^https?:\/\//i.test(trimmed)) return trimmed;
	if (trimmed.startsWith('//')) return `https:${trimmed}`;
	return `https://${trimmed.replace(/^\/+/, '')}`;
}

function pushTextWithEmojis(segments, text) {
	const value = String(text || '');
	if (!value) return;
	MESSAGE_EMOJI_PATTERN.lastIndex = 0;
	let cursor = 0;
	let match;
	while ((match = MESSAGE_EMOJI_PATTERN.exec(value)) !== null) {
		if (match.index > cursor) {
			segments.push({ type: 'text', text: value.slice(cursor, match.index) });
		}
		segments.push({ type: 'emoji', text: match[0] });
		cursor = match.index + match[0].length;
	}
	if (cursor < value.length) {
		segments.push({ type: 'text', text: value.slice(cursor) });
	}
}

function pushTextWithMentions(segments, text) {
	const value = String(text || '');
	if (!value) return;
	MESSAGE_MENTION_PATTERN.lastIndex = 0;
	let cursor = 0;
	let match;
	while ((match = MESSAGE_MENTION_PATTERN.exec(value)) !== null) {
		if (match.index > cursor) {
			pushTextWithEmojis(segments, value.slice(cursor, match.index));
		}
		segments.push({ type: 'mention', text: match[0] });
		cursor = match.index + match[0].length;
	}
	if (cursor < value.length) {
		pushTextWithEmojis(segments, value.slice(cursor));
	}
}

export function whatsAppIdDigits(value) {
	return String(value || '')
		.replace(/^@/, '')
		.replace(/@.*$/, '')
		.replace(/\D/g, '');
}

function isWeakMentionLabel(value, waId, phone) {
	const n = String(value || '').trim();
	if (!n) return true;
	const digits = whatsAppIdDigits(n);
	const idDigits = whatsAppIdDigits(waId);
	const phoneDigits = String(phone || '').replace(/\D/g, '');
	if (idDigits && digits === idDigits) return true;
	if (phoneDigits && digits === phoneDigits && /^\+?\d[\d\s-]*$/.test(n)) return true;
	return /^\d{8,32}$/.test(n);
}

function rememberMentionIdentity(directory, waId, name, phone) {
	const digits = whatsAppIdDigits(waId);
	if (!digits) return;
	const current = directory.get(digits) || { name: '', phone: '' };
	if (!current.name && name && !isWeakMentionLabel(name, waId, phone)) {
		current.name = String(name).trim();
	}
	const phoneDigits = String(phone || '').replace(/\D/g, '');
	if (
		!current.phone &&
		phoneDigits &&
		phoneDigits !== digits &&
		phoneDigits.length >= 8 &&
		phoneDigits.length <= 15
	) {
		current.phone = phoneDigits;
	}
	directory.set(digits, current);
}

export function mentionedJidsFromRaw(raw) {
	const info =
		raw?.message?.extendedTextMessage?.contextInfo ||
		raw?.message?.imageMessage?.contextInfo ||
		raw?.message?.videoMessage?.contextInfo ||
		raw?.extendedTextMessage?.contextInfo ||
		raw?.contextInfo ||
		{};
	return Array.isArray(info.mentionedJid) ? info.mentionedJid.filter(Boolean) : [];
}

export function buildWhatsAppMentionDirectory({
	conversations = [],
	messages = [],
	participants = [],
	mentionLabels = {},
} = {}) {
	const directory = new Map();
	for (const [id, label] of Object.entries(mentionLabels || {})) {
		rememberMentionIdentity(directory, id, label, '');
	}
	for (const conversation of conversations) {
		rememberMentionIdentity(
			directory,
			conversation?.contact?.waId || conversation?.providerChatId,
			conversation?.contact?.name,
			conversation?.contact?.phoneNumber,
		);
		for (const participant of conversation?.group?.participants || []) {
			rememberMentionIdentity(directory, participant?.waId, participant?.displayName, '');
		}
	}
	for (const participant of participants) {
		rememberMentionIdentity(directory, participant?.waId, participant?.displayName, '');
	}
	for (const message of messages) {
		const sender = groupSenderIdentity(message);
		rememberMentionIdentity(
			directory,
			message?.senderWaId || sender.key,
			sender.name,
			'',
		);
		for (const [id, label] of Object.entries(message?.mentionLabels || {})) {
			rememberMentionIdentity(directory, id, label, '');
		}
		for (const jid of mentionedJidsFromRaw(message?.raw)) {
			rememberMentionIdentity(directory, jid, '', '');
		}
	}
	return directory;
}

/** The `@query` being typed at the caret, or null when the caret is not in one. */
export function findComposerMentionQuery(text, caret) {
	const value = String(text || '');
	const end = Math.max(0, Math.min(Number(caret) || 0, value.length));
	const start = value.lastIndexOf('@', end - 1);
	if (start < 0) return null;
	if (start > 0 && !/\s/.test(value[start - 1])) return null;
	const query = value.slice(start + 1, end);
	if (query.length > 40 || /[\r\n]/.test(query) || /^\s/.test(query) || /\s{2}/.test(query)) {
		return null;
	}
	return { start, end, query };
}

/** Group members the composer can @mention, best-known name first. */
export function buildComposerMentionCandidates({ participants = [], directory, selfPhone = '' } = {}) {
	const selfDigits = String(selfPhone || '').replace(/\D/g, '');
	const seen = new Set();
	const result = [];
	for (const participant of participants || []) {
		const waId = String(participant?.waId || '').trim();
		const digits = whatsAppIdDigits(waId.split(':')[0]);
		if (!waId || !digits || seen.has(digits)) continue;
		const isLid = /@lid$/i.test(waId);
		const hit = directory instanceof Map ? directory.get(digits) : null;
		const phone = String(hit?.phone || (isLid ? '' : digits)).replace(/\D/g, '');
		if (selfDigits && (digits === selfDigits || phone === selfDigits)) continue;
		seen.add(digits);
		const ownName = isWeakMentionLabel(participant?.displayName, waId, phone)
			? ''
			: String(participant.displayName).trim();
		const name = ownName || hit?.name || '';
		result.push({
			waId,
			digits,
			name,
			phone,
			label: name || (phone ? formatWhatsAppPhone(phone) : digits),
			isAdmin: Boolean(participant?.isAdmin || participant?.isSuperAdmin),
		});
	}
	return result.sort((a, b) => {
		if (Boolean(a.name) !== Boolean(b.name)) return a.name ? -1 : 1;
		return a.label.localeCompare(b.label);
	});
}

export function filterComposerMentionCandidates(candidates, query, limit = 50) {
	const needle = String(query || '').trim().toLowerCase();
	const needleDigits = needle.replace(/\D/g, '');
	const list = (candidates || []).filter(candidate => {
		if (!needle) return true;
		if (candidate.label.toLowerCase().includes(needle)) return true;
		if (candidate.name && candidate.name.toLowerCase().includes(needle)) return true;
		return Boolean(needleDigits) && String(candidate.phone || candidate.digits).includes(needleDigits);
	});
	return list.slice(0, limit);
}

/**
 * Swap readable `@Name` tokens picked in the composer for the `@<digits>` form
 * WhatsApp needs, and return the matching member JIDs.
 */
export function encodeComposerMentions(text, picked = []) {
	let value = String(text || '');
	const mentions = [];
	const ordered = [...(picked || [])]
		.filter(item => item?.label && item?.waId)
		.sort((a, b) => b.label.length - a.label.length);
	for (const item of ordered) {
		const token = `@${item.label}`;
		if (!value.includes(token)) continue;
		const digits = whatsAppIdDigits(String(item.waId).split(':')[0]);
		if (!digits) continue;
		value = value.split(token).join(`@${digits}`);
		if (!mentions.includes(item.waId)) mentions.push(item.waId);
	}
	return { text: value, mentions };
}

/**
 * The text as it reads on screen, mentions shown as names: what the direction must follow.
 * "@99887766554433 هشوفها" is drawn as "@Ahmed هشوفها", which starts in English.
 */
export function textWithMentionLabels(text, directory, mentionLabels) {
	const value = String(text || '');
	if (!value.includes('@')) return value;
	return value.replace(MESSAGE_MENTION_PATTERN, match => resolveWhatsAppMentionLabel(match, directory, mentionLabels));
}

export function resolveWhatsAppMentionLabel(mentionText, directory, mentionLabels) {
	const digits = whatsAppIdDigits(mentionText);
	const override =
		mentionLabels?.[digits] ||
		mentionLabels?.[mentionText] ||
		mentionLabels?.[String(mentionText || '').replace(/^@/, '')];
	if (override && !isWeakMentionLabel(override, mentionText)) {
		const label = String(override).trim();
		return label.startsWith('@') ? label : `@${label}`;
	}
	const hit = directory instanceof Map ? directory.get(digits) : directory?.[digits];
	if (hit?.name) return `@${hit.name}`;
	if (hit?.phone) return `@${formatWhatsAppPhone(hit.phone)}`;
	return String(mentionText || '').startsWith('@')
		? String(mentionText)
		: `@${mentionText || ''}`;
}

export function messageTextSegments(text) {
	const value = String(text || '');
	const segments = [];
	let cursor = 0;
	let match;
	MESSAGE_URL_PATTERN.lastIndex = 0;

	while ((match = MESSAGE_URL_PATTERN.exec(value)) !== null) {
		if (match.index > cursor) {
			pushTextWithMentions(segments, value.slice(cursor, match.index));
		}
		const raw = match[0];
		const trailing = raw.match(TRAILING_URL_PUNCTUATION)?.[0] || '';
		const linkText = trailing ? raw.slice(0, -trailing.length) : raw;
		if (linkText) {
			segments.push({
				type: 'link',
				text: linkText,
				href: normalizeHttpUrl(linkText),
			});
		}
		if (trailing) pushTextWithMentions(segments, trailing);
		cursor = match.index + raw.length;
	}
	if (cursor < value.length) {
		pushTextWithMentions(segments, value.slice(cursor));
	}
	return segments.length ? segments : [{ type: 'text', text: value }];
}

export function firstMessageLink(text) {
	const link = messageTextSegments(text).find(segment => segment.type === 'link');
	if (!link) return null;
	try {
		const parsed = new URL(link.href);
		return {
			href: parsed.href,
			hostname: parsed.hostname.replace(/^www\./i, ''),
			displayUrl: `${parsed.hostname}${parsed.pathname === '/' ? '' : parsed.pathname}${parsed.search}`,
		};
	} catch {
		return null;
	}
}

/**
 * Hosts whose videos the downloader can handle, mapped to the label we show.
 *
 * Kept as host suffixes rather than a regex so `evil-tiktok.com` cannot pass as
 * TikTok — matching is on a full label boundary.
 */
const SOCIAL_VIDEO_HOSTS = [
	{ suffix: 'tiktok.com', platform: 'tiktok' },
	{ suffix: 'instagram.com', platform: 'instagram' },
	{ suffix: 'instagr.am', platform: 'instagram' },
	{ suffix: 'facebook.com', platform: 'facebook' },
	{ suffix: 'fb.watch', platform: 'facebook' },
	{ suffix: 'fb.com', platform: 'facebook' },
];

/**
 * Prefilled name for a library item, so the save dialog is never blank.
 *
 * Prefers the original file name because that is what the user recognises; falls
 * back to a media label plus the message time, which stays unique enough to tell two
 * saves of the same kind apart in a folder listing.
 */
export function defaultLibraryItemTitle({
	fileName = '',
	type = '',
	timestamp = null,
	locale = 'en',
} = {}) {
	const ar = locale === 'ar';
	const base = String(fileName || '')
		.split(/[\\/]/)
		.pop()
		.replace(/\.[a-z0-9]{1,6}$/i, '')
		.trim();
	if (base) return base.slice(0, 120);

	const kind = String(type || '').toLowerCase();
	const label = ['ptt', 'voice'].includes(kind)
		? ar
			? 'رسالة صوتية'
			: 'Voice note'
		: kind === 'audio'
			? ar
				? 'مقطع صوتي'
				: 'Audio'
			: kind === 'video'
				? ar
					? 'فيديو'
					: 'Video'
				: kind === 'image'
					? ar
						? 'صورة'
						: 'Image'
					: ar
						? 'ملف'
						: 'File';

	const date = timestamp ? new Date(timestamp) : null;
	if (!date || Number.isNaN(date.getTime())) return label;
	const stamp = date.toLocaleString(ar ? 'ar' : 'en', {
		day: '2-digit',
		month: 'short',
		hour: '2-digit',
		minute: '2-digit',
	});
	return `${label} — ${stamp}`;
}

export function socialVideoPlatform(href) {
	let hostname = '';
	try {
		const parsed = new URL(String(href || ''));
		if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
		hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
	} catch {
		return null;
	}
	const match = SOCIAL_VIDEO_HOSTS.find(
		entry => hostname === entry.suffix || hostname.endsWith(`.${entry.suffix}`),
	);
	return match ? match.platform : null;
}

/**
 * First downloadable social video link in a message, or `null`.
 *
 * Reuses `messageTextSegments` so detection matches exactly what is rendered as a
 * link — a second URL regex would inevitably drift from it.
 */
export function firstSocialVideoLink(text) {
	for (const segment of messageTextSegments(text)) {
		if (segment.type !== 'link') continue;
		const platform = socialVideoPlatform(segment.href);
		if (platform) return { href: segment.href, platform };
	}
	return null;
}

export function textWithoutFirstLink(text) {
	const segments = messageTextSegments(text);
	let skipped = false;
	return segments
		.map(segment => {
			if (!skipped && segment.type === 'link') {
				skipped = true;
				return '';
			}
			return segment.text || '';
		})
		.join('')
		.replace(/[ \t]{2,}/g, ' ')
		.replace(/[ \t]+\n/g, '\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim();
}

/** Build an in-app iframe embed for Facebook/IG/YouTube/TikTok links when possible. */
export function getStoryMediaEmbed(rawUrl) {
	const href = normalizeHttpUrl(rawUrl);
	if (!href) return null;
	let parsed;
	try {
		parsed = new URL(href);
	} catch {
		return null;
	}
	const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();
	const path = parsed.pathname || '';
	const search = parsed.searchParams;
	const encoded = encodeURIComponent(href);

	if (host === 'youtu.be') {
		const id = path.replace(/^\//, '').split('/')[0];
		if (!id) return null;
		return {
			kind: 'youtube',
			openUrl: href,
			embedUrl: `https://www.youtube.com/embed/${id}?autoplay=1&rel=0`,
		};
	}
	if (host === 'youtube.com' || host === 'm.youtube.com') {
		const id =
			search.get('v') || path.match(/\/(?:embed|shorts|live)\/([^/?#]+)/)?.[1];
		if (!id) return null;
		return {
			kind: 'youtube',
			openUrl: href,
			embedUrl: `https://www.youtube.com/embed/${id}?autoplay=1&rel=0`,
		};
	}

	if (
		host === 'facebook.com' ||
		host === 'm.facebook.com' ||
		host === 'fb.com' ||
		host === 'fb.watch'
	) {
		const haystack = `${path}${parsed.search}`;
		const isVideoLike =
			host === 'fb.watch' ||
			/\/(share\/[vr]|reel\/?|reels\/|watch|videos\/|video\.php)/i.test(haystack);
		if (isVideoLike || /\/share\//i.test(path)) {
			return {
				kind: 'facebook-video',
				openUrl: href,
				embedUrl: `https://www.facebook.com/plugins/video.php?href=${encoded}&show_text=false&width=476&height=720&allowfullscreen=true`,
			};
		}
		return {
			kind: 'facebook-post',
			openUrl: href,
			embedUrl: `https://www.facebook.com/plugins/post.php?href=${encoded}&show_text=true&width=500`,
		};
	}

	if (host === 'instagram.com') {
		const match = path.match(/\/(p|reel|reels|tv)\/([^/?#]+)/i);
		if (!match) return null;
		const kind = match[1].toLowerCase() === 'reels' ? 'reel' : match[1].toLowerCase();
		return {
			kind: 'instagram',
			openUrl: href,
			embedUrl: `https://www.instagram.com/${kind}/${match[2]}/embed`,
		};
	}

	if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
		const match = path.match(/\/video\/(\d+)/);
		if (!match) return null;
		return {
			kind: 'tiktok',
			openUrl: href,
			embedUrl: `https://www.tiktok.com/embed/v2/${match[1]}`,
		};
	}

	return null;
}

const DISPLAYABLE_MEDIA_TYPES = new Set([
	'image',
	'sticker',
	'video',
	'audio',
	'ptt',
	'voice',
	'document',
	'location',
	'live_location',
	'contact',
	'contacts',
	'contactsArray',
	'vcard',
]);

const INVISIBLE_MESSAGE_CHARS_RE = /[\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u206F\uFEFF\u00AD]/g;

export function visibleMessageText(value) {
	return String(value || '').replace(INVISIBLE_MESSAGE_CHARS_RE, '').trim();
}

function hasRenderableAttachment(attachment) {
	if (!attachment || typeof attachment !== 'object') return false;
	return Boolean(
		attachment.id ||
			attachment.url ||
			attachment.key ||
			attachment.providerMediaId ||
			attachment.previewDataUrl,
	);
}

function jpegThumbnailToDataUrl(thumb) {
	if (thumb == null) return null;
	if (typeof thumb === 'string' && thumb.length) {
		if (thumb.startsWith('data:')) return thumb;
		return `data:image/jpeg;base64,${thumb}`;
	}
	return null;
}

function toLocationCoord(value) {
	const n = Number(value);
	return Number.isFinite(n) ? n : null;
}

function locationPayloadFromNode(node, isLive = false) {
	if (!node || typeof node !== 'object') return null;
	const latitude = toLocationCoord(node.degreesLatitude ?? node.latitude ?? node.lat);
	const longitude = toLocationCoord(node.degreesLongitude ?? node.longitude ?? node.lng ?? node.lon);
	if (latitude == null || longitude == null) return null;
	return {
		latitude,
		longitude,
		name: String(node.name || node.caption || node.loc || '').trim() || null,
		address: String(node.address || '').trim() || null,
		comment: String(node.comment || '').trim() || null,
		url: String(node.url || '').trim() || null,
		isLive: Boolean(isLive || node.isLive),
		previewDataUrl: node.previewDataUrl || jpegThumbnailToDataUrl(node.jpegThumbnail),
	};
}

function locationFromMapsUrl(value) {
	const text = String(value || '');
	if (!text) return null;
	const at = text.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
	if (at) {
		const latitude = toLocationCoord(at[1]);
		const longitude = toLocationCoord(at[2]);
		if (latitude != null && longitude != null) return { latitude, longitude, url: text.match(/https?:\/\/\S+/i)?.[0] || null };
	}
	const query = text.match(/[?&](?:q|query|ll|center)=(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/i);
	if (query) {
		const latitude = toLocationCoord(query[1]);
		const longitude = toLocationCoord(query[2]);
		if (latitude != null && longitude != null) return { latitude, longitude, url: text.match(/https?:\/\/\S+/i)?.[0] || null };
	}
	const maps = text.match(/https?:\/\/(?:www\.)?(?:google\.com\/maps|maps\.google\.com|maps\.app\.goo\.gl|goo\.gl\/maps)\S*/i);
	if (maps) return { url: maps[0] };
	return null;
}

function isNativeWhatsAppLocationType(message) {
	const type = String(message?.type || '').toLowerCase();
	return type === 'location' || type === 'live_location' || type === 'livelocation';
}

export function isWhatsAppLocationMessage(message) {
	if (isNativeWhatsAppLocationType(message)) return true;
	// Real pin / live payloads only — never a maps URL inside ordinary chat text.
	return Boolean(whatsAppLocationFromMessage(message));
}

export function whatsAppLocationFromMessage(message) {
	if (!message || typeof message !== 'object') return null;
	const direct = locationPayloadFromNode(message.location, Boolean(message.location?.isLive));
	if (direct) return direct;
	const content = baileysContentFromRaw(message.raw);
	if (content?.liveLocationMessage) {
		const live = locationPayloadFromNode(content.liveLocationMessage, true);
		if (live) return live;
	}
	if (content?.locationMessage) {
		const pinned = locationPayloadFromNode(content.locationMessage, false);
		if (pinned) return pinned;
	}
	const fromRaw = locationPayloadFromNode(
		message.raw,
		String(message.type || '').toLowerCase() === 'live_location',
	);
	if (fromRaw) return fromRaw;
	const stored = locationPayloadFromNode(
		message.raw?.location,
		Boolean(message.raw?.location?.isLive),
	);
	if (stored) return stored;
	// WhatsApp keeps goo.gl / maps.app links as normal linked text. Only use a
	// maps-URL fallback when the message is already a native location type.
	if (!isNativeWhatsAppLocationType(message)) return null;
	return locationFromMapsUrl(
		message.location?.url || message.raw?.url || message.text || '',
	);
}

export function whatsAppLocationHref(message, location = null) {
	const loc = location || whatsAppLocationFromMessage(message);
	if (loc?.url && /^https?:\/\//i.test(String(loc.url))) return String(loc.url);
	const latitude = toLocationCoord(loc?.latitude);
	const longitude = toLocationCoord(loc?.longitude);
	if (latitude != null && longitude != null) {
		return `https://www.google.com/maps?q=${encodeURIComponent(`${latitude},${longitude}`)}`;
	}
	const fromText = locationFromMapsUrl(message?.text || '');
	if (fromText?.url) return fromText.url;
	if (fromText?.latitude != null && fromText?.longitude != null) {
		return `https://www.google.com/maps?q=${encodeURIComponent(`${fromText.latitude},${fromText.longitude}`)}`;
	}
	return null;
}

export function isRenderableWhatsAppMessage(message) {
	// an album announcement stored before the server skipped them: its pictures are their own messages
	if (String(message?.type || '').toLowerCase() === 'unsupported' && String(message?.text || '').trim() === 'albumMessage') return false;
	if (!message) return false;
	const deleted = isDeletedWhatsAppMessage(message);
	if (deleted) return true;
	if (isViewOnceMessage(message)) return true;
	if (visibleMessageText(message.text)) return true;
	if (isWhatsAppLocationMessage(message)) return true;
	if (
		Array.isArray(message.attachments) &&
		message.attachments.some(hasRenderableAttachment)
	) {
		return true;
	}
	return DISPLAYABLE_MEDIA_TYPES.has(String(message.type || '').toLowerCase());
}

/** Local pending bubble shown instantly while media upload/send runs. */
export function buildOptimisticMediaMessage({
	conversationId = null,
	clientMessageId,
	type,
	file,
	previewUrl = null,
	caption = '',
	replySnapshot = null,
} = {}) {
	const now = new Date().toISOString();
	const mediaType = String(type || 'document').toLowerCase();
	return {
		id: `pending:${clientMessageId}`,
		conversationId,
		clientMessageId,
		type: mediaType,
		text: caption || '',
		direction: 'outbound',
		status: 'pending',
		providerTimestamp: now,
		created_at: now,
		optimistic: true,
		quotedProviderMessageId: replySnapshot?.providerMessageId || null,
		replyTo: replySnapshot || null,
		attachments: [
			{
				id: `pending-att:${clientMessageId}`,
				// Stays on the attachment after the server confirms it (mergeAttachments keeps old
				// fields), so the tile keeps its React key and does not remount (the send "flash").
				clientKey: `att:${clientMessageId}`,
				type: mediaType,
				mimeType: file?.type || '',
				fileName: file?.name || 'voice.webm',
				sizeBytes: file?.size || 0,
				url: previewUrl || null,
				// Images/stickers read previewDataUrl immediately in MediaAttachment.
				previewDataUrl:
					previewUrl && ['image', 'sticker', 'video'].includes(mediaType)
						? previewUrl
						: null,
			},
		],
	};
}

function imageAttachmentsForMessage(message) {
	const attachments = Array.isArray(message?.attachments) ? message.attachments : [];
	const images = attachments.filter(attachment =>
		['image', 'sticker'].includes(String(attachment?.type || '').toLowerCase()),
	);
	const imageOnly =
		images.length > 0 &&
		images.length === attachments.length &&
		!String(message?.text || '').trim();
	if (!imageOnly) return [];
	const previewFromRaw = mediaPreviewFromRaw(message?.raw);
	return images.map(attachment => ({
		...attachment,
		previewDataUrl: attachment.previewDataUrl || previewFromRaw || null,
	}));
}

function baileysContentFromRaw(raw) {
	if (!raw || typeof raw !== 'object') return null;
	const message = raw.message || null;
	if (!message) return null;
	return (
		message.ephemeralMessage?.message ||
		message.viewOnceMessage?.message ||
		message.viewOnceMessageV2?.message ||
		message.viewOnceMessageV2Extension?.message ||
		message.documentWithCaptionMessage?.message ||
		message.editedMessage?.message ||
		message
	);
}

function baileysContextInfoFromRaw(raw) {
	const content = baileysContentFromRaw(raw);
	if (!content || typeof content !== 'object') return null;
	return (
		content.extendedTextMessage?.contextInfo ||
		content.imageMessage?.contextInfo ||
		content.videoMessage?.contextInfo ||
		content.audioMessage?.contextInfo ||
		content.documentMessage?.contextInfo ||
		content.stickerMessage?.contextInfo ||
		content.locationMessage?.contextInfo ||
		content.liveLocationMessage?.contextInfo ||
		null
	);
}

function mediaPreviewFromContent(content) {
	if (!content || typeof content !== 'object') return null;
	const node =
		content.imageMessage ||
		content.videoMessage ||
		content.stickerMessage ||
		content.documentMessage ||
		content.locationMessage ||
		content.liveLocationMessage ||
		null;
	return jpegThumbnailToDataUrl(node?.jpegThumbnail);
}

export function mediaPreviewFromRaw(raw) {
	return mediaPreviewFromContent(baileysContentFromRaw(raw));
}

export function quotedMediaPreviewFromRaw(raw) {
	const quoted = baileysContextInfoFromRaw(raw)?.quotedMessage;
	if (isViewOnceQuotedContent(quoted)) return null;
	return mediaPreviewFromContent(quoted);
}

const GROUP_SENDER_COLORS = [
	'#e17076',
	'#00a884',
	'#7bc86c',
	'#6bcbef',
	'#ee7aae',
	'#e5a95e',
	'#a695e7',
	'#02a698',
];

export function groupSenderIdentity(message) {
	const waId = String(message?.senderWaId || message?.raw?.participant || '').trim();
	const name = String(
		message?.senderName ||
			message?.contactName ||
			message?.raw?.pushName ||
			message?.senderUser?.name ||
			'',
	).trim();
	const fallback = waId ? waId.replace(/@.*$/, '') : '';
	const label = name || fallback;
	const seed = waId || label || 'unknown';
	let hash = 0;
	for (let i = 0; i < seed.length; i += 1) {
		hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
	}
	// Never key by message id — that made every group bubble a solo turn
	// (avatar + name + large gap) even when the same person spoke twice.
	return {
		key: waId || (label ? `name:${label.toLowerCase()}` : 'unknown'),
		name: label,
		avatarUrl: String(message?.senderAvatarUrl || '').trim(),
		color: GROUP_SENDER_COLORS[hash % GROUP_SENDER_COLORS.length],
	};
}

const messageDayKeyCache = new Map();

function messageDayKey(message) {
	const raw = message?.providerTimestamp || message?.created_at || message?.timestamp;
	if (raw == null || raw === '') return '';
	const cached = messageDayKeyCache.get(raw);
	if (cached !== undefined) return cached;
	return setBounded(messageDayKeyCache, raw, computeMessageDayKey(raw), 8000);
}

function computeMessageDayKey(raw) {
	if (typeof raw === 'number' || /^\d+$/.test(String(raw).trim())) {
		const n = Number(raw);
		if (!Number.isFinite(n) || n <= 0) return '';
		const ms = n < 1e12 ? n * 1000 : n;
		const d = new Date(ms);
		return Number.isFinite(d.getTime()) ? d.toISOString().slice(0, 10) : '';
	}
	const d = new Date(raw);
	if (Number.isFinite(d.getTime())) return d.toISOString().slice(0, 10);
	return String(raw).slice(0, 10);
}

function sameGroupSender(left, right) {
	const a = groupSenderIdentity(left);
	const b = groupSenderIdentity(right);
	if (a.key && b.key && a.key !== 'unknown' && a.key === b.key) return true;
	const nameA = String(a.name || '').trim().toLowerCase();
	const nameB = String(b.name || '').trim().toLowerCase();
	return Boolean(nameA && nameB && nameA === nameB);
}

/** Same author + same day → WhatsApp stacks bubbles tightly with one tail. */
export function messagesFormBubbleCluster(left, right, { isGroupChat = false } = {}) {
	if (!left || !right) return false;
	const leftOut = String(left.direction || '').toLowerCase() === 'outbound';
	const rightOut = String(right.direction || '').toLowerCase() === 'outbound';
	if (leftOut !== rightOut) return false;
	const dayLeft = messageDayKey(left);
	const dayRight = messageDayKey(right);
	if (dayLeft && dayRight && dayLeft !== dayRight) return false;
	if (isGroupChat && !leftOut && !sameGroupSender(left, right)) return false;
	return true;
}

export function isDeletedWhatsAppMessage(message) {
	return Boolean(message?.deletedMode && message.deletedMode !== 'none');
}

export function deletedWhatsAppMessageLabel(locale = 'en') {
	return locale === 'ar' ? 'تم حذف هذه الرسالة' : 'This message was deleted';
}

export function quotedPreviewFromMessage(message) {
	if (isViewOnceMessage(message?.replyTo)) return null;
	return (
		message?.replyTo?.previewDataUrl ||
		quotedMediaPreviewFromRaw(message?.raw) ||
		null
	);
}

export function voiceDurationSecondsFromSource(source) {
	if (!source || typeof source !== 'object') return 0;
	const direct = [
		source.durationSeconds,
		source.duration,
		source.seconds,
		source.mediaDuration,
	];
	for (const value of direct) {
		const num = Number(value);
		if (!Number.isFinite(num) || num <= 0) continue;
		if (num > 600 && num < 3_600_000) return Math.round(num / 1000);
		return Math.round(num);
	}
	const attachments = Array.isArray(source.attachments) ? source.attachments : [];
	for (const attachment of attachments) {
		const fromName = String(attachment?.fileName || '').match(/voice-(\d+(?:\.\d+)?)s/i);
		if (fromName) {
			const num = Number(fromName[1]);
			if (Number.isFinite(num) && num > 0) return Math.round(num);
		}
		const attDuration = Number(attachment?.duration ?? attachment?.seconds);
		if (Number.isFinite(attDuration) && attDuration > 0) {
			if (attDuration > 600 && attDuration < 3_600_000) return Math.round(attDuration / 1000);
			return Math.round(attDuration);
		}
	}
	const raw = source.raw;
	if (raw && typeof raw === 'object') {
		const candidates = [
			raw.duration,
			raw.mediaData?.duration,
			raw.message?.audioMessage?.seconds,
			raw.message?.audioMessage?.duration,
			raw.message?.pttMessage?.seconds,
			raw.audioMessage?.seconds,
			raw.audioMessage?.duration,
		];
		for (const value of candidates) {
			const num = Number(value);
			if (!Number.isFinite(num) || num <= 0) continue;
			if (num > 600 && num < 3_600_000) return Math.round(num / 1000);
			return Math.round(num);
		}
	}
	return 0;
}

export function formatVoiceDurationClock(seconds) {
	const value = Math.max(0, Math.floor(Number(seconds) || 0));
	const m = Math.floor(value / 60);
	const s = value % 60;
	return `${m}:${String(s).padStart(2, '0')}`;
}

const bubbleTimeFormatters = new Map();

/**
 * Time on a message bubble, in the page's language ("7:34 م" / "7:34 PM"), the same way the
 * chat list writes it. Bubbles used the browser's language, so an Arabic page showed "07:34 PM".
 */
export function formatBubbleTime(value, locale = 'en') {
	const date = value instanceof Date ? value : new Date(value || '');
	if (!Number.isFinite(date.getTime())) return '';
	const key = locale === 'ar' ? 'ar' : 'en';
	let formatter = bubbleTimeFormatters.get(key);
	if (!formatter) {
		formatter = new Intl.DateTimeFormat(key, { hour: 'numeric', minute: '2-digit' });
		bubbleTimeFormatters.set(key, formatter);
	}
	return formatter.format(date);
}

export function formatQuotedMessageTime(value, locale = 'en') {
	if (!value) return '';
	const date = value instanceof Date ? value : new Date(value);
	if (!Number.isFinite(date.getTime())) return '';
	return date.toLocaleTimeString(locale === 'ar' ? 'ar-EG' : undefined, {
		hour: '2-digit',
		minute: '2-digit',
	});
}

export function isVoiceMessageType(type) {
	return ['audio', 'ptt', 'voice'].includes(String(type || '').toLowerCase());
}

/** Snapshot used when composing a reply (and for optimistic bubbles). */
export function buildReplySnapshot(message) {
	if (!message) return null;
	return {
		id: message.id,
		providerMessageId: message.providerMessageId,
		text: message.text,
		type: message.type,
		direction: message.direction,
		durationSeconds: voiceDurationSecondsFromSource(message),
		timestamp:
			message.providerTimestamp || message.timestamp || message.created_at || null,
		senderName: String(
			message.senderName ||
				message.contactName ||
				message.raw?.pushName ||
				message.senderUser?.name ||
				'',
		).trim() || null,
	};
}

export function resolveQuotedReplySource(replyTo, messages = []) {
	if (!replyTo) return null;
	const list = Array.isArray(messages) ? messages : [];
	const byId = replyTo.id
		? list.find(item => String(item?.id) === String(replyTo.id))
		: null;
	if (byId) return { ...replyTo, ...byId, type: replyTo.type || byId.type };
	const byProvider = replyTo.providerMessageId
		? list.find(
				item =>
					String(item?.providerMessageId || '') ===
					String(replyTo.providerMessageId),
			)
		: null;
	if (byProvider) {
		return { ...replyTo, ...byProvider, type: replyTo.type || byProvider.type };
	}
	return replyTo;
}

const QUOTED_PREVIEW_MAX_CHARS = 96;

/** Flatten reply/quote text for a compact bubble preview (no markdown, no line breaks). */
export function collapseQuotedPreviewText(text) {
	return String(text || '')
		.replace(/\*\*([^*]+)\*\*/g, '$1')
		.replace(/\*([^*]+)\*/g, '$1')
		.replace(/_([^_]+)_/g, '$1')
		.replace(/`([^`]+)`/g, '$1')
		.replace(/\r?\n+/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}

export function truncateQuotedPreviewText(text, maxChars = QUOTED_PREVIEW_MAX_CHARS) {
	const collapsed = collapseQuotedPreviewText(text);
	if (!collapsed) return '';
	if (collapsed.length <= maxChars) return collapsed;
	return `${collapsed.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

/** Compact quoted-reply preview for in-bubble and composer UI. */
export function quotedMessagePreview(replyTo, locale = 'en', options = {}) {
	if (!replyTo) return null;
	if (isDeletedWhatsAppMessage(replyTo)) {
		const senderName = String(replyTo?.senderName || '').trim() || null;
		const showSender = Boolean(options.isGroupChat && senderName);
		return {
			senderName: showSender ? senderName : null,
			body: deletedWhatsAppMessageLabel(locale),
			isDeleted: true,
		};
	}
	const type = String(replyTo?.type || '').toLowerCase();
	const senderName = String(replyTo?.senderName || '').trim() || null;
	const showSender = Boolean(options.isGroupChat && senderName);

	if (isViewOnceMessage(replyTo)) {
		return {
			senderName: showSender ? senderName : null,
			body: viewOnceMessageLabel(replyTo, locale),
			isMediaOnly: true,
			isViewOnce: true,
		};
	}

	if (isVoiceMessageType(type)) {
		const voice = quotedVoicePresentation(replyTo, locale);
		return {
			senderName: showSender ? senderName : null,
			body: [voice?.durationLabel || voice?.fallbackLabel, voice?.timeLabel]
				.filter(Boolean)
				.join(' · '),
			isVoice: true,
		};
	}

	const text = String(replyTo?.text || '').trim();
	if (text) {
		return {
			senderName: showSender ? senderName : null,
			body: truncateQuotedPreviewText(text),
		};
	}

	return {
		senderName: showSender ? senderName : null,
		body: quotedMessageLabel(replyTo, locale),
		isMediaOnly: true,
	};
}

export function quotedMessageLabel(replyTo, locale = 'en') {
	const text = String(replyTo?.text || '').trim();
	const type = String(replyTo?.type || '').toLowerCase();
	const arabic = locale === 'ar';
	const isVoice = isVoiceMessageType(type);
	// Voice notes often store a placeholder caption — prefer duration/time details.
	if (text && !isVoice) return text;
	if (['image', 'sticker'].includes(type)) return arabic ? 'صورة' : 'Photo';
	if (type === 'video') return arabic ? 'فيديو' : 'Video';
	if (isVoice) {
		const duration = voiceDurationSecondsFromSource(replyTo);
		const durationLabel = duration > 0 ? formatVoiceDurationClock(duration) : '';
		const timeLabel = formatQuotedMessageTime(
			replyTo?.timestamp || replyTo?.providerTimestamp || replyTo?.created_at,
			locale,
		);
		const parts = [
			durationLabel || (arabic ? 'رسالة صوتية' : 'Voice message'),
			timeLabel,
		].filter(Boolean);
		return parts.join(' · ');
	}
	if (text) return text;
	if (type === 'document') return arabic ? 'مستند' : 'Document';
	if (['location', 'live_location', 'livelocation'].includes(type)) {
		return arabic ? 'موقع' : 'Location';
	}
	return type || (arabic ? 'رسالة' : 'Message');
}

export function quotedVoicePresentation(replyTo, locale = 'en') {
	if (!replyTo || !isVoiceMessageType(replyTo.type)) return null;
	const duration = voiceDurationSecondsFromSource(replyTo);
	return {
		senderName: String(replyTo.senderName || '').trim() || null,
		durationLabel: duration > 0 ? formatVoiceDurationClock(duration) : null,
		timeLabel: formatQuotedMessageTime(
			replyTo.timestamp || replyTo.providerTimestamp || replyTo.created_at,
			locale,
		) || null,
		fallbackLabel: locale === 'ar' ? 'رسالة صوتية' : 'Voice message',
	};
}

export function quotedTargetFromMessage(message) {
	const reply = message?.replyTo || {};
	const id = String(reply.id || message?.replyToId || '').trim() || null;
	const providerMessageId =
		String(
			reply.providerMessageId ||
				message?.quotedProviderMessageId ||
				'',
		).trim() || null;
	return { id, providerMessageId };
}

export function messageMatchesQuotedTarget(message, target) {
	if (!message || !target) return false;
	if (target.id && String(message.id) === String(target.id)) return true;
	if (
		target.providerMessageId &&
		String(message.providerMessageId || '') === String(target.providerMessageId)
	) {
		return true;
	}
	return false;
}

export function groupConsecutiveImageMessages(messages = []) {
	const rows = [];
	for (const message of messages) {
		const images = imageAttachmentsForMessage(message);
		const senderKey = [
			message?.direction || 'unknown',
			message?.senderWaId || message?.senderUserId || '',
		].join(':');
		const previous = rows[rows.length - 1];
		if (
			images.length > 0 &&
			previous?.kind === 'image-gallery' &&
			previous.senderKey === senderKey
		) {
			// Key stays on the first bubble: appending an image or confirming an upload
			// (pending:<clientId> → server id) must not remount the gallery.
			previous.messages.push(message);
			previous.attachments.push(...images);
			continue;
		}
		if (images.length > 0) {
			rows.push({
				kind: 'image-gallery',
				key: message.clientMessageId || message.id,
				senderKey,
				messages: [message],
				attachments: [...images],
			});
		} else {
			rows.push({
				kind: 'message',
				key: message.clientMessageId || message.id,
				message,
			});
		}
	}
	return rows;
}

const COMPOSER_IMAGE_TYPES = new Set([
	'image/jpeg',
	'image/jpg',
	'image/png',
	'image/webp',
	'image/gif',
	'image/heic',
	'image/heif',
	'image/bmp',
	'image/x-ms-bmp',
	'image/tiff',
]);

function extensionForImageType(type) {
	if (type === 'image/jpeg' || type === 'image/jpg') return 'jpg';
	if (type === 'image/webp') return 'webp';
	if (type === 'image/gif') return 'gif';
	return 'png';
}

export function isComposerImageFile(file) {
	const type = String(file?.type || '').toLowerCase();
	if (COMPOSER_IMAGE_TYPES.has(type)) return true;
	return /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(String(file?.name || ''));
}

/** Ensure picked/pasted images carry a MIME type multer will accept. */
export function normalizeComposerImageFile(file) {
	if (!file) return null;
	const name = String(file.name || '').trim() || 'image.jpg';
	const lower = name.toLowerCase();
	let type = String(file.type || '').toLowerCase().replace(/\s+/g, '');
	if (!type || type === 'application/octet-stream') {
		if (/\.jpe?g$/i.test(lower)) type = 'image/jpeg';
		else if (/\.png$/i.test(lower)) type = 'image/png';
		else if (/\.webp$/i.test(lower)) type = 'image/webp';
		else if (/\.gif$/i.test(lower)) type = 'image/gif';
		else if (/\.bmp$/i.test(lower)) type = 'image/bmp';
		else if (/\.heic$/i.test(lower)) type = 'image/heic';
		else if (/\.heif$/i.test(lower)) type = 'image/heif';
		else if (/\.tiff?$/i.test(lower)) type = 'image/tiff';
		else if (isComposerImageFile(file)) type = 'image/jpeg';
	}
	if (!type.startsWith('image/')) return file;
	if (file instanceof File && file.type === type && file.name === name) return file;
	return new File([file], name, {
		type,
		lastModified: file.lastModified || Date.now(),
	});
}

export function clipboardImageFiles(event) {
	const data = event?.clipboardData;
	if (!data) return [];
	const files = [];
	const seen = new Set();
	const add = (blob, fallbackType = '') => {
		if (!blob || !Number(blob.size)) return;
		const type = String(blob.type || fallbackType || 'image/png').toLowerCase();
		const key = `${Number(blob.size || 0)}:${type}`;
		if (seen.has(key)) return;
		const named =
			blob instanceof File
				? blob
				: new File([blob], `pasted-image.${extensionForImageType(type)}`, {
						type: type.startsWith('image/') ? type : 'image/png',
					});
		const normalized = normalizeComposerImageFile(named) || named;
		if (!isComposerImageFile(normalized)) return;
		seen.add(key);
		files.push(normalized);
	};

	let addedFromItems = false;
	if (data.items?.length) {
		for (const item of data.items) {
			if (item.kind === 'file' && String(item.type || '').startsWith('image/')) {
				add(item.getAsFile(), item.type);
				addedFromItems = true;
			}
		}
	}
	if (!addedFromItems && data.files?.length) {
		for (const file of data.files) add(file);
	}
	if (!files.length && data.items?.length) {
		for (const item of data.items) {
			if (item.kind !== 'file') continue;
			const type = String(item.type || '').toLowerCase();
			if (!type.startsWith('image/')) continue;
			add(item.getAsFile(), type);
		}
	}
	return files;
}

function cssEscapeAttr(value) {
	const str = String(value || '');
	if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
		return CSS.escape(str);
	}
	return str.replace(/[^a-zA-Z0-9_-]/g, ch => `\\${ch}`);
}

const MEDIA_DIM_CACHE_MAX = 5000;
const mediaDimCache = new Map();

function positiveSize(value) {
	const n = Number(value);
	return Number.isFinite(n) && n > 0 ? n : 0;
}

function mediaNodeFromRaw(raw) {
	const content = baileysContentFromRaw(raw);
	const node = content && typeof content === 'object' ? content : raw;
	if (!node || typeof node !== 'object') return null;
	return (
		node.imageMessage ||
		node.videoMessage ||
		node.stickerMessage ||
		node.documentMessage ||
		null
	);
}

export function resetMediaDimensionsCache() {
	mediaDimCache.clear();
}

export function rememberMediaDimensions(key, width, height) {
	const id = String(key || '');
	const w = positiveSize(width);
	const h = positiveSize(height);
	if (!id || !w || !h) return null;
	const existing = mediaDimCache.get(id);
	if (existing?.width > 0 && existing?.height > 0) return existing;
	return setBounded(mediaDimCache, id, { width: w, height: h }, MEDIA_DIM_CACHE_MAX);
}

export function mediaDimensionsFromRaw(raw) {
	const node = mediaNodeFromRaw(raw);
	const width = positiveSize(node?.width ?? raw?.width);
	const height = positiveSize(node?.height ?? raw?.height);
	if (!width || !height) return null;
	return { width, height };
}

export function mediaDimensionsForAttachment(attachment, raw = null) {
	const id = String(attachment?.id || '');
	if (id && mediaDimCache.has(id)) return mediaDimCache.get(id);
	const fromAttachment = {
		width: positiveSize(attachment?.width ?? attachment?.mediaWidth),
		height: positiveSize(attachment?.height ?? attachment?.mediaHeight),
	};
	if (fromAttachment.width && fromAttachment.height) {
		if (id) setBounded(mediaDimCache, id, fromAttachment, MEDIA_DIM_CACHE_MAX);
		return fromAttachment;
	}
	const fromRaw = mediaDimensionsFromRaw(raw);
	if (fromRaw) {
		if (id) setBounded(mediaDimCache, id, fromRaw, MEDIA_DIM_CACHE_MAX);
		return fromRaw;
	}
	return null;
}

export function reservedMediaBoxStyle(dims, fallbackRatio = '4 / 5') {
	const width = positiveSize(dims?.width);
	const height = positiveSize(dims?.height);
	const ratio = width && height ? `${Math.round(width)} / ${Math.round(height)}` : fallbackRatio;
	return {
		aspectRatio: ratio,
		'--wa-media-ar': ratio,
		'--wa-video-ar': ratio,
	};
}

export function isPortraitMediaDims(dims) {
	return positiveSize(dims?.height) > positiveSize(dims?.width) && positiveSize(dims?.width) > 0;
}

export function findThreadAnchorRow(box, pending) {
	if (!box || !pending || typeof box.querySelector !== 'function') return null;
	if (pending.rowKey) {
		const key = cssEscapeAttr(pending.rowKey);
		const byKey = box.querySelector(`[data-wa-row-key="${key}"]`);
		if (byKey) return byKey;
	}
	if (pending.messageId) {
		const id = cssEscapeAttr(pending.messageId);
		return (
			box.querySelector(`[data-wa-message-id="${id}"]`) ||
			box.querySelector(`[data-wa-message-ids~="${id}"]`)
		);
	}
	return null;
}

/**
 * Whether the virtualizer should shift `scrollTop` after a row's estimated height
 * is replaced by its measured height.
 *
 * This answers a purely geometric question: a row that sits above the fold grew or
 * shrank off-screen, so the delta must be absorbed by `scrollTop` or everything the
 * user is looking at slides. It must NOT be conditioned on "are we pinned to the
 * bottom" or "is the user scrolling" — refusing the correction is what let ~90
 * unmeasured rows of a 100-message page drift the thread into the middle on open,
 * because the app's own programmatic scrolls mark the thread as user-scrolling.
 *
 * `firstMeasure` widens the rule to rows that merely start above the fold: on the
 * very first measurement the whole estimated block above the viewport is suspect,
 * whereas a re-measured row spanning the fold is usually growing at its bottom
 * (visible) edge and must be left alone.
 */
export function shouldCompensateRowResize({
	rowStart,
	rowSize,
	scrollOffset,
	firstMeasure = false,
} = {}) {
	const start = Number(rowStart);
	const offset = Number(scrollOffset);
	if (!Number.isFinite(start) || !Number.isFinite(offset)) return false;
	if (firstMeasure) return start < offset;
	const size = Number(rowSize);
	return start + (Number.isFinite(size) ? size : 0) <= offset;
}

export const ANCHORED_MENU_GAP_PX = 8;
export const ANCHORED_MENU_MARGIN_PX = 12;

/**
 * Places a popover menu next to its trigger.
 *
 * The menu is allowed the full viewport height and is *shifted* when it does not
 * fit beside the anchor, rather than being clipped to the space below it. Sizing
 * to the anchor's free space is what used to force an inner scrollbar on menus
 * that would otherwise fit on screen.
 */
export function computeAnchoredMenuPosition(
	anchorRect,
	menuSize = { width: 248, height: 420 },
	options = {},
) {
	const gap = ANCHORED_MENU_GAP_PX;
	const margin = ANCHORED_MENU_MARGIN_PX;
	const mine = Boolean(options.mine);
	const viewportW = Number(options.viewportW) || (typeof window === 'undefined' ? 1280 : window.innerWidth || 1280);
	const viewportH = Number(options.viewportH) || (typeof window === 'undefined' ? 720 : window.innerHeight || 720);
	const width = Math.min(menuSize.width, viewportW - margin * 2);
	// Two distinct numbers that must not be conflated:
	//   `maxHeight` is the cap handed to CSS. Only the viewport may cap the menu — a
	//   tighter value silently clips options, and because the caller measures the
	//   element it just capped, a tighter value also feeds itself forever.
	//   `contentHeight` is the menu's natural height, used purely to place it.
	const maxHeight = viewportH - margin * 2;
	const contentHeight = Math.min(Math.max(0, Number(menuSize.height) || 0) || maxHeight, maxHeight);
	const rect = anchorRect || {
		top: margin,
		bottom: margin + 32,
		left: viewportW - width - margin,
		right: viewportW - margin,
		width: 32,
		height: 32,
	};
	const spaceBelow = viewportH - rect.bottom - margin;
	const spaceAbove = rect.top - margin;
	// Prefer the side with more room, but only flip when the menu genuinely does
	// not fit below — flipping early makes the menu jump around while typing.
	const openUp = spaceBelow < contentHeight && spaceAbove > spaceBelow;
	let top = openUp ? rect.top - gap - contentHeight : rect.bottom + gap;
	// Shift the menu so the whole of its content fits on screen, rather than
	// shortening it to whatever happens to be free below the anchor.
	top = Math.max(margin, Math.min(top, viewportH - contentHeight - margin));
	let left = mine ? rect.right - width : rect.left;
	left = Math.max(margin, Math.min(left, viewportW - width - margin));
	return {
		top,
		left,
		width,
		maxHeight,
		contentHeight,
		placement: openUp ? 'top' : 'bottom',
	};
}

/** Distance (px) from the bottom of the scroll container. */
export const THREAD_PIN_THRESHOLD_PX = 64;
export const THREAD_NEAR_BOTTOM_THRESHOLD_PX = 180;
// Must stay just above the pin threshold: anything larger leaves a band where the
// thread is unpinned but the jump button is hidden, so the user cannot get back.
export const THREAD_JUMP_BUTTON_THRESHOLD_PX = 72;
/** How long a pending older-messages restore may hold the scroll lock. */
export const THREAD_RESTORE_MAX_MS = 1600;

export function threadDistanceFromBottom(box) {
	if (!box) return Number.POSITIVE_INFINITY;
	return (
		Number(box.scrollHeight) - Number(box.clientHeight) - (Number(box.scrollTop) || 0)
	);
}

export function isThreadPinnedToBottom(box, threshold = THREAD_PIN_THRESHOLD_PX) {
	return threadDistanceFromBottom(box) <= threshold;
}

export function isThreadNearBottom(box, threshold = THREAD_NEAR_BOTTOM_THRESHOLD_PX) {
	return threadDistanceFromBottom(box) <= threshold;
}

export function shouldShowJumpToBottom(box) {
	return threadDistanceFromBottom(box) > THREAD_JUMP_BUTTON_THRESHOLD_PX;
}

/**
 * Auto-loading older messages must be driven by a real user gesture. The
 * virtualizer legitimately parks `scrollTop` near 0 while it swaps estimated row
 * sizes for measured ones, and those synthetic scroll events used to look
 * identical to "the user reached the top of the thread".
 */
export function shouldAutoLoadOlder({
	scrollTop = 0,
	scrollHeight = 0,
	clientHeight = 0,
	scrollingUp = false,
	lastUserGestureAt = 0,
	now = Date.now(),
	gestureWindowMs = 1200,
	topThresholdPx = 40,
} = {}) {
	if (scrollHeight <= clientHeight + 8) return false;
	if (scrollTop >= topThresholdPx) return false;
	if (!scrollingUp) return false;
	if (!lastUserGestureAt) return false;
	return now - lastUserGestureAt <= gestureWindowMs;
}

/**
 * The element inside an anchor row whose position must not move: the message bubble. The row's
 * own top includes its date separator, which disappears when older messages of the same day are
 * prepended above it, so anchoring on the row top moved the visible message by the separator's
 * height (60px) at the end of every "load older".
 */
export function threadAnchorTarget(row) {
	if (!row) return null;
	return (typeof row.querySelector === 'function' && row.querySelector('.wa-message-bubble')) || row;
}

export function captureThreadScrollAnchor(box, options = {}) {
	if (!box) return null;
	const virtualItems = Array.isArray(options.virtualItems) ? options.virtualItems : [];
	const totalSize = positiveSize(options.totalSize) || Number(box.scrollHeight) || 0;
	const scrollTop = Number(box.scrollTop) || 0;
	const clientHeight = Number(box.clientHeight) || 0;
	const boxRect =
		typeof box.getBoundingClientRect === 'function'
			? box.getBoundingClientRect()
			: { top: 0 };
	const viewportTop = Number(boxRect?.top) || 0;

	let row = null;
	let bestScore = Number.POSITIVE_INFINITY;
	const nodes =
		typeof box.querySelectorAll === 'function' ? box.querySelectorAll('[data-wa-row-key]') : [];
	for (const node of nodes) {
		if (typeof node.getBoundingClientRect !== 'function') continue;
		const rect = node.getBoundingClientRect();
		if (rect.bottom <= viewportTop + 1) continue;
		if (clientHeight > 0 && rect.top >= viewportTop + clientHeight) continue;
		const dist = rect.top - viewportTop;
		const score = dist >= -1 ? dist : Number.POSITIVE_INFINITY;
		if (score < bestScore) {
			bestScore = score;
			row = node;
		}
	}

	let virtualIndex = -1;
	let virtualKey = '';
	if (virtualItems.length) {
		const visible = virtualItems.find(
			item => Number(item?.end) > scrollTop + 1 && Number(item?.start) < scrollTop + clientHeight,
		);
		if (visible) {
			virtualIndex = Number(visible.index);
			virtualKey = String(visible.key ?? '');
		}
	}

	const rowKey = row?.getAttribute?.('data-wa-row-key') || virtualKey || '';
	const messageId = row?.getAttribute?.('data-wa-message-id') || '';
	const anchorTarget = threadAnchorTarget(row);
	const offsetFromViewport = anchorTarget?.getBoundingClientRect
		? anchorTarget.getBoundingClientRect().top - viewportTop
		: 0;

	return {
		previousHeight: Number(box.scrollHeight) || totalSize,
		previousTotalSize: totalSize,
		previousScrollTop: scrollTop,
		lastAppliedTotalSize: totalSize,
		rowKey,
		messageId,
		virtualIndex,
		offsetFromViewport,
	};
}

export function shouldStickThreadToBottom({
	pinToBottom = false,
	loadingOlder = false,
	restoringOlder = false,
	isNewLatest = false,
	nearBottom = false,
	threadSettling = false,
	loadingMessages = false,
} = {}) {
	if (loadingOlder || restoringOlder) return false;
	// First open / still hydrating the initial page: always stay on the latest
	// messages. The page grows upward (older rows prepended chronologically), so
	// "near bottom" is unreliable until the first paint settles.
	if (pinToBottom && (threadSettling || loadingMessages)) return true;
	// Pin only when the viewport is actually at the bottom — not merely flagged.
	if (pinToBottom && nearBottom) return true;
	return Boolean(isNewLatest && nearBottom);
}

export function applyThreadScrollAnchor(box, pending, options = {}) {
	if (!box || !pending) return false;
	const totalSize = positiveSize(options.totalSize);
	const virtualized = Boolean(options.virtualized);
	const nextSize = virtualized && totalSize ? totalSize : Number(box.scrollHeight) || totalSize;
	const row = findThreadAnchorRow(box, pending);
	const anchorTarget = threadAnchorTarget(row);
	if (anchorTarget && typeof anchorTarget.getBoundingClientRect === 'function') {
		const viewportTop =
			typeof box.getBoundingClientRect === 'function'
				? box.getBoundingClientRect().top
				: 0;
		const drift =
			anchorTarget.getBoundingClientRect().top - viewportTop - Number(pending.offsetFromViewport || 0);
		if (Math.abs(drift) > 0.5) {
			waScrollApply(
				box,
				box.scrollTop + drift,
				'applyThreadScrollAnchor',
				'row-drift-correction',
				{ drift, rowKey: pending.rowKey },
			);
		}
		pending.lastAppliedTotalSize = nextSize;
		pending.usedRow = true;
		return true;
	}

	const originalSize = Number(pending.previousTotalSize ?? pending.previousHeight ?? 0);
	const baseTop = Number(pending.previousScrollTop);
	if (Number.isFinite(baseTop) && originalSize > 0 && Number.isFinite(nextSize)) {
		// Absolute restore so a remount / scrollTop reset cannot jump to 0 or the bottom.
		waScrollApply(
			box,
			baseTop + (nextSize - originalSize),
			'applyThreadScrollAnchor',
			'absolute-restore',
			{ baseTop, originalSize, nextSize },
		);
	} else {
		const prevSize = Number(pending.lastAppliedTotalSize ?? originalSize);
		const delta = nextSize - prevSize;
		if (delta) {
			waScrollApply(
				box,
				box.scrollTop + delta,
				'applyThreadScrollAnchor',
				'height-delta',
				{ delta, prevSize, nextSize },
			);
		}
	}
	pending.lastAppliedTotalSize = nextSize;
	pending.usedRow = false;
	return true;
}

export function buildChatViewerImages(messages = [], registered = {}) {
	const items = [];
	const seen = new Set();
	for (const message of messages) {
		const attachments = Array.isArray(message?.attachments) ? message.attachments : [];
		for (const attachment of attachments) {
			const type = String(attachment?.type || '').toLowerCase();
			if (type !== 'image' && type !== 'sticker') continue;
			const id = String(attachment?.id || '');
			if (!id || seen.has(id)) continue;
			seen.add(id);
			const registeredItem = registered[id] || registered[attachment.id] || null;
			const preview =
				(isInlineImageDataUrl(attachment?.previewDataUrl) && attachment.previewDataUrl) ||
				(isInlineImageDataUrl(registeredItem?.previewUrl) && registeredItem.previewUrl) ||
				mediaPreviewFromRaw(message?.raw) ||
				null;
			const fullUrl = registeredItem?.url || localMediaFileUrl(attachment) || null;
			const dims = mediaDimensionsForAttachment(attachment, message?.raw);
			items.push({
				id,
				messageId: message?.id || null,
				fileName: attachment?.fileName || registeredItem?.fileName || '',
				mimeType: attachment?.mimeType || '',
				url: fullUrl,
				previewUrl: preview,
				width: Number(dims?.width) || 0,
				height: Number(dims?.height) || 0,
				sentAt: message?.sentAt || message?.createdAt || null,
				senderName: String(message?.senderName || '').trim() || null,
				fromMe: Boolean(message?.fromMe),
			});
		}
	}
	return items;
}

export function viewerNeighborIds(images = [], activeId, radius = 2) {
	const index = images.findIndex(image => String(image?.id) === String(activeId));
	if (index < 0) return [];
	const ids = [];
	const span = Math.max(0, Number(radius) || 0);
	for (let i = index - span; i <= index + span; i += 1) {
		const id = images[i]?.id;
		if (id) ids.push(String(id));
	}
	return ids;
}

export function viewerThumbSrc(image, blobUrls = {}) {
	if (!image) return null;
	if (isInlineImageDataUrl(image.previewUrl)) return image.previewUrl;
	if (blobUrls[image.id]) return blobUrls[image.id];
	if (isInlineImageDataUrl(image.url)) return image.url;
	return null;
}

export function viewerFullSrc(image, blobUrls = {}, brokenUrls = {}) {
	if (!image) return null;
	const id = String(image.id || '');
	if (blobUrls[id] && !brokenUrls[blobUrls[id]]) return blobUrls[id];
	if (image.url && !brokenUrls[image.url] && isLocalMediaUrl(image.url)) return image.url;
	if (isInlineImageDataUrl(image.previewUrl)) return image.previewUrl;
	return null;
}

/** One status slide — must not collapse to the sender/broadcast id. */
export function statusMessageIdentityKey(value) {
	const text = String(value || '').trim();
	if (!text) return '';
	const statusPart = text.match(/_(3A[0-9A-Fa-f]+)(?:_|$)/)?.[1];
	if (statusPart) return statusPart.toLowerCase();
	const hexMatch = text.match(/_([0-9A-Fa-f]{16,})(?:_|$)/)?.[1];
	if (hexMatch) return hexMatch.toLowerCase();
	const parts = text.split('_').filter(Boolean);
	const bare = parts.length ? parts[parts.length - 1] : text;
	if (/^3A[0-9A-Fa-f]+$/i.test(bare) || /^[0-9A-Fa-f]{16,}$/i.test(bare)) {
		return bare.toLowerCase();
	}
	return text.toLowerCase();
}


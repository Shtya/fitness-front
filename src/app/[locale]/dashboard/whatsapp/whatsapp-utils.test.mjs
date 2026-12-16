import assert from 'node:assert/strict';
import test from 'node:test';
import {
	ARABIC_MESSAGE_FONT_FAMILY,
	DEFAULT_MESSAGE_FONT_FAMILY,
	conversationTitle,
	isChannelConversation,
	firstMessageLink,
	textWithoutFirstLink,
	groupConsecutiveImageMessages,
	isRenderableWhatsAppMessage,
	isWhatsAppLocationMessage,
	whatsAppLocationFromMessage,
	whatsAppLocationHref,
	mergeMessages,
	buildOptimisticMediaMessage,
	messageDeliveryState,
	preferWhatsAppAckStatus,
	isSelfChatConversation,
	messageMatchesAckTarget,
	messageTextSegments,
	firstStrongTextDirection,
	messageTextPresentation,
	groupSenderIdentity,
	messagesFormBubbleCluster,
	collapseQuotedPreviewText,
	quotedMessageLabel,
	quotedMessagePreview,
	isDeletedWhatsAppMessage,
	deletedWhatsAppMessageLabel,
	conversationPreview,
	isViewOnceMessage,
	shouldAutoFocusTextEntry,
	conversationPreviewShowsReaction,
	conversationReactionPreviewText,
	latestPeerReaction,
	normalizeComposerImageFile,
	truncateQuotedPreviewText,
	quotedPreviewFromMessage,
	quotedVoicePresentation,
	quotedTargetFromMessage,
	messageMatchesQuotedTarget,
	inboxAvatarForWaId,
	normalizeWhatsAppIdentity,
	looksLikeMarkdown,
	parseWhatsAppBold,
	relativeTime,
	resolveWhatsAppMentionLabel,
	textWithMentionLabels,
	buildWhatsAppMentionDirectory,
	scopeMessagesToConversation,
	seekRatio,
	sortConversationsByActivity,
	updateConversationPreview,
	conversationUnreadCount,
	conversationMatchesInboxFilter,
	canShowFakeChat,
	isChannelsInboxFilter,
	localMediaFileUrl,
	isPlayableVideoUrl,
	mediaDimensionsFromRaw,
	mediaDimensionsForAttachment,
	rememberMediaDimensions,
	resetMediaDimensionsCache,
	reservedMediaBoxStyle,
	isPortraitMediaDims,
	applyThreadScrollAnchor,
	captureThreadScrollAnchor,
	shouldStickThreadToBottom,
	shouldShowJumpToBottom,
	shouldAutoLoadOlder,
	computeAnchoredMenuPosition,
	shouldCompensateRowResize,
	firstSocialVideoLink,
	socialVideoPlatform,
	defaultLibraryItemTitle,
	THREAD_PIN_THRESHOLD_PX,
	THREAD_JUMP_BUTTON_THRESHOLD_PX,
	THREAD_NEAR_BOTTOM_THRESHOLD_PX,
	buildChatViewerImages,
	viewerNeighborIds,
	viewerThumbSrc,
	viewerFullSrc,
	statusMessageIdentityKey,
	viewOnceMessageHint,
	quotedMediaPreviewFromRaw,
} from './whatsapp-utils.js';

test('view-once hint depends on direction and whether the recipient opened it', () => {
	assert.equal(viewOnceMessageHint({ direction: 'inbound' }, 'en'), 'Open it on your phone');
	assert.equal(viewOnceMessageHint({ direction: 'inbound' }, 'ar'), 'افتحها على هاتفك');
	assert.equal(viewOnceMessageHint({ direction: 'outbound', status: 'delivered' }, 'en'), 'Only the recipient can open it, once');
	assert.equal(viewOnceMessageHint({ direction: 'outbound', status: 'read' }, 'en'), 'Opened');
	assert.equal(viewOnceMessageHint({ direction: 'outbound', status: 'played' }, 'ar'), 'تم الفتح');
});

test('a reply to view-once media quotes the label, never the caption or thumbnail', () => {
	const stub = { id: 'q1', type: 'view_once', isViewOnce: true, text: null, senderName: 'Mona' };
	const preview = quotedMessagePreview(stub, 'en', { isGroupChat: true });
	assert.equal(preview.body, 'View once message');
	assert.equal(preview.senderName, 'Mona');
	assert.equal(preview.isViewOnce, true);
	assert.equal(quotedMessagePreview({ type: 'image', isViewOnce: true, text: 'leak' }, 'ar').body, 'صورة للعرض مرة واحدة');

	const thumb = Buffer.from('thumb').toString('base64');
	const replyRaw = quoted => ({
		message: { extendedTextMessage: { text: 'wow', contextInfo: { stanzaId: 'Q', quotedMessage: quoted } } },
	});
	assert.equal(quotedMediaPreviewFromRaw(replyRaw({ imageMessage: { viewOnce: true, jpegThumbnail: thumb } })), null);
	assert.equal(
		quotedMediaPreviewFromRaw(replyRaw({ viewOnceMessageV2: { message: { imageMessage: { jpegThumbnail: thumb } } } })),
		null,
	);
	assert.ok(quotedMediaPreviewFromRaw(replyRaw({ imageMessage: { jpegThumbnail: thumb } })));
	assert.equal(
		quotedPreviewFromMessage({ replyTo: { isViewOnce: true, previewDataUrl: 'data:image/jpeg;base64,x' } }),
		null,
	);
});

test('mergeMessages deduplicates provider messages and sorts chronologically', () => {
	const result = mergeMessages(
		[
			{
				id: 'local-2',
				providerMessageId: 'provider-2',
				providerTimestamp: '2026-01-02T00:00:00.000Z',
				text: 'old',
			},
		],
		[
			{
				id: 'local-1',
				providerMessageId: 'provider-1',
				providerTimestamp: '2026-01-01T00:00:00.000Z',
			},
			{
				id: 'local-2-new',
				providerMessageId: 'provider-2',
				providerTimestamp: '2026-01-02T00:00:00.000Z',
				text: 'new',
			},
		],
	);
	assert.deepEqual(
		result.map(item => item.providerMessageId),
		['provider-1', 'provider-2'],
	);
	assert.equal(result[1].text, 'new');
});

test('mergeMessages collapses optimistic sends into confirmed provider rows', () => {
	const result = mergeMessages(
		[
			{
				id: 'pending:client-1',
				clientMessageId: 'client-1',
				optimistic: true,
				text: 'Hello',
				providerTimestamp: '2026-01-02T00:00:00.000Z',
			},
		],
		[
			{
				id: 'db-1',
				clientMessageId: 'client-1',
				providerMessageId: 'provider-1',
				text: 'Hello',
				providerTimestamp: '2026-01-02T00:00:00.000Z',
			},
		],
	);
	assert.equal(result.length, 1);
	assert.equal(result[0].id, 'db-1');
	assert.equal(result[0].providerMessageId, 'provider-1');
	assert.equal(result[0].optimistic, false);
});

test('mergeMessages stays linear on a large thread (audit A9)', () => {
	const rows = Array.from({ length: 20_000 }, (_, i) => ({
		id: `m${i}`,
		providerMessageId: `p${i}`,
		direction: i % 2 ? 'outbound' : 'inbound',
		type: 'text',
		status: 'read',
		providerTimestamp: new Date(Date.UTC(2026, 0, 1) + i * 1000).toISOString(),
	}));
	const pending = {
		id: 'pending:c-last',
		clientMessageId: 'c-last',
		optimistic: true,
		direction: 'outbound',
		type: 'text',
		providerTimestamp: new Date(Date.UTC(2026, 0, 2)).toISOString(),
	};
	const started = performance.now();
	const merged = mergeMessages([...rows, pending], [
		{ ...pending, id: 'db-last', optimistic: false, providerMessageId: 'p-last' },
	]);
	const elapsed = performance.now() - started;

	assert.equal(merged.length, 20_001);
	assert.equal(merged.at(-1).id, 'db-last');
	// The previous O(n²) scan took several seconds at this size.
	assert.ok(elapsed < 1000, `merge took ${Math.round(elapsed)}ms`);
});

test('mergeMessages updates a lone pending voice in place when the confirmed row has no client id', () => {
	const result = mergeMessages(
		[
			{
				id: 'pending:voice-1',
				clientMessageId: 'voice-1',
				optimistic: true,
				direction: 'outbound',
				type: 'voice',
				status: 'pending',
				providerTimestamp: '2026-01-02T00:00:00.000Z',
				attachments: [{ id: 'pending-att:voice-1', url: 'blob:local' }],
			},
		],
		[
			{
				id: 'db-voice',
				providerMessageId: 'provider-voice',
				direction: 'outbound',
				type: 'ptt',
				status: 'sent',
				providerTimestamp: '2026-01-02T00:00:05.000Z',
				attachments: [{ id: 'att-1', type: 'ptt' }],
			},
		],
	);
	assert.equal(result.length, 1);
	assert.equal(result[0].id, 'db-voice');
	assert.equal(result[0].clientMessageId, 'voice-1');
	assert.equal(result[0].status, 'sent');
	assert.equal(result[0].attachments[0].url, 'blob:local');
	assert.equal(result[0].providerTimestamp, '2026-01-02T00:00:00.000Z');
});

test('mergeMessages does not re-add an optimistic voice after the confirmed row already exists', () => {
	const result = mergeMessages(
		[
			{
				id: 'db-voice',
				providerMessageId: 'provider-voice',
				direction: 'outbound',
				type: 'ptt',
				status: 'sent',
				providerTimestamp: '2026-01-02T00:00:05.000Z',
				attachments: [{ id: 'att-1', type: 'ptt' }],
			},
		],
		[
			{
				id: 'pending:voice-1',
				clientMessageId: 'voice-1',
				optimistic: true,
				direction: 'outbound',
				type: 'voice',
				status: 'pending',
				providerTimestamp: '2026-01-02T00:00:00.000Z',
				attachments: [{ id: 'pending-att:voice-1', url: 'blob:local' }],
			},
		],
	);
	assert.equal(result.length, 1);
	assert.equal(result[0].id, 'db-voice');
	assert.equal(result[0].clientMessageId, 'voice-1');
	assert.equal(result[0].optimistic, false);
	assert.equal(result[0].attachments[0].url, 'blob:local');
});

test('preferWhatsAppAckStatus never goes backwards, and self-chat ticks stay grey', () => {
	assert.equal(preferWhatsAppAckStatus('delivered', 'sent'), 'delivered');
	assert.equal(preferWhatsAppAckStatus('sent', 'read'), 'read');
	assert.equal(messageDeliveryState({ status: 'read' }, { selfChat: true }), 'delivered');
	assert.equal(messageDeliveryState({ status: 'read' }), 'read');
	assert.equal(messageDeliveryState({ status: 'sent' }), 'sent');
	assert.equal(
		isSelfChatConversation({ contact: { name: 'You' } }),
		true,
	);
	assert.equal(
		isSelfChatConversation(
			{ providerChatId: '201041422849@s.whatsapp.net' },
			{ phoneNumber: '+201041422849' },
		),
		true,
	);
	assert.equal(
		messageMatchesAckTarget(
			{ id: 'pending:1', clientMessageId: 'client-1' },
			{ messageId: 'db-1', clientMessageId: 'client-1' },
		),
		true,
	);
});

test('mergeMessages refuses to keep messages from another conversation', () => {
	const result = mergeMessages(
		[
			{
				id: 'from-previous-chat',
				conversationId: 'chat-a',
				providerTimestamp: '2026-01-01T00:00:00.000Z',
			},
		],
		[
			{
				id: 'from-open-chat',
				conversationId: 'chat-b',
				providerTimestamp: '2026-01-02T00:00:00.000Z',
			},
		],
		'chat-b',
	);
	assert.deepEqual(
		result.map(item => item.id),
		['from-open-chat'],
	);
});

test('buildOptimisticMediaMessage creates a pending voice bubble that merge can confirm', () => {
	const pending = buildOptimisticMediaMessage({
		conversationId: 'chat-1',
		clientMessageId: 'client-9',
		type: 'voice',
		file: { type: 'audio/webm', name: 'voice-4s.webm', size: 1200 },
		previewUrl: 'blob:http://local/voice',
	});
	assert.equal(pending.id, 'pending:client-9');
	assert.equal(pending.optimistic, true);
	assert.equal(pending.type, 'voice');
	assert.equal(pending.attachments[0].url, 'blob:http://local/voice');
	assert.equal(pending.attachments[0].previewDataUrl, null);
	const confirmed = mergeMessages(
		[pending],
		[
			{
				id: 'db-voice',
				conversationId: 'chat-1',
				clientMessageId: 'client-9',
				providerMessageId: 'provider-voice',
				type: 'voice',
				direction: 'outbound',
				providerTimestamp: pending.providerTimestamp,
				attachments: [{ id: 'att-1', type: 'voice' }],
			},
		],
		'chat-1',
	);
	assert.equal(confirmed.length, 1);
	assert.equal(confirmed[0].id, 'db-voice');
	assert.equal(confirmed[0].optimistic, false);
});

test('buildOptimisticMediaMessage stores image preview for instant bubble display', () => {
	const pending = buildOptimisticMediaMessage({
		conversationId: 'chat-1',
		clientMessageId: 'img-1',
		type: 'image',
		file: { type: 'image/jpeg', name: 'photo.jpg', size: 4096 },
		previewUrl: 'blob:http://local/photo',
	});
	assert.equal(pending.attachments[0].url, 'blob:http://local/photo');
	assert.equal(pending.attachments[0].previewDataUrl, 'blob:http://local/photo');
});

test('mergeMessages keeps local image preview when confirming outbound media', () => {
	const pending = buildOptimisticMediaMessage({
		conversationId: 'chat-1',
		clientMessageId: 'img-2',
		type: 'image',
		file: { type: 'image/jpeg', name: 'photo.jpg', size: 4096 },
		previewUrl: 'blob:http://local/photo-2',
	});
	const confirmed = mergeMessages(
		[pending],
		[
			{
				id: 'db-img',
				conversationId: 'chat-1',
				clientMessageId: 'img-2',
				providerMessageId: 'provider-img',
				type: 'image',
				direction: 'outbound',
				providerTimestamp: pending.providerTimestamp,
				attachments: [{ id: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', type: 'image' }],
			},
		],
		'chat-1',
	);
	assert.equal(confirmed.length, 1);
	assert.equal(confirmed[0].attachments[0].url, 'blob:http://local/photo-2');
	assert.equal(confirmed[0].attachments[0].previewDataUrl, 'blob:http://local/photo-2');
});

test('scopeMessagesToConversation keeps items that carry no conversation id', () => {
	const items = [
		{ id: 'optimistic' },
		{ id: 'same', conversationId: 'chat-a' },
		{ id: 'other', conversationId: 'chat-b' },
	];
	assert.deepEqual(
		scopeMessagesToConversation(items, 'chat-a').map(item => item.id),
		['optimistic', 'same'],
	);
	assert.deepEqual(scopeMessagesToConversation(items, null), items);
});

test('an incoming message bubbles its conversation to the top of the list', () => {
	const conversations = [
		{ id: 'busy', lastMessageAt: '2026-03-01T10:00:00.000Z' },
		{ id: 'quiet', lastMessageAt: '2026-02-01T10:00:00.000Z' },
	];
	const result = updateConversationPreview(conversations, {
		conversationId: 'quiet',
		lastMessageAt: '2026-03-02T10:00:00.000Z',
		preview: {
			id: 'message-1',
			text: 'Hello',
			type: 'text',
			direction: 'inbound',
			providerTimestamp: '2026-03-02T10:00:00.000Z',
		},
	});
	assert.deepEqual(
		result.map(item => item.id),
		['quiet', 'busy'],
	);
});

test('pinned conversations stay above newer activity', () => {
	const result = sortConversationsByActivity([
		{ id: 'new', lastMessageAt: '2026-03-01T00:00:00.000Z' },
		{ id: 'pinned', isPinned: true, lastMessageAt: '2025-01-01T00:00:00.000Z' },
		{ id: 'old', lastMessageAt: '2026-01-01T00:00:00.000Z' },
	]);
	assert.deepEqual(
		result.map(item => item.id),
		['pinned', 'new', 'old'],
	);
});

test('pinned chats keep pin order and ignore newer messages among pins', () => {
	const result = sortConversationsByActivity([
		{
			id: 'ahmed',
			isPinned: true,
			pinnedAt: '2026-10-09T08:00:00.000Z',
			lastMessageAt: '2026-10-01T00:00:00.000Z',
		},
		{
			id: 'sara',
			isPinned: true,
			pinnedAt: '2026-10-09T09:00:00.000Z',
			lastMessageAt: '2026-10-09T12:00:00.000Z',
		},
		{
			id: 'fresh',
			lastMessageAt: '2026-10-09T13:00:00.000Z',
		},
	]);
	assert.deepEqual(
		result.map(item => item.id),
		['sara', 'ahmed', 'fresh'],
	);
});

test('conversationTitle prefers alias names and formats the phone otherwise', () => {
	assert.equal(conversationTitle({ group: { subject: 'Support' } }), 'Support');
	assert.equal(conversationTitle({ contact: { name: 'Ahmed' } }), 'Ahmed');
	assert.equal(
		conversationTitle({
			contact: { name: null, pushName: 'yassinnasser', phoneNumber: '201000000000' },
			providerChatId: '201000000000@c.us',
		}),
		'yassinnasser',
	);
	assert.equal(
		conversationTitle({
			contact: { name: 'Ahmed Ibrahim', pushName: 'yassinnasser' },
			providerChatId: '201000000000@c.us',
		}),
		'Ahmed Ibrahim',
	);
	assert.equal(
		conversationTitle({ providerChatId: '201000000000@c.us' }),
		'+201000000000',
	);
	assert.equal(
		conversationTitle({
			providerChatId: '26934293586114@lid',
			contact: { name: '26934293586114', phoneNumber: '201090998111' },
		}),
		'+201090998111',
	);
	assert.equal(
		conversationTitle({
			type: 'group',
			providerChatId: '120363163799333272@g.us',
			group: { subject: '120363163799333272' },
		}),
		'Group',
	);
	assert.equal(conversationTitle(null), 'Chat');
	assert.equal(
		conversationTitle({
			providerChatId: '120363163799333272@newsletter',
			contact: { name: 'أسعار العملات اليوم' },
		}),
		'أسعار العملات اليوم',
	);
	assert.equal(
		conversationTitle({
			providerChatId: '120363163799333272@newsletter',
		}),
		'Channel',
	);
	assert.equal(
		isChannelConversation({ providerChatId: '120363163799333272@newsletter' }),
		true,
	);
	assert.equal(
		isChannelConversation({ providerChatId: '201000000000@c.us' }),
		false,
	);
});

test('normalizeWhatsAppIdentity matches contact, chat and status identifiers', () => {
	assert.equal(normalizeWhatsAppIdentity('201001234567@c.us'), '201001234567');
	assert.equal(normalizeWhatsAppIdentity('201001234567@s.whatsapp.net'), '201001234567');
	assert.equal(normalizeWhatsAppIdentity('ABC123@lid'), 'abc123');
	assert.equal(normalizeWhatsAppIdentity('201001234567'), '201001234567');
});

test('updateConversationPreview replaces an outbound preview with the latest inbound reply', () => {
	const conversations = [
		{
			id: 'conversation-1',
			lastMessageAt: '2026-07-21T18:15:00.000Z',
			lastMessage: {
				text: 'My message',
				direction: 'outbound',
				providerTimestamp: '2026-07-21T18:15:00.000Z',
			},
			unreadCount: 0,
		},
	];
	const result = updateConversationPreview(conversations, {
		conversationId: 'conversation-1',
		lastMessageAt: '2026-07-21T18:16:00.000Z',
		unreadCount: 1,
		preview: {
			id: 'reply-1',
			text: 'Latest reply',
			type: 'text',
			direction: 'inbound',
			providerTimestamp: '2026-07-21T18:16:00.000Z',
		},
	});

	assert.equal(result[0].lastMessage.text, 'Latest reply');
	assert.equal(result[0].lastMessage.direction, 'inbound');
	assert.equal(result[0].unreadCount, 1);
});

test('updateConversationPreview does not copy previous read ticks onto a new outbound voice', () => {
	const conversations = [
		{
			id: 'conversation-1',
			lastMessageAt: '2026-07-21T18:15:00.000Z',
			lastMessage: {
				id: 'old-1',
				text: 'Older voice',
				type: 'ptt',
				direction: 'outbound',
				status: 'read',
				providerTimestamp: '2026-07-21T18:15:00.000Z',
			},
		},
	];
	const result = updateConversationPreview(conversations, {
		conversationId: 'conversation-1',
		lastMessageAt: '2026-07-21T18:16:00.000Z',
		preview: {
			id: 'voice-2',
			type: 'ptt',
			direction: 'outbound',
			status: 'sent',
			providerTimestamp: '2026-07-21T18:16:00.000Z',
		},
	});
	assert.equal(result[0].lastMessage.id, 'voice-2');
	assert.equal(result[0].lastMessage.status, 'sent');
});

test('updateConversationPreview does not let an older event replace a newer message', () => {
	const conversations = [
		{
			id: 'conversation-1',
			lastMessageAt: '2026-07-21T18:20:00.000Z',
			lastMessage: {
				text: 'Newer message',
				direction: 'inbound',
				providerTimestamp: '2026-07-21T18:20:00.000Z',
			},
		},
	];
	const result = updateConversationPreview(conversations, {
		conversationId: 'conversation-1',
		lastMessageAt: '2026-07-21T18:19:00.000Z',
		preview: {
			text: 'Older message',
			direction: 'outbound',
			providerTimestamp: '2026-07-21T18:19:00.000Z',
		},
	});

	assert.equal(result[0].lastMessage.text, 'Newer message');
});

test('updateConversationPreview ignores empty provider placeholders', () => {
	const conversations = [
		{
			id: 'conversation-1',
			lastMessageAt: '2026-07-21T18:20:00.000Z',
			lastMessage: {
				text: 'Latest real message',
				type: 'text',
				providerTimestamp: '2026-07-21T18:20:00.000Z',
			},
			unreadCount: 0,
		},
	];
	const result = updateConversationPreview(conversations, {
		conversationId: 'conversation-1',
		lastMessageAt: '2026-07-21T18:21:00.000Z',
		unreadCount: 1,
		preview: {
			text: '',
			type: 'chat',
			providerTimestamp: '2026-07-21T18:21:00.000Z',
		},
	});

	assert.equal(result[0].lastMessage.text, 'Latest real message');
	assert.equal(result[0].unreadCount, 1);
});

test('seekRatio supports LTR and RTL and clamps values', () => {
	assert.equal(seekRatio(25, 0, 100, false), 0.25);
	assert.equal(seekRatio(25, 0, 100, true), 0.75);
	assert.equal(seekRatio(-10, 0, 100), 0);
	assert.equal(seekRatio(110, 0, 100), 1);
	assert.equal(seekRatio(10, 0, 0), 0);
});

test('relativeTime handles deterministic valid and invalid timestamps', () => {
	const now = new Date('2026-07-19T12:00:00.000Z').getTime();
	assert.equal(relativeTime('2026-07-19T11:55:00.000Z', now), '5 min');
	assert.equal(relativeTime('2026-07-17T12:00:00.000Z', now), '2d');
	assert.equal(relativeTime('2026-07-19T11:55:00.000Z', now, 'ar'), '5 د');
	assert.equal(relativeTime('invalid', now), '');
});

test('groupConsecutiveImageMessages groups only adjacent images from the same sender', () => {
	const imageMessage = (id, direction = 'inbound') => ({
		id,
		direction,
		senderWaId: direction === 'inbound' ? '20100@c.us' : '',
		attachments: [{ id: `image-${id}`, type: 'image' }],
	});
	const rows = groupConsecutiveImageMessages([
		imageMessage('1'),
		imageMessage('2'),
		imageMessage('3'),
		imageMessage('4'),
		{ id: 'text', direction: 'inbound', senderWaId: '20100@c.us', text: 'separator' },
		imageMessage('5', 'outbound'),
	]);

	assert.equal(rows.length, 3);
	assert.equal(rows[0].kind, 'image-gallery');
	assert.equal(rows[0].attachments.length, 4);
	assert.equal(rows[1].kind, 'message');
	assert.equal(rows[2].attachments.length, 1);
});

test('image gallery key survives upload confirmation and appended images', () => {
	const pending = {
		id: 'pending:c-1',
		clientMessageId: 'c-1',
		direction: 'outbound',
		attachments: [{ id: 'blob-1', type: 'image' }],
	};
	const confirmed = { ...pending, id: 'server-uuid-1' };
	const second = {
		id: 'server-uuid-2',
		clientMessageId: 'c-2',
		direction: 'outbound',
		attachments: [{ id: 'att-2', type: 'image' }],
	};
	const before = groupConsecutiveImageMessages([pending]);
	const after = groupConsecutiveImageMessages([confirmed, second]);
	assert.equal(before[0].key, 'c-1');
	assert.equal(after.length, 1);
	assert.equal(after[0].key, before[0].key);
});

test('image galleries support one, two, three and four image layouts', () => {
	for (const count of [1, 2, 3, 4]) {
		const messages = Array.from({ length: count }, (_, index) => ({
			id: String(index + 1),
			direction: 'inbound',
			senderWaId: '20100@c.us',
			attachments: [{ id: `image-${index + 1}`, type: 'image' }],
		}));
		const rows = groupConsecutiveImageMessages(messages);
		assert.equal(rows.length, 1);
		assert.equal(rows[0].attachments.length, count);
	}
});

test('firstStrongTextDirection uses the first Arabic or Latin letter', () => {
	assert.equal(firstStrongTextDirection('رسالة عربية'), 'rtl');
	assert.equal(firstStrongTextDirection('English message'), 'ltr');
	assert.equal(firstStrongTextDirection('Hello مرحباً'), 'ltr');
	assert.equal(firstStrongTextDirection('مرحبا Hello'), 'rtl');
	assert.equal(firstStrongTextDirection('  123 ssh-ed25519 AAA...'), 'ltr');
	assert.equal(firstStrongTextDirection('بعد ما تضيفه Frontend'), 'rtl');
	assert.equal(firstStrongTextDirection('!!!'), 'ltr');
});

test('messageTextPresentation handles Arabic, English and mixed text', () => {
	const arabic = messageTextPresentation('رسالة عربية');
	assert.equal(arabic.dir, 'rtl');
	assert.equal(arabic.style.textAlign, 'start');
	assert.equal(arabic.style.fontFamily, ARABIC_MESSAGE_FONT_FAMILY);
	assert.equal(arabic.style.fontWeight, 400);
	assert.equal(messageTextPresentation('English message').dir, 'ltr');
	const startsEnglish = messageTextPresentation('Hello world مرحباً');
	assert.equal(startsEnglish.dir, 'ltr');
	assert.equal(startsEnglish.style.fontFamily, DEFAULT_MESSAGE_FONT_FAMILY);
	const startsArabic = messageTextPresentation('مرحبا Hello');
	assert.equal(startsArabic.dir, 'rtl');
	assert.equal(startsArabic.style.fontFamily, ARABIC_MESSAGE_FONT_FAMILY);
	const numberedArabic = messageTextPresentation(
		'1- وانت بتحط الخطوه بيقول لك اختار شركه الشحن',
	);
	assert.equal(numberedArabic.dir, 'rtl');
	assert.equal(numberedArabic.className, 'wa-message-text--ar');
	const mostlyEnglish = messageTextPresentation(
		'New Email\nFrom: Admin\nReceived: السبت، ٢٢ أغسطس في ٣:٤٣ م',
	);
	assert.equal(mostlyEnglish.dir, 'ltr');
	assert.equal(mostlyEnglish.className, 'wa-message-text--en');
	assert.equal(mostlyEnglish.style.textAlign, 'start');
	assert.equal(
		messageTextPresentation(
			'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI...\nبعد ما تضيفه Frontend',
		).dir,
		'ltr',
	);
	// mostly Arabic but starting in English: Arabic face, direction from the first letter
	const startsEnglishMostlyArabic = messageTextPresentation('Done ✅ اتبعت للعميل خلاص');
	assert.equal(startsEnglishMostlyArabic.dir, 'ltr');
	assert.equal(startsEnglishMostlyArabic.className, 'wa-message-text--ar');
	assert.equal(startsEnglishMostlyArabic.style.direction, 'ltr');
	// emoji and numbers first do not decide the direction
	assert.equal(messageTextPresentation('👍 تمام كده').dir, 'rtl');
	assert.equal(messageTextPresentation('1234 👍 ok').dir, 'ltr');
});

test('message links are segmented and normalized for safe previews', () => {
	assert.deepEqual(messageTextSegments('Open www.example.com/path, now'), [
		{ type: 'text', text: 'Open ' },
		{
			type: 'link',
			text: 'www.example.com/path',
			href: 'https://www.example.com/path',
		},
		{ type: 'text', text: ',' },
		{ type: 'text', text: ' now' },
	]);
	assert.deepEqual(firstMessageLink('https://claude.ai/share/example'), {
		href: 'https://claude.ai/share/example',
		hostname: 'claude.ai',
		displayUrl: 'claude.ai/share/example',
	});
	assert.equal(firstMessageLink('javascript:alert(1)'), null);
	assert.equal(textWithoutFirstLink('https://www.awesomescreenshot.com/video/1'), '');
	assert.equal(
		textWithoutFirstLink('Check this https://example.com/path now'),
		'Check this now',
	);
});

test('numeric WhatsApp mentions are segmented separately from plain text', () => {
	assert.deepEqual(
		messageTextSegments('Please check @246896262172848 now'),
		[
			{ type: 'text', text: 'Please check ' },
			{ type: 'mention', text: '@246896262172848' },
			{ type: 'text', text: ' now' },
		],
	);
	assert.equal(
		messageTextSegments('email me at user@example.com')[0].type,
		'text',
	);
	assert.deepEqual(
		messageTextSegments('hello 🙈 there'),
		[
			{ type: 'text', text: 'hello ' },
			{ type: 'emoji', text: '🙈' },
			{ type: 'text', text: ' there' },
		],
	);
});

test('mention labels resolve WhatsApp LID ids to a name or phone', () => {
	const directory = buildWhatsAppMentionDirectory({
		conversations: [
			{
				type: 'chat',
				contact: {
					waId: '246896262172848@lid',
					name: 'Sara',
					phoneNumber: '201000000000',
				},
			},
		],
		messages: [
			{
				senderWaId: '246896262172848@lid',
				senderName: 'Sara',
			},
		],
	});
	assert.equal(
		resolveWhatsAppMentionLabel('@246896262172848', directory),
		'@Sara',
	);
	assert.equal(
		resolveWhatsAppMentionLabel('@246896262172848', new Map(), {
			'246896262172848': 'Adam',
		}),
		'@Adam',
	);
	assert.equal(
		resolveWhatsAppMentionLabel(
			'@111222333444',
			buildWhatsAppMentionDirectory({
				conversations: [
					{
						contact: {
							waId: '111222333444@lid',
							name: null,
							phoneNumber: '201555555555',
						},
					},
				],
			}),
		),
		'@+201555555555',
	);
});

test('group sender identity prefers stored name over raw WhatsApp id', () => {
	const sender = groupSenderIdentity({
		senderWaId: '246896262172848@lid',
		senderName: 'Ahmed',
		senderAvatarUrl: 'https://example.com/a.jpg',
	});
	assert.equal(sender.name, 'Ahmed');
	assert.equal(sender.avatarUrl, 'https://example.com/a.jpg');
	assert.equal(sender.key, '246896262172848@lid');
	assert.match(sender.color, /^#/);
});

test('group bubble cluster stacks same sender even without waId / with unix timestamps', () => {
	const a = {
		id: 'm1',
		direction: 'inbound',
		senderName: 'Ahmed Magdy',
		timestamp: 1710000000,
	};
	const b = {
		id: 'm2',
		direction: 'inbound',
		senderName: 'Ahmed Magdy',
		timestamp: 1710000060,
	};
	assert.equal(messagesFormBubbleCluster(a, b, { isGroupChat: true }), true);
	assert.notEqual(groupSenderIdentity(a).key, a.id);
	assert.equal(groupSenderIdentity(a).key, groupSenderIdentity(b).key);
});

test('group bubble cluster breaks when the sender changes', () => {
	assert.equal(
		messagesFormBubbleCluster(
			{ direction: 'inbound', senderName: 'Ahmed Magdy', senderWaId: '1@lid' },
			{ direction: 'inbound', senderName: 'Other', senderWaId: '2@lid' },
			{ isGroupChat: true },
		),
		false,
	);
});

test('inbox avatar lookup uses a matching direct chat photo', () => {
	assert.equal(
		inboxAvatarForWaId(
			[
				{
					type: 'chat',
					contact: { waId: '201000000000@c.us', avatarUrl: 'https://cdn/a.jpg' },
				},
			],
			'201000000000@c.us',
		),
		'https://cdn/a.jpg',
	);
	assert.equal(inboxAvatarForWaId([], '201000000000@c.us'), '');
});

test('normalizeComposerImageFile repairs missing image mime types', () => {
	const raw = new File([new Uint8Array([1, 2, 3])], 'scan.JPG', {
		type: '',
	});
	const normalized = normalizeComposerImageFile(raw);
	assert.equal(normalized.type, 'image/jpeg');
	assert.equal(normalized.name, 'scan.JPG');
});

test('quoted preview collapses markdown and truncates long reply text', () => {
	const long = [
		'**رابط المشروع**',
		'https://example.com/very/long/path',
		'adyar_riviera_file_message',
		'المزيد من النص الطويل الذي يجب ألا يظهر كاملاً داخل المعاينة',
	].join('\n');
	const collapsed = collapseQuotedPreviewText(long);
	assert.match(collapsed, /رابط المشروع/);
	assert.doesNotMatch(collapsed, /\*\*/);
	assert.doesNotMatch(collapsed, /\n/);
	const truncated = truncateQuotedPreviewText(long, 48);
	assert.equal(truncated.length, 48);
	assert.match(truncated, /…$/);
	const preview = quotedMessagePreview({ type: 'text', text: long }, 'ar');
	assert.ok(preview.body.length <= 96);
	assert.match(preview.body, /…$/);
});

test('quoted preview shows group sender name only in group chats', () => {
	const withName = quotedMessagePreview(
		{ type: 'text', text: 'Hello', senderName: 'Ahmed' },
		'en',
		{ isGroupChat: true },
	);
	assert.equal(withName.senderName, 'Ahmed');
	const direct = quotedMessagePreview(
		{ type: 'text', text: 'Hello', senderName: 'Ahmed' },
		'en',
		{ isGroupChat: false },
	);
	assert.equal(direct.senderName, null);
});

test('quoted image labels and previews do not fall back to the word image', () => {
	assert.equal(quotedMessageLabel({ type: 'image' }, 'en'), 'Photo');
	assert.equal(quotedMessageLabel({ type: 'image' }, 'ar'), 'صورة');
	assert.equal(quotedMessageLabel({ type: 'location' }, 'en'), 'Location');
	assert.equal(quotedMessageLabel({ type: 'location' }, 'ar'), 'موقع');
	assert.equal(
		quotedPreviewFromMessage({
			replyTo: { type: 'image', previewDataUrl: 'data:image/jpeg;base64,abc' },
		}),
		'data:image/jpeg;base64,abc',
	);
});

test('quoted voice labels show duration and time instead of only Voice message', () => {
	const label = quotedMessageLabel(
		{
			type: 'ptt',
			durationSeconds: 42,
			timestamp: '2026-08-23T09:02:00.000Z',
		},
		'en',
	);
	assert.match(label, /0:42/);
	assert.doesNotMatch(label, /^Voice message$/);
	assert.equal(
		quotedMessageLabel({ type: 'ptt', attachments: [{ fileName: 'voice-15s.ogg' }] }, 'en'),
		'0:15',
	);
	const voice = quotedVoicePresentation(
		{
			type: 'ptt',
			durationSeconds: 9,
			timestamp: '2026-08-23T09:03:00.000Z',
			senderName: 'Ahmed Magdy',
		},
		'en',
	);
	assert.equal(voice?.senderName, 'Ahmed Magdy');
	assert.equal(voice?.durationLabel, '0:09');
	assert.ok(voice?.timeLabel);
});

test('looksLikeMarkdown detects headings, fences, links and double-star bold', () => {
	assert.equal(looksLikeMarkdown('hello *bold* world'), false);
	assert.equal(
		looksLikeMarkdown('### Headings\n**Bold**\n- Lists\n`code`\n```js\ncode\n```'),
		true,
	);
	assert.equal(looksLikeMarkdown('Use **ECS-HQ** now'), true);
	assert.equal(looksLikeMarkdown('see [docs](https://example.com)'), true);
	assert.equal(looksLikeMarkdown('plain chat line'), false);
});

test('WhatsApp lists and quotes stay WhatsApp text, not Markdown', () => {
	// The MADAR message: numbered items with *bold* titles, in Arabic. As Markdown the numbers
	// vanished, *…* became italics and the items were laid out left-to-right.
	const madar =
		'1. *ال Instagram و Messenger:* قدمنا طلب المراجعة، وحاليًا مستنيين رد من شركة Meta بالموافقة.\n' +
		'2. *إدارة التعليقات:* رفعنا التعليقات كتست.\n' +
		'3. *شركه J&T:* مستنيينك تسجل على الموقع.\n' +
		'4. *و Q&P:* محتاجين حساب تجريبي عشان نقدر نبدأ الاختبار.';
	assert.equal(looksLikeMarkdown(madar), false);
	assert.equal(looksLikeMarkdown('- item one\n- item two'), false);
	assert.equal(looksLikeMarkdown('> quoted line'), false);
	// and its titles come out bold
	const bold = parseWhatsAppBold(madar).filter(part => part.bold).map(part => part.text);
	assert.deepEqual(bold, ['ال Instagram و Messenger:', 'إدارة التعليقات:', 'شركه J&T:', 'و Q&P:']);
});

test('parseWhatsAppBold marks bold, italic, strike and code segments', () => {
	const plain = { bold: false, italic: false, strike: false, code: false };
	assert.deepEqual(parseWhatsAppBold('Use **ECS-HQ** or **SPX5** now'), [
		{ ...plain, text: 'Use ' },
		{ ...plain, text: 'ECS-HQ', bold: true },
		{ ...plain, text: ' or ' },
		{ ...plain, text: 'SPX5', bold: true },
		{ ...plain, text: ' now' },
	]);
	assert.deepEqual(parseWhatsAppBold('Unclosed **text'), [
		{ ...plain, text: 'Unclosed **text' },
	]);
	assert.deepEqual(parseWhatsAppBold('_soft_ ~gone~ `npm run dev`'), [
		{ ...plain, text: 'soft', italic: true },
		{ ...plain, text: ' ' },
		{ ...plain, text: 'gone', strike: true },
		{ ...plain, text: ' ' },
		{ ...plain, text: 'npm run dev', code: true },
	]);
});

test('a message starting with a mention takes its direction from the name shown', () => {
	const labels = { '99887766554433': 'Ahmed' };
	const shown = textWithMentionLabels('@99887766554433 هشوفها', null, labels);
	assert.equal(shown, '@Ahmed هشوفها');
	assert.equal(messageTextPresentation(shown).dir, 'ltr');
	// an Arabic name keeps the line right-to-left
	assert.equal(messageTextPresentation(textWithMentionLabels('@99887766554433 تمام', null, { '99887766554433': 'يوسف' })).dir, 'rtl');
	// unknown mentions and plain text are left alone
	assert.equal(textWithMentionLabels('@201000000000 hi', null, null), '@201000000000 hi');
	assert.equal(textWithMentionLabels('no mention here', null, labels), 'no mention here');
});

test('parseWhatsAppBold only formats at word edges, like WhatsApp', () => {
	const plain = { bold: false, italic: false, strike: false, code: false };
	// markers inside a word are kept as typed
	assert.deepEqual(parseWhatsAppBold('شيل read_all_orders و الكومه'), [
		{ ...plain, text: 'شيل read_all_orders و الكومه' },
	]);
	assert.deepEqual(parseWhatsAppBold('2*3*4 and snake_case_name'), [
		{ ...plain, text: '2*3*4 and snake_case_name' },
	]);
	assert.deepEqual(parseWhatsAppBold('a~b~c'), [{ ...plain, text: 'a~b~c' }]);
	// at word edges, including next to Arabic and punctuation
	assert.deepEqual(parseWhatsAppBold('ابعتلي الـ *invoice* بتاعة'), [
		{ ...plain, text: 'ابعتلي الـ ' },
		{ ...plain, text: 'invoice', bold: true },
		{ ...plain, text: ' بتاعة' },
	]);
	assert.deepEqual(parseWhatsAppBold('(*مهم*), _soft_.'), [
		{ ...plain, text: '(' },
		{ ...plain, text: 'مهم', bold: true },
		{ ...plain, text: '), ' },
		{ ...plain, text: 'soft', italic: true },
		{ ...plain, text: '.' },
	]);
	// a closing marker inside a word does not end the span; the next edge one does
	assert.deepEqual(parseWhatsAppBold('_my_file name_ ok'), [
		{ ...plain, text: 'my_file name', italic: true },
		{ ...plain, text: ' ok' },
	]);
});

test('isRenderableWhatsAppMessage removes empty provider placeholders', () => {
	assert.equal(isRenderableWhatsAppMessage({ id: 'empty', type: 'chat', text: '' }), false);
	assert.equal(isRenderableWhatsAppMessage({ id: 'spaces', text: '   ' }), false);
	assert.equal(isRenderableWhatsAppMessage({ id: 'zwsp', type: 'text', text: '\u200e\u200b' }), false);
	assert.equal(isRenderableWhatsAppMessage({ id: 'text', text: 'Hello' }), true);
	assert.equal(
		isRenderableWhatsAppMessage({
			id: 'attachment',
			attachments: [{ id: 'media-1', type: 'image' }],
		}),
		true,
	);
	assert.equal(isRenderableWhatsAppMessage({ id: 'voice', type: 'ptt' }), true);
	assert.equal(
		isRenderableWhatsAppMessage({
			id: 'live-voice',
			type: 'ptt',
			attachments: [{ type: 'ptt', key: 'live-att:1', providerMediaId: 'abc' }],
		}),
		true,
	);
	assert.equal(isRenderableWhatsAppMessage({ id: 'location', type: 'location' }), true);
	assert.equal(isWhatsAppLocationMessage({ type: 'location' }), true);
	assert.equal(
		whatsAppLocationFromMessage({
			type: 'location',
			raw: {
				message: {
					locationMessage: {
						degreesLatitude: 30.0444,
						degreesLongitude: 31.2357,
						name: 'Cairo',
					},
				},
			},
		})?.name,
		'Cairo',
	);
	assert.equal(
		whatsAppLocationHref({
			type: 'location',
			location: { latitude: 30.0444, longitude: 31.2357 },
		}),
		'https://www.google.com/maps?q=30.0444%2C31.2357',
	);
	assert.equal(
		whatsAppLocationHref({
			type: 'location',
			text: 'https://www.google.com/maps?q=30.04,31.23',
		}),
		'https://www.google.com/maps?q=30.04,31.23',
	);
	// Plain chat text that merely contains a maps short-link must stay text —
	// WhatsApp does not turn those into native location pins.
	const mapsInChat = {
		type: 'chat',
		text: 'العنوان: https://maps.app.goo.gl/txhH136ejUEdYusB8?g_st=aw',
	};
	assert.equal(isWhatsAppLocationMessage(mapsInChat), false);
	assert.equal(whatsAppLocationFromMessage(mapsInChat), null);
	assert.equal(
		whatsAppLocationHref(mapsInChat),
		'https://maps.app.goo.gl/txhH136ejUEdYusB8?g_st=aw',
	);
});

test('conversationUnreadCount follows CRM unreadCount, not last-message direction', () => {
	assert.equal(
		conversationUnreadCount({
			unreadCount: 4,
			lastMessage: { direction: 'outbound', text: 'من الموبايل' },
		}),
		4,
	);
	assert.equal(
		conversationUnreadCount({
			unreadCount: 2,
			lastMessage: { direction: 'inbound', text: 'أهلاً' },
		}),
		2,
	);
});

test('conversationMatchesInboxFilter applies unread/favorites/important locally', () => {
	assert.equal(
		conversationMatchesInboxFilter({ unreadCount: 2 }, 'unread'),
		true,
	);
	assert.equal(
		conversationMatchesInboxFilter({ unreadCount: 0 }, 'unread'),
		false,
	);
	assert.equal(
		conversationMatchesInboxFilter({ isFavorite: true }, 'favorites'),
		true,
	);
	assert.equal(
		conversationMatchesInboxFilter({ isFavorite: false }, 'favorites'),
		false,
	);
	assert.equal(
		conversationMatchesInboxFilter({ hasImportantMessages: true }, 'important'),
		true,
	);
	assert.equal(
		conversationMatchesInboxFilter({ id: 'c1' }, 'important'),
		false,
	);
	assert.equal(conversationMatchesInboxFilter({ unreadCount: 0 }, 'all'), true);
});

test('Fake Chat is only for admin@gmail.com and channels is a chip filter', () => {
	assert.equal(canShowFakeChat('admin@gmail.com'), true);
	assert.equal(canShowFakeChat('Admin@Gmail.com'), true);
	assert.equal(canShowFakeChat('pm@gmail.com'), false);
	assert.equal(canShowFakeChat(''), false);
	assert.equal(isChannelsInboxFilter('channels'), true);
	assert.equal(isChannelsInboxFilter('unread'), false);
});

test('updateConversationPreview clears unread when the latest message is from us', () => {
	const conversations = [
		{
			id: 'conversation-1',
			lastMessageAt: '2026-07-21T18:15:00.000Z',
			lastMessage: {
				text: 'Unread inbound',
				direction: 'inbound',
				providerTimestamp: '2026-07-21T18:15:00.000Z',
			},
			unreadCount: 3,
		},
	];
	const result = updateConversationPreview(conversations, {
		conversationId: 'conversation-1',
		lastMessageAt: '2026-07-21T18:16:00.000Z',
		unreadCount: 3,
		preview: {
			id: 'phone-reply',
			text: 'Replied from phone',
			type: 'text',
			direction: 'outbound',
			providerTimestamp: '2026-07-21T18:16:00.000Z',
		},
	});
	assert.equal(result[0].unreadCount, 0);
	assert.equal(result[0].lastMessage.direction, 'outbound');
});

test('quotedTargetFromMessage reads reply ids', () => {
	assert.deepEqual(
		quotedTargetFromMessage({
			replyTo: { id: 'msg-1', providerMessageId: 'ABC' },
		}),
		{ id: 'msg-1', providerMessageId: 'ABC' },
	);
	assert.deepEqual(
		quotedTargetFromMessage({
			quotedProviderMessageId: 'XYZ',
			replyToId: 'msg-2',
		}),
		{ id: 'msg-2', providerMessageId: 'XYZ' },
	);
	assert.equal(
		messageMatchesQuotedTarget({ id: 'msg-1', providerMessageId: 'ABC' }, { id: 'msg-1' }),
		true,
	);
	assert.equal(
		messageMatchesQuotedTarget(
			{ id: 'other', providerMessageId: 'ABC' },
			{ providerMessageId: 'ABC' },
		),
		true,
	);
	assert.equal(
		messageMatchesQuotedTarget({ id: 'msg-1' }, { id: 'msg-9', providerMessageId: 'NO' }),
		false,
	);
});

test('localMediaFileUrl ignores JPEG thumbnails so they are not used as video/image src', () => {
	assert.equal(
		localMediaFileUrl({
			type: 'video',
			previewDataUrl: 'data:image/jpeg;base64,abc',
			url: 'data:image/jpeg;base64,abc',
		}),
		null,
	);
	assert.equal(
		localMediaFileUrl({
			type: 'image',
			previewDataUrl: 'data:image/jpeg;base64,abc',
		}),
		null,
	);
	assert.equal(
		localMediaFileUrl({
			type: 'image',
			url: 'blob:http://localhost/full-image',
			previewDataUrl: 'data:image/jpeg;base64,abc',
		}),
		'blob:http://localhost/full-image',
	);
	assert.equal(isPlayableVideoUrl('data:image/jpeg;base64,abc'), false);
	assert.equal(isPlayableVideoUrl('blob:http://localhost/video'), true);
});

test('mediaDimensionsFromRaw reads Baileys image/video width and height', () => {
	assert.deepEqual(
		mediaDimensionsFromRaw({
			message: { imageMessage: { width: 1200, height: 1600 } },
		}),
		{ width: 1200, height: 1600 },
	);
	assert.deepEqual(
		mediaDimensionsFromRaw({
			message: {
				viewOnceMessage: {
					message: { videoMessage: { width: 1920, height: 1080 } },
				},
			},
		}),
		{ width: 1920, height: 1080 },
	);
	assert.equal(mediaDimensionsFromRaw({ message: { imageMessage: {} } }), null);
	assert.equal(isPortraitMediaDims({ width: 720, height: 1280 }), true);
	assert.equal(isPortraitMediaDims({ width: 1280, height: 720 }), false);
	assert.deepEqual(reservedMediaBoxStyle({ width: 800, height: 600 }), {
		aspectRatio: '800 / 600',
		'--wa-media-ar': '800 / 600',
		'--wa-video-ar': '800 / 600',
	});
	assert.equal(reservedMediaBoxStyle(null, '16 / 9').aspectRatio, '16 / 9');
});

test('mediaDimensionsForAttachment prefers cache then proto, and does not overwrite', () => {
	resetMediaDimensionsCache();
	assert.deepEqual(
		mediaDimensionsForAttachment(
			{ id: 'att-proto' },
			{ message: { imageMessage: { width: 640, height: 480 } } },
		),
		{ width: 640, height: 480 },
	);
	assert.deepEqual(
		rememberMediaDimensions('att-proto', 10, 10),
		{ width: 640, height: 480 },
	);
	assert.deepEqual(mediaDimensionsForAttachment({ id: 'att-proto' }, null), {
		width: 640,
		height: 480,
	});
	assert.deepEqual(rememberMediaDimensions('att-measured', 1080, 1920), {
		width: 1080,
		height: 1920,
	});
	assert.deepEqual(mediaDimensionsForAttachment({ id: 'att-measured' }, null), {
		width: 1080,
		height: 1920,
	});
	resetMediaDimensionsCache();
});

test('applyThreadScrollAnchor keeps the same viewport after older rows are prepended', () => {
	const box = {
		scrollTop: 120,
		scrollHeight: 5000,
		getBoundingClientRect: () => ({ top: 0 }),
		querySelector: () => null,
	};
	const pending = {
		previousHeight: 4000,
		previousTotalSize: 4000,
		lastAppliedTotalSize: 4000,
		previousScrollTop: 120,
		offsetFromViewport: 36,
		rowKey: 'row-keep',
	};
	applyThreadScrollAnchor(box, pending, { totalSize: 5000, virtualized: true });
	assert.equal(box.scrollTop, 1120);
	assert.equal(pending.lastAppliedTotalSize, 5000);
	applyThreadScrollAnchor(box, pending, { totalSize: 5180, virtualized: true });
	assert.equal(box.scrollTop, 1300);
});

test('applyThreadScrollAnchor restores from previousScrollTop when the scroller was reset', () => {
	const box = {
		scrollTop: 0,
		scrollHeight: 5000,
		getBoundingClientRect: () => ({ top: 0 }),
		querySelector: () => null,
	};
	const pending = {
		previousHeight: 4000,
		previousTotalSize: 4000,
		previousScrollTop: 120,
		offsetFromViewport: 36,
		rowKey: 'row-keep',
	};
	applyThreadScrollAnchor(box, pending, { totalSize: 5000, virtualized: true });
	assert.equal(box.scrollTop, 1120);
});

test('shouldStickThreadToBottom only pins on first open or new messages near the bottom', () => {
	assert.equal(
		shouldStickThreadToBottom({ pinToBottom: true, loadingOlder: true }),
		false,
	);
	assert.equal(
		shouldStickThreadToBottom({ pinToBottom: true, restoringOlder: true }),
		false,
	);
	assert.equal(shouldStickThreadToBottom({ pinToBottom: true }), false);
	assert.equal(
		shouldStickThreadToBottom({ pinToBottom: true, threadSettling: true }),
		true,
	);
	assert.equal(
		shouldStickThreadToBottom({ pinToBottom: true, loadingMessages: true }),
		true,
	);
	assert.equal(
		shouldStickThreadToBottom({
			pinToBottom: true,
			loadingMessages: true,
			nearBottom: false,
		}),
		true,
	);
	assert.equal(
		shouldStickThreadToBottom({ pinToBottom: true, nearBottom: true }),
		true,
	);
	assert.equal(
		shouldStickThreadToBottom({ isNewLatest: true, nearBottom: true }),
		true,
	);
	assert.equal(
		shouldStickThreadToBottom({ isNewLatest: true, nearBottom: false }),
		false,
	);
	assert.equal(
		shouldStickThreadToBottom({ isNewLatest: false, nearBottom: true }),
		false,
	);
});

test('shouldShowJumpToBottom leaves no gap where the thread is unpinned but the button is hidden', () => {
	const box = (distance) => ({ scrollHeight: 1000 + distance, clientHeight: 1000, scrollTop: 0 });
	assert.equal(shouldShowJumpToBottom(box(0)), false);
	assert.equal(shouldShowJumpToBottom(box(THREAD_PIN_THRESHOLD_PX)), false);
	// The old 220px threshold left 64–220px unpinned with the button hidden.
	assert.equal(shouldShowJumpToBottom(box(120)), true);
	assert.equal(shouldShowJumpToBottom(box(400)), true);
	assert.ok(THREAD_JUMP_BUTTON_THRESHOLD_PX > THREAD_PIN_THRESHOLD_PX);
	assert.ok(THREAD_JUMP_BUTTON_THRESHOLD_PX < THREAD_NEAR_BOTTOM_THRESHOLD_PX);
});

test('shouldAutoLoadOlder requires a recent user gesture, not just scrollTop near zero', () => {
	const now = 10_000;
	const base = {
		scrollTop: 0,
		scrollHeight: 5000,
		clientHeight: 800,
		scrollingUp: true,
		lastUserGestureAt: now - 100,
		now,
	};
	assert.equal(shouldAutoLoadOlder(base), true);

	// The virtualizer parks scrollTop at 0 while swapping estimates for measured
	// sizes; those synthetic scroll events must not prepend a page.
	assert.equal(shouldAutoLoadOlder({ ...base, lastUserGestureAt: 0 }), false);
	assert.equal(shouldAutoLoadOlder({ ...base, lastUserGestureAt: now - 5000 }), false);
	assert.equal(shouldAutoLoadOlder({ ...base, scrollingUp: false }), false);
	assert.equal(shouldAutoLoadOlder({ ...base, scrollTop: 400 }), false);
	// Nothing to page in when the thread does not overflow.
	assert.equal(shouldAutoLoadOlder({ ...base, scrollHeight: 800 }), false);
});

test('mergeMessages sorts mixed timestamp units chronologically', () => {
	const result = mergeMessages(
		[
			{ id: 'sec', providerMessageId: 'sec', providerTimestamp: 1_700_000_000 },
			{ id: 'iso', providerMessageId: 'iso', providerTimestamp: '2024-01-01T00:00:00.000Z' },
		],
		[{ id: 'ms', providerMessageId: 'ms', timestamp: 1_700_000_000_500 }],
	);
	// 1700000000s → 2023-11-14; +500ms slightly later; ISO 2024-01-01 last.
	assert.deepEqual(
		result.map(item => item.id),
		['sec', 'ms', 'iso'],
	);
});

test('applyThreadScrollAnchor corrects drift against the anchored row', () => {
	const row = { getBoundingClientRect: () => ({ top: 88 }) };
	const box = {
		scrollTop: 200,
		scrollHeight: 4200,
		getBoundingClientRect: () => ({ top: 0 }),
		querySelector: selector => (String(selector).includes('row-keep') ? row : null),
	};
	const pending = {
		rowKey: 'row-keep',
		offsetFromViewport: 40,
		lastAppliedTotalSize: 3600,
	};
	applyThreadScrollAnchor(box, pending, { totalSize: 4200, virtualized: true });
	assert.equal(box.scrollTop, 248);
});

test('captureThreadScrollAnchor records the first visible row key', () => {
	const row = {
		getAttribute: name => (name === 'data-wa-row-key' ? 'msg-7' : name === 'data-wa-message-id' ? '7' : ''),
		getBoundingClientRect: () => ({ top: 24, bottom: 120 }),
	};
	const box = {
		scrollTop: 80,
		scrollHeight: 3000,
		clientHeight: 640,
		getBoundingClientRect: () => ({ top: 0 }),
		querySelectorAll: () => [row],
	};
	const captured = captureThreadScrollAnchor(box, {
		totalSize: 2800,
		virtualItems: [{ index: 4, start: 60, end: 140, key: 'msg-7' }],
	});
	assert.equal(captured.rowKey, 'msg-7');
	assert.equal(captured.messageId, '7');
	assert.equal(captured.previousScrollTop, 80);
	assert.equal(captured.offsetFromViewport, 24);
	assert.equal(captured.previousTotalSize, 2800);
});

test('buildChatViewerImages keeps every image with a stable preview even without a blob url', () => {
	resetMediaDimensionsCache();
	const items = buildChatViewerImages(
		[
			{
				attachments: [
					{
						id: 'img-1',
						type: 'image',
						fileName: 'sheet.png',
						previewDataUrl: 'data:image/jpeg;base64,AAA',
					},
					{ id: 'skip-doc', type: 'document' },
				],
				raw: { message: { imageMessage: { width: 800, height: 1200 } } },
			},
			{
				attachments: [{ id: 'img-2', type: 'image' }],
				raw: {
					message: { imageMessage: { jpegThumbnail: 'QkFTRTY0', width: 640, height: 480 } },
				},
			},
		],
		{ 'img-1': { url: 'blob:http://localhost/full' } },
	);
	assert.equal(items.length, 2);
	assert.equal(items[0].url, 'blob:http://localhost/full');
	assert.equal(items[0].previewUrl, 'data:image/jpeg;base64,AAA');
	assert.equal(items[0].width, 800);
	assert.equal(items[1].previewUrl, 'data:image/jpeg;base64,QkFTRTY0');
	assert.equal(viewerThumbSrc(items[0], {}), 'data:image/jpeg;base64,AAA');
	assert.equal(viewerThumbSrc(items[1], {}), 'data:image/jpeg;base64,QkFTRTY0');
	assert.equal(viewerFullSrc(items[0], {}), 'blob:http://localhost/full');
	assert.deepEqual(viewerNeighborIds(items, 'img-1', 1), ['img-1', 'img-2']);
	resetMediaDimensionsCache();
});

test('viewerFullSrc falls back to the thumbnail when a blob url is marked broken', () => {
	const image = {
		id: 'img-9',
		url: 'blob:http://localhost/dead',
		previewUrl: 'data:image/jpeg;base64,THUMB',
	};
	assert.equal(viewerFullSrc(image, {}, { 'blob:http://localhost/dead': true }), 'data:image/jpeg;base64,THUMB');
	assert.equal(viewerThumbSrc(image, {}), 'data:image/jpeg;base64,THUMB');
});

test('statusMessageIdentityKey keeps each story slide distinct per sender', () => {
	const sender = '201090998111@c.us';
	const a = `false_status@broadcast_${sender}_3A1111111111111111`;
	const b = `false_status@broadcast_${sender}_3A2222222222222222`;
	const keyA = statusMessageIdentityKey(a);
	const keyB = statusMessageIdentityKey(b);
	assert.notEqual(keyA, keyB);
	assert.equal(keyA, '3a1111111111111111');
	assert.equal(keyB, '3a2222222222222222');
	assert.notEqual(keyA, sender.toLowerCase());
});

test('deleted message helpers detect tombstones and quote previews', () => {
	const deleted = { deletedMode: 'for_everyone', type: 'text', text: null };
	assert.equal(isDeletedWhatsAppMessage(deleted), true);
	assert.equal(isRenderableWhatsAppMessage(deleted), true);
	assert.equal(deletedWhatsAppMessageLabel('en'), 'This message was deleted');
	assert.equal(deletedWhatsAppMessageLabel('ar'), 'تم حذف هذه الرسالة');
	const preview = quotedMessagePreview(deleted, 'en');
	assert.equal(preview.body, 'This message was deleted');
	assert.equal(preview.isDeleted, true);
});

test('defaultLibraryItemTitle prefers the original file name without its extension', () => {
	assert.equal(defaultLibraryItemTitle({ fileName: 'family-trip.mp4' }), 'family-trip');
	assert.equal(defaultLibraryItemTitle({ fileName: 'folder/clip.final.mov' }), 'clip.final');
	assert.equal(defaultLibraryItemTitle({ fileName: 'no-extension' }), 'no-extension');
});

test('defaultLibraryItemTitle falls back to a media label plus the message time', () => {
	const at = '2026-03-04T18:45:00.000Z';
	const title = defaultLibraryItemTitle({ type: 'ptt', timestamp: at, locale: 'en' });
	assert.ok(title.startsWith('Voice note — '), title);
	assert.equal(defaultLibraryItemTitle({ type: 'video' }), 'Video');
	assert.equal(defaultLibraryItemTitle({ type: 'image' }), 'Image');
	assert.equal(defaultLibraryItemTitle({ type: 'unknown-kind' }), 'File');
	assert.equal(defaultLibraryItemTitle({}), 'File');
});

test('defaultLibraryItemTitle localises the fallback label', () => {
	assert.equal(defaultLibraryItemTitle({ type: 'ptt', locale: 'ar' }), 'رسالة صوتية');
	assert.equal(defaultLibraryItemTitle({ type: 'video', locale: 'ar' }), 'فيديو');
});

test('defaultLibraryItemTitle ignores an unusable timestamp instead of showing NaN', () => {
	assert.equal(defaultLibraryItemTitle({ type: 'video', timestamp: 'not a date' }), 'Video');
	assert.equal(defaultLibraryItemTitle({ type: 'video', timestamp: null }), 'Video');
});

test('firstSocialVideoLink finds tiktok, instagram and facebook video links', () => {
	assert.deepEqual(firstSocialVideoLink('look at this https://www.tiktok.com/@user/video/123'), {
		href: 'https://www.tiktok.com/@user/video/123',
		platform: 'tiktok',
	});
	assert.equal(firstSocialVideoLink('https://www.instagram.com/reel/Abc123/')?.platform, 'instagram');
	assert.equal(firstSocialVideoLink('https://fb.watch/1H5BjZ8pa9/')?.platform, 'facebook');
	assert.equal(
		firstSocialVideoLink('https://www.facebook.com/share/v/1H5BjZ8pa9/?mibextid=wwXIfr')?.platform,
		'facebook',
	);
	assert.equal(firstSocialVideoLink('https://m.facebook.com/watch/?v=999')?.platform, 'facebook');
});

test('firstSocialVideoLink ignores unsupported and unsafe links', () => {
	assert.equal(firstSocialVideoLink('no links here'), null);
	assert.equal(firstSocialVideoLink('https://example.com/video.mp4'), null);
	assert.equal(firstSocialVideoLink('https://www.youtube.com/watch?v=abc'), null);
	// A lookalike host must not be treated as the real one.
	assert.equal(firstSocialVideoLink('https://evil-tiktok.com/video/1'), null);
	assert.equal(firstSocialVideoLink('javascript:alert(1)'), null);
});

test('firstSocialVideoLink returns the first supported link, skipping other links', () => {
	const text = 'read https://example.com/post then https://www.tiktok.com/@a/video/7';
	assert.equal(firstSocialVideoLink(text)?.platform, 'tiktok');
});

test('socialVideoPlatform matches subdomains but not arbitrary hosts', () => {
	assert.equal(socialVideoPlatform('https://vt.tiktok.com/ZS123/'), 'tiktok');
	assert.equal(socialVideoPlatform('https://tiktok.com.evil.net/x'), null);
	assert.equal(socialVideoPlatform(''), null);
	assert.equal(socialVideoPlatform(null), null);
});

test('shouldCompensateRowResize corrects rows measured above the fold', () => {
	// A 100-message thread scrolled near the bottom: an image row 4000px up turns out
	// taller than its estimate, so scrollTop must absorb the difference.
	assert.equal(
		shouldCompensateRowResize({
			rowStart: 4000,
			rowSize: 292,
			scrollOffset: 12000,
			firstMeasure: true,
		}),
		true,
	);
});

test('shouldCompensateRowResize leaves rows at or below the fold alone', () => {
	// The row the user is looking at: shifting scrollTop would drag the view.
	assert.equal(
		shouldCompensateRowResize({ rowStart: 12400, rowSize: 300, scrollOffset: 12000 }),
		false,
	);
	// Growing at its visible bottom edge while spanning the fold (streaming text).
	assert.equal(
		shouldCompensateRowResize({ rowStart: 11900, rowSize: 400, scrollOffset: 12000 }),
		false,
	);
});

test('shouldCompensateRowResize is stricter once a row has already been measured', () => {
	const spansFold = { rowStart: 11900, rowSize: 400, scrollOffset: 12000 };
	// First measurement: the whole estimated block above the viewport is suspect.
	assert.equal(shouldCompensateRowResize({ ...spansFold, firstMeasure: true }), true);
	// Re-measurement: only compensate when the row ends above the fold.
	assert.equal(shouldCompensateRowResize({ ...spansFold, firstMeasure: false }), false);
	assert.equal(
		shouldCompensateRowResize({ rowStart: 11000, rowSize: 400, scrollOffset: 12000 }),
		true,
	);
});

test('shouldCompensateRowResize refuses non-numeric geometry instead of guessing', () => {
	assert.equal(shouldCompensateRowResize({ rowStart: undefined, scrollOffset: 100 }), false);
	assert.equal(shouldCompensateRowResize({ rowStart: 0, scrollOffset: NaN }), false);
	assert.equal(shouldCompensateRowResize(), false);
});

test('computeAnchoredMenuPosition shifts the menu instead of shrinking it into a scrollbar', () => {
	const viewport = { viewportW: 1280, viewportH: 900 };
	// Anchor low on screen: only 150px below it, but the menu needs 500px.
	const anchor = { top: 700, bottom: 750, left: 400, right: 440 };
	const position = computeAnchoredMenuPosition(anchor, { width: 248, height: 500 }, viewport);
	assert.equal(position.contentHeight, 500, 'menu keeps its full content height');
	assert.ok(position.top >= 12, 'stays inside the top margin');
	assert.ok(position.top + position.contentHeight <= 900 - 12, 'stays inside the bottom margin');
});

test('computeAnchoredMenuPosition never caps the menu below its own content', () => {
	// The cap is what CSS applies. If it were the space below the anchor, the caller
	// would then measure the capped element and re-derive the same cap forever, and
	// the options past the cap would stay invisible (no scrollbar, overflow hidden).
	const anchor = { top: 700, bottom: 750, left: 400, right: 440 };
	const position = computeAnchoredMenuPosition(
		anchor,
		{ width: 248, height: 500 },
		{ viewportW: 1280, viewportH: 900 },
	);
	assert.ok(position.maxHeight >= 500, 'cap leaves room for every option');
	assert.equal(position.maxHeight, 900 - 24, 'only the viewport caps the menu');
});

test('computeAnchoredMenuPosition treats an unmeasured menu as full height', () => {
	// First paint, before the element exists to be measured: assume it may need the
	// whole viewport rather than guessing a height that would clip it.
	const position = computeAnchoredMenuPosition(
		{ top: 100, bottom: 140, left: 100, right: 140 },
		{ width: 248, height: 0 },
		{ viewportW: 1280, viewportH: 900 },
	);
	assert.equal(position.maxHeight, 900 - 24);
	assert.equal(position.contentHeight, 900 - 24);
	assert.equal(position.top, 12);
});

test('computeAnchoredMenuPosition is stable once fed its real content height', () => {
	// Re-running with the previously reported content height must not move the menu:
	// an unstable result here is the feedback loop that hid the lower options.
	const anchor = { top: 60, bottom: 92, left: 300, right: 340 };
	const viewport = { viewportW: 1280, viewportH: 700 };
	const first = computeAnchoredMenuPosition(anchor, { width: 248, height: 520 }, viewport);
	const second = computeAnchoredMenuPosition(
		anchor,
		{ width: first.width, height: first.contentHeight },
		viewport,
	);
	assert.deepEqual(second, first);
});

test('computeAnchoredMenuPosition still clamps to the viewport when content is taller than the screen', () => {
	const position = computeAnchoredMenuPosition(
		{ top: 10, bottom: 40, left: 100, right: 140 },
		{ width: 248, height: 2000 },
		{ viewportW: 1280, viewportH: 700 },
	);
	assert.equal(position.maxHeight, 700 - 24);
	assert.equal(position.top, 12);
});

test('computeAnchoredMenuPosition opens upward only when there is more room above', () => {
	const size = { width: 248, height: 400 };
	const below = computeAnchoredMenuPosition(
		{ top: 100, bottom: 140, left: 100, right: 140 },
		size,
		{ viewportW: 1280, viewportH: 900 },
	);
	assert.equal(below.placement, 'bottom');

	const above = computeAnchoredMenuPosition(
		{ top: 800, bottom: 840, left: 100, right: 140 },
		size,
		{ viewportW: 1280, viewportH: 900 },
	);
	assert.equal(above.placement, 'top');
});

test('computeAnchoredMenuPosition right-aligns outgoing menus and keeps them on screen', () => {
	const mine = computeAnchoredMenuPosition(
		{ top: 100, bottom: 140, left: 1240, right: 1275 },
		{ width: 248, height: 300 },
		{ viewportW: 1280, viewportH: 900, mine: true },
	);
	assert.equal(mine.left, 1280 - 248 - 12);

	const narrow = computeAnchoredMenuPosition(
		{ top: 100, bottom: 140, left: 0, right: 40 },
		{ width: 248, height: 300 },
		{ viewportW: 200, viewportH: 900 },
	);
	assert.equal(narrow.width, 200 - 24);
	assert.equal(narrow.left, 12);
});

test('inbox preview shows peer reaction like WhatsApp instead of plain voice+ticks', () => {
	const voice = {
		id: 'm1',
		type: 'ptt',
		direction: 'outbound',
		status: 'played',
		text: '',
		reactions: [
			{ actorKey: 'me', emoji: '👍', reactedAt: '2026-01-01T10:00:00.000Z' },
			{ actorKey: '20123456789', emoji: '🔥', reactedAt: '2026-01-01T12:00:00.000Z' },
		],
	};
	assert.equal(latestPeerReaction(voice)?.emoji, '🔥');
	assert.equal(
		conversationReactionPreviewText(voice, 'en'),
		'Reacted 🔥 to your voice message',
	);
	assert.equal(
		conversationReactionPreviewText(voice, 'ar'),
		'تفاعل بـ 🔥 على رسالة صوتية',
	);
	assert.equal(
		conversationPreview({ lastMessage: voice }, 'en'),
		'Reacted 🔥 to your voice message',
	);
	assert.equal(conversationPreviewShowsReaction({ lastMessage: voice }, 'en'), true);
	assert.equal(
		conversationPreview(
			{ lastMessage: { ...voice, reactions: [{ actorKey: 'me', emoji: '👍' }] } },
			'en',
		),
		'Voice message',
	);
});

test('view-once messages render as a placeholder and never leak their caption', () => {
	const stub = { id: 'v1', type: 'view_once', text: null, attachments: [] };
	assert.equal(isViewOnceMessage(stub), true);
	assert.equal(isRenderableWhatsAppMessage(stub), true);
	assert.equal(conversationPreview({ lastMessage: stub }, 'en'), 'View once message');

	const photo = { id: 'v2', type: 'image', isViewOnce: true, text: 'hidden', direction: 'inbound' };
	assert.equal(conversationPreview({ lastMessage: photo }, 'en'), 'View once photo');
	assert.equal(conversationPreview({ lastMessage: photo }, 'ar'), 'صورة للعرض مرة واحدة');

	assert.equal(isViewOnceMessage({ id: 'p', type: 'image' }), false);
	assert.equal(isViewOnceMessage(null), false);
});

test('chat pickers autofocus only on fine-pointer devices so phones keep the keyboard closed', () => {
	const fakeWindow = matches => ({ matchMedia: () => ({ matches }) });
	assert.equal(shouldAutoFocusTextEntry(fakeWindow(false)), true);
	assert.equal(shouldAutoFocusTextEntry(fakeWindow(true)), false);
	assert.equal(shouldAutoFocusTextEntry(null), false);
	assert.equal(shouldAutoFocusTextEntry({}), false);
});

test('chat list preview names a mention like the thread does', () => {
	const conversation = {
		lastMessage: {
			text: '@188880363991152',
			type: 'text',
			direction: 'inbound',
			mentionLabels: { '188880363991152': 'Muhammad' },
		},
	};
	assert.equal(conversationPreview(conversation, 'en'), '@Muhammad');
	const unlabeled = { lastMessage: { text: '@188880363991152 تمام', type: 'text', direction: 'inbound' } };
	assert.equal(conversationPreview(unlabeled, 'en'), '@188880363991152 تمام');
});

test('mergeMessages: the real copy of a send that timed out replaces its red Retry bubble', () => {
	const failed = {
		id: 'pending:c1', conversationId: 'cv', clientMessageId: 'c1', type: 'voice', direction: 'outbound',
		status: 'failed', optimistic: false, sendError: 'timeout', providerTimestamp: '2026-12-14T10:37:00.000Z',
	};
	const real = {
		id: 'db1', conversationId: 'cv', providerMessageId: 'P1', type: 'ptt', direction: 'outbound',
		status: 'sent', providerTimestamp: '2026-12-14T10:38:10.000Z', attachments: [{ id: 'a1', type: 'ptt' }],
	};
	const rows = mergeMessages([failed], [real], 'cv');
	assert.equal(rows.length, 1);
	assert.equal(rows[0].id, 'db1');
	assert.equal(rows[0].status, 'sent');
	assert.equal(rows[0].sendError, undefined);
});

test('mergeMessages keeps a failed bubble when the arriving message is not its copy', () => {
	const failed = {
		id: 'pending:c1', conversationId: 'cv', clientMessageId: 'c1', type: 'text', text: 'hello', direction: 'outbound',
		status: 'failed', optimistic: false, providerTimestamp: '2026-12-14T10:37:00.000Z',
	};
	const at = '2026-12-14T10:37:30.000Z';
	const otherText = { id: 'db2', conversationId: 'cv', providerMessageId: 'P2', type: 'text', text: 'bye', direction: 'outbound', status: 'sent', providerTimestamp: at };
	const inbound = { id: 'db3', conversationId: 'cv', providerMessageId: 'P3', type: 'text', text: 'hello', direction: 'inbound', status: 'delivered', providerTimestamp: at };
	const otherSend = { ...otherText, id: 'db4', providerMessageId: 'P4', text: 'hello', clientMessageId: 'c9' };
	const older = { ...otherText, id: 'db5', providerMessageId: 'P5', text: 'hello', providerTimestamp: '2026-12-14T10:20:00.000Z' };
	for (const item of [otherText, inbound, otherSend, older]) {
		const rows = mergeMessages([failed], [item], 'cv');
		assert.equal(rows.length, 2, item.id);
		assert.ok(rows.some(row => row.id === 'pending:c1' && row.status === 'failed'), item.id);
	}
});

test('a "You:" preview keeps the message direction apart from the label', () => {
	const en = conversationPreview({ lastMessage: { direction: 'outbound', type: 'text', text: 'Can I pay by card?' } }, 'ar');
	assert.equal(en, 'أنت: \u2068Can I pay by card?\u2069');
	const ar = conversationPreview({ lastMessage: { direction: 'outbound', type: 'text', text: 'ممكن أعرف الأسعار؟' } }, 'en');
	assert.equal(ar, 'You: \u2068ممكن أعرف الأسعار؟\u2069');
	assert.equal(conversationPreview({ lastMessage: { direction: 'inbound', type: 'text', text: 'hi?' } }, 'en'), 'hi?');
});

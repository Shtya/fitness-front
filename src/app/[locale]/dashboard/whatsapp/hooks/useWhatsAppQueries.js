'use client';

import { useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/utils/axios';
import { MESSAGE_PAGE_SIZE, isMessageThreadCacheComplete } from '../whatsapp-message-sync';
import { readWithRetry } from '../wa-request-retry';
import { writeCachedMessagePage } from '../whatsapp-idb-cache';

/** Matches ReactQuery provider defaults closely; WhatsApp list TTL historically 30s. */
export const WHATSAPP_STALE_TIME = 30_000;

export const whatsappKeys = {
	all: ['whatsapp'],
	conversations: (accountId, params = {}) => [
		'whatsapp',
		'conversations',
		accountId,
		{
			page: params.page ?? 1,
			search: params.search || '',
			filter: params.filter || 'all',
			assignedUserId: params.assignedUserId || '',
			kind: params.kind || '',
		},
	],
	conversationsRoot: (accountId) => ['whatsapp', 'conversations', accountId],
	messages: (conversationId, params = {}) => [
		'whatsapp',
		'messages',
		conversationId,
		{
			starredOnly: Boolean(params.starredOnly),
		},
	],
	messagesRoot: () => ['whatsapp', 'messages'],
};

/** Adapter key used by workspace Map-style cache (`id` or `id:starred`). */
export function messagesCacheKey(conversationId, starredOnly = false) {
	const id = String(conversationId || '');
	if (!id) return '';
	return starredOnly ? `${id}:starred` : id;
}

function parseMessagesCacheKey(key) {
	const raw = String(key || '');
	if (raw.endsWith(':starred') || raw.endsWith(':important')) {
		return {
			id: raw.replace(/:(starred|important)$/, ''),
			starredOnly: true,
		};
	}
	return { id: raw, starredOnly: false };
}

export async function fetchConversations(accountId, params = {}) {
	const page = params.page || 1;
	const { data } = await readWithRetry((request, repeat) => api.get(`/whatsapp/accounts/${accountId}/conversations`, {
		...request,
		params: {
			_r: repeat,
			page,
			limit: params.limit || 50,
			search: params.search || undefined,
			filter: params.filter && params.filter !== 'all' ? params.filter : undefined,
			kind: params.kind || undefined,
			updatedSince: params.updatedSince || undefined,
		},
	}), { starts: [0, 6_000, 16_000] });
	// Defensive: accept both `{ items }` and a bare array payload.
	const items = Array.isArray(data?.items)
		? data.items
		: Array.isArray(data)
			? data
			: [];
	const total =
		typeof data?.total === 'number' && Number.isFinite(data.total)
			? data.total
			: items.length;
	return {
		items,
		page: data?.page || page,
		total,
		scope: data?.scope || 'all',
		archivedCount:
			typeof data?.archivedCount === 'number' && Number.isFinite(data.archivedCount)
				? data.archivedCount
				: 0,
		archivedUnreadCount:
			typeof data?.archivedUnreadCount === 'number' && Number.isFinite(data.archivedUnreadCount)
				? data.archivedUnreadCount
				: 0,
		keepInTouchDueCount:
			typeof data?.keepInTouchDueCount === 'number' && Number.isFinite(data.keepInTouchDueCount)
				? data.keepInTouchDueCount
				: undefined,
		// Unread across the whole inbox (page 1 only): the page's unread count and tab badge.
		inboxUnreadCount:
			typeof data?.inboxUnreadCount === 'number' && Number.isFinite(data.inboxUnreadCount)
				? data.inboxUnreadCount
				: undefined,
		cachedAt: Date.now(),
	};
}

export async function fetchMessages(conversationId, params = {}) {
	const starredOnly = Boolean(params.starredOnly || params.importantOnly);
	const pinnedOnly = Boolean(params.pinnedOnly);
	const { data } = await readWithRetry((request, repeat) => api.get(`/whatsapp/conversations/${conversationId}/messages`, {
		...request,
		params: {
			_r: repeat,
			limit: params.limit || 100,
			before: params.before || undefined,
			// Default off: open-chat uses sync/latest for provider history. Preview
			// backfill must never stampede getMessages across the inbox.
			live: params.live === true || params.live === 1 || params.live === '1' ? 1 : 0,
			starredOnly: starredOnly ? 1 : undefined,
			pinnedOnly: pinnedOnly ? 1 : undefined,
		},
	}), { signal: params.signal });
	return Array.isArray(data) ? data : [];
}

/** Newest page of a chat, kept on the device so the next visit shows it at once. */
export async function fetchNewestMessages(conversationId, { limit = MESSAGE_PAGE_SIZE, signal, starredOnly = false } = {}) {
	const items = await fetchMessages(conversationId, { limit, signal, starredOnly });
	const hasMore = items.length >= limit;
	if (items.length && !starredOnly) void writeCachedMessagePage(conversationId, { items, hasMore });
	return { items, hasMore, cachedAt: Date.now() };
}

/**
 * Imperative TanStack Query cache helpers for the WhatsApp workspace.
 * Prefer these over ad-hoc Map/TTL caches so identical GETs share one store.
 */
export function useWhatsAppQueryCache() {
	const queryClient = useQueryClient();
	// Threads and inbox pages are written with setQueryData and nothing subscribes to them, so
	// the app default gcTime (10 min) silently dropped an open chat's messages. Keep them an hour.
	if (!queryClient.getQueryDefaults(['whatsapp', 'messages'])?.gcTime) {
		queryClient.setQueryDefaults(['whatsapp', 'messages'], { gcTime: 60 * 60_000 });
		queryClient.setQueryDefaults(['whatsapp', 'conversations'], { gcTime: 60 * 60_000 });
	}

	const getConversationsCache = useCallback(
		(accountId, params = { page: 1 }) => {
			if (!accountId) return undefined;
			return queryClient.getQueryData(whatsappKeys.conversations(accountId, params));
		},
		[queryClient],
	);

	const setConversationsCache = useCallback(
		(accountId, data, params = { page: 1 }) => {
			if (!accountId || !data) return;
			queryClient.setQueryData(whatsappKeys.conversations(accountId, params), {
				...data,
				cachedAt: data.cachedAt || Date.now(),
			});
		},
		[queryClient],
	);

	const invalidateConversations = useCallback(
		(accountId) => {
			if (accountId) {
				return queryClient.invalidateQueries({
					queryKey: whatsappKeys.conversationsRoot(accountId),
				});
			}
			return queryClient.invalidateQueries({ queryKey: ['whatsapp', 'conversations'] });
		},
		[queryClient],
	);

	const removeConversationsCache = useCallback(
		(accountId) => {
			if (!accountId) return;
			queryClient.removeQueries({ queryKey: whatsappKeys.conversationsRoot(accountId) });
		},
		[queryClient],
	);

	/** Drop in-flight + cached conversation lists so a post-sync reload cannot be
	 *  overwritten by an older empty GET that was still pending. */
	const resetConversationsCache = useCallback(
		async (accountId) => {
			if (!accountId) return;
			const queryKey = whatsappKeys.conversationsRoot(accountId);
			await queryClient.cancelQueries({ queryKey });
			queryClient.removeQueries({ queryKey });
		},
		[queryClient],
	);

	const getMessagesCache = useCallback(
		(conversationId) => {
			if (!conversationId) return undefined;
			const { id, starredOnly } = parseMessagesCacheKey(conversationId);
			return queryClient.getQueryData(whatsappKeys.messages(id, { starredOnly }));
		},
		[queryClient],
	);

	const setMessagesCache = useCallback(
		(conversationId, data) => {
			if (!conversationId || !data) return;
			const { id, starredOnly } = parseMessagesCacheKey(conversationId);
			queryClient.setQueryData(whatsappKeys.messages(id, { starredOnly }), {
				...data,
				cachedAt: data.cachedAt || Date.now(),
			});
		},
		[queryClient],
	);

	const invalidateMessages = useCallback(
		(conversationId) => {
			if (conversationId) {
				return queryClient.invalidateQueries({
					queryKey: whatsappKeys.messages(conversationId),
				});
			}
			return queryClient.invalidateQueries({ queryKey: whatsappKeys.messagesRoot() });
		},
		[queryClient],
	);

	const clearMessagesCache = useCallback(() => {
		queryClient.removeQueries({ queryKey: whatsappKeys.messagesRoot() });
	}, [queryClient]);

	const prefetchMessages = useCallback(
		async (conversationId, limit = MESSAGE_PAGE_SIZE) => {
			if (!conversationId) return;
			const existing = queryClient.getQueryData(whatsappKeys.messages(conversationId));
			// A lone row put there by the socket is not the chat: those unread chats need it most.
			if (isMessageThreadCacheComplete(existing)) return;
			await queryClient.prefetchQuery({
				queryKey: whatsappKeys.messages(conversationId),
				queryFn: ({ signal }) => fetchNewestMessages(conversationId, { limit, signal }),
				staleTime: 0,
			});
		},
		[queryClient],
	);

	/** Map-compatible adapters so existing workspace call sites stay small. */
	const conversationsCacheAdapter = useMemo(
		() => ({
			get: (accountId) => getConversationsCache(accountId),
			set: (accountId, data) => setConversationsCache(accountId, data),
			delete: (accountId) => removeConversationsCache(accountId),
		}),
		[getConversationsCache, setConversationsCache, removeConversationsCache],
	);

	const messagesCacheAdapter = useMemo(
		() => ({
			get: (conversationId) => getMessagesCache(conversationId),
			set: (conversationId, data) => setMessagesCache(conversationId, data),
			delete: (conversationId) => {
				if (!conversationId) return;
				queryClient.removeQueries({ queryKey: whatsappKeys.messages(conversationId) });
			},
			clear: () => clearMessagesCache(),
		}),
		[getMessagesCache, setMessagesCache, clearMessagesCache, queryClient],
	);

	return useMemo(
		() => ({
			queryClient,
			staleTime: WHATSAPP_STALE_TIME,
			getConversationsCache,
			setConversationsCache,
			invalidateConversations,
			removeConversationsCache,
			resetConversationsCache,
			getMessagesCache,
			setMessagesCache,
			invalidateMessages,
			clearMessagesCache,
			prefetchMessages,
			conversationsCacheAdapter,
			messagesCacheAdapter,
			fetchConversations,
			fetchMessages,
		}),
		[
			queryClient,
			getConversationsCache,
			setConversationsCache,
			invalidateConversations,
			removeConversationsCache,
			resetConversationsCache,
			getMessagesCache,
			setMessagesCache,
			invalidateMessages,
			clearMessagesCache,
			prefetchMessages,
			conversationsCacheAdapter,
			messagesCacheAdapter,
		],
	);
}

export function useWhatsAppConversationsQuery(accountId, params = {}, options = {}) {
	return useQuery({
		queryKey: whatsappKeys.conversations(accountId, params),
		queryFn: () => fetchConversations(accountId, params),
		enabled: Boolean(accountId) && options.enabled !== false,
		staleTime: WHATSAPP_STALE_TIME,
		...options,
	});
}

export function useWhatsAppMessagesQuery(conversationId, options = {}) {
	const limit = options.limit || MESSAGE_PAGE_SIZE;
	return useQuery({
		queryKey: whatsappKeys.messages(conversationId),
		queryFn: async () => {
			const items = await fetchMessages(conversationId, { limit });
			return {
				items,
				hasMore: items.length >= limit,
				cachedAt: Date.now(),
			};
		},
		enabled: Boolean(conversationId) && options.enabled !== false,
		staleTime: WHATSAPP_STALE_TIME,
		...options,
	});
}

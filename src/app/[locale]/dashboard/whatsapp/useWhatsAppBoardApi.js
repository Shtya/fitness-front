'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import api, { baseImg } from '@/utils/axios';
import {
	boardPayloadToUi,
	createBoardCard,
	createBoardColumn,
	deleteBoardCard,
	deleteBoardColumn,
	fetchWhatsAppBoard,
	moveBoardCard,
	reorderBoardCards,
	reorderBoardColumns,
	updateBoardCard,
	updateBoardColumn,
} from './whatsapp-board-api';
import { onBoardChanged } from './whatsapp-board-sync';

/** Someone else may be working on the board too: also look for changes now and then. */
const POLL_MS = 20_000;

function toUiCard(created, overrides = {}) {
	return {
		id: created.id,
		listId: created.listId || created.columnId,
		title: created.title,
		description: created.description || '',
		dueDate: created.dueDate || null,
		labels: created.labels || [],
		checklist: created.checklist || [],
		comments: created.comments || [],
		attachments: created.attachments || [],
		coverImage: created.coverImage || null,
		isStarred: Boolean(created.isStarred),
		priority: created.priority || (created.isStarred ? 'high' : 'medium'),
		isCompleted: Boolean(created.isCompleted),
		orderIndex: created.orderIndex ?? 0,
		createdAt: created.createdAt || new Date().toISOString(),
		updatedAt: created.updatedAt || new Date().toISOString(),
		links: created.links || [],
		...overrides,
	};
}

export async function uploadBoardImage(file) {
	const form = new FormData();
	form.append('file', file);
	const { data } = await api.post('/chat/upload/image', form, {
		headers: { 'Content-Type': 'multipart/form-data' },
	});
	return data?.url || data?.path || '';
}

export async function uploadBoardFile(file) {
	const form = new FormData();
	form.append('file', file);
	const { data } = await api.post('/chat/upload/file', form, {
		headers: { 'Content-Type': 'multipart/form-data' },
	});
	return data?.url || data?.path || '';
}

export function resolveBoardMediaUrl(url) {
	if (!url) return '';
	if (/^(https?:|data:|blob:)/i.test(url)) return url;
	const origin =
		(typeof baseImg === 'string' && baseImg) ||
		String(api.defaults?.baseURL || '').replace(/\/api(?:\/v\d+)?\/?$/i, '') ||
		(typeof window !== 'undefined' ? window.location.origin : '');
	const base = String(origin).replace(/\/$/, '');
	return `${base}${url.startsWith('/') ? '' : '/'}${url}`;
}

/** A board change of our own: while it is being saved, a refresh must not undo it on screen. */
function useSaving(saving, fn, deps) {
	return useCallback(async (...args) => {
		saving.current.open += 1;
		saving.current.seq += 1;
		try {
			return await fn(...args);
		} finally {
			saving.current.open -= 1;
			saving.current.seq += 1;
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, deps);
}

export function useWhatsAppBoardApi(accountId) {
	const [lists, setLists] = useState([]);
	const [cards, setCards] = useState([]);
	const [board, setBoard] = useState(null);
	const [loading, setLoading] = useState(Boolean(accountId));
	const [error, setError] = useState('');
	const reloadRef = useRef(0);
	const cardCreateLock = useRef(new Set());
	const listCreateLock = useRef(false);
	const deletingCardIds = useRef(new Set());
	// Card moves are saved one after another: two quick drags must reach the server in the
	// order they were made, or the older one can win and put a card back where it was.
	const moveQueue = useRef(Promise.resolve());
	// Changes of our own still being saved (open) and a counter that moves with each one (seq),
	// so a background refresh never puts back a board older than what is on screen.
	const saving = useRef({ open: 0, seq: 0 });
	// True while a card or column is being dragged: refreshes wait until it is dropped.
	const dragging = useRef(false);

	const reload = useCallback(async () => {
		if (!accountId) return;
		const requestId = ++reloadRef.current;
		setLoading(true);
		setError('');
		try {
			const payload = await fetchWhatsAppBoard(accountId);
			if (requestId !== reloadRef.current) return;
			const ui = boardPayloadToUi(payload);
			setBoard(ui.board);
			setLists(ui.lists);
			setCards(ui.cards);
		} catch (err) {
			if (requestId !== reloadRef.current) return;
			setError(err?.response?.data?.message || err?.message || 'Could not load board');
		} finally {
			if (requestId === reloadRef.current) setLoading(false);
		}
	}, [accountId]);

	useEffect(() => {
		void reload();
	}, [reload]);

	/** Pause refreshes while a card or a column is being dragged. */
	const setDragging = useCallback(value => {
		dragging.current = Boolean(value);
	}, []);

	// Shared board: bring in what the others wrote, quietly (no loading state, no error).
	useEffect(() => {
		if (!accountId) return undefined;
		let timer = 0;
		let stopped = false;
		const busy = () => saving.current.open > 0 || dragging.current;
		const later = delay => {
			window.clearTimeout(timer);
			timer = window.setTimeout(() => void sync(), delay);
		};
		const sync = async () => {
			if (stopped || document.visibilityState !== 'visible') return;
			if (busy()) {
				later(700);
				return;
			}
			const { seq } = saving.current;
			const request = reloadRef.current;
			try {
				const ui = boardPayloadToUi(await fetchWhatsAppBoard(accountId));
				// A full load started, or something was changed here meanwhile: this copy is old.
				if (stopped || request !== reloadRef.current) return;
				if (busy() || seq !== saving.current.seq) {
					later(700);
					return;
				}
				setBoard(ui.board);
				setLists(ui.lists);
				setCards(ui.cards);
			} catch {
				/* the next change or poll tries again */
			}
		};
		const off = onBoardChanged(accountId, () => later(250));
		const poll = window.setInterval(() => void sync(), POLL_MS);
		const onVisible = () => document.visibilityState === 'visible' && later(0);
		document.addEventListener('visibilitychange', onVisible);
		return () => {
			stopped = true;
			off();
			window.clearTimeout(timer);
			window.clearInterval(poll);
			document.removeEventListener('visibilitychange', onVisible);
		};
	}, [accountId]);

	const addList = useSaving(saving,
		async title => {
			if (!accountId || !title?.trim() || listCreateLock.current) return null;
			listCreateLock.current = true;
			const tempId = `temp-list-${Date.now()}`;
			const optimistic = { id: tempId, title: title.trim(), color: null, __optimistic: true };
			setLists(current => [...current, optimistic]);
			try {
				const created = await createBoardColumn(accountId, { name: title.trim() });
				const real = { id: created.id, title: created.title, color: created.color };
				setLists(current => current.map(item => (item.id === tempId ? real : item)));
				return real;
			} catch (err) {
				setLists(current => current.filter(item => item.id !== tempId));
				throw err;
			} finally {
				listCreateLock.current = false;
			}
		},
		[accountId],
	);

	const updateList = useSaving(saving,
		async (listId, updates) => {
			if (!accountId || String(listId).startsWith('temp-')) return;
			const previous = lists.find(item => item.id === listId);
			setLists(current =>
				current.map(item => (item.id === listId ? { ...item, ...updates } : item)),
			);
			try {
				await updateBoardColumn(accountId, listId, {
					name: updates.title,
					color: updates.color,
				});
			} catch (err) {
				if (previous) {
					setLists(current =>
						current.map(item => (item.id === listId ? previous : item)),
					);
				}
				throw err;
			}
		},
		[accountId, lists],
	);

	const removeList = useSaving(saving,
		async listId => {
			if (!accountId || String(listId).startsWith('temp-')) return;
			const prevLists = lists;
			const prevCards = cards;
			setLists(current => current.filter(item => item.id !== listId));
			setCards(current => current.filter(item => item.listId !== listId));
			try {
				await deleteBoardColumn(accountId, listId);
			} catch (err) {
				setLists(prevLists);
				setCards(prevCards);
				throw err;
			}
		},
		[accountId, cards, lists],
	);

	const addCard = useSaving(saving,
		async (listId, title, options = {}) => {
			if (!accountId || !listId || !title?.trim()) return null;
			if (String(listId).startsWith('temp-')) {
				throw new Error('Column is still saving');
			}
			const lockKey = `${listId}:${title.trim().toLowerCase()}`;
			if (cardCreateLock.current.has(lockKey)) return null;
			cardCreateLock.current.add(lockKey);

			const {
				description = '',
				images = [],
				dueDate = null,
				labels = [],
				isStarred = false,
			} = options;

			const tempId = `temp-card-${Date.now()}`;
			const optimistic = toUiCard(
				{
					id: tempId,
					listId,
					title: title.trim(),
					description,
					dueDate,
					labels,
					isStarred,
					attachments: images.map((url, index) => ({
						id: `tmp-att-${index}`,
						url,
						name: `Image ${index + 1}`,
					})),
					coverImage: images[0] || null,
				},
				{ __optimistic: true },
			);
			setCards(current => [...current, optimistic]);

			try {
				// CreateBoardCardDto only allows title/description/columnId/dueAt/… —
				// isStarred + labels belong on PATCH (UpdateBoardCardDto).
				const created = await createBoardCard(accountId, {
					columnId: listId,
					title: title.trim(),
					description: description || '',
					dueAt: dueDate ? new Date(dueDate).toISOString() : undefined,
				});
				let uiCard = toUiCard(created, {
					listId: created.listId || created.columnId || listId,
					description: description || created.description || '',
					dueDate: dueDate || created.dueDate || null,
					labels: labels.length ? labels : created.labels || [],
					isStarred,
				});
				const needsMetaPatch =
					Boolean(isStarred) || labels.length > 0 || images.length > 0;
				if (needsMetaPatch) {
					const attachments = images.map((url, index) => ({
						id: `att-${created.id}-${index}`,
						url,
						name: `Image ${index + 1}`,
					}));
					const patch = {
						...(isStarred ? { isStarred: true } : {}),
						...(labels.length ? { labels } : {}),
						...(images.length
							? { attachments, coverImageUrl: images[0] }
							: {}),
					};
					await updateBoardCard(accountId, created.id, patch);
					uiCard = {
						...uiCard,
						...(images.length ? { attachments, coverImage: images[0] } : {}),
						...(labels.length ? { labels } : {}),
						isStarred: Boolean(isStarred),
					};
				}
				setCards(current =>
					current.map(item => (item.id === tempId ? uiCard : item)),
				);
				return uiCard;
			} catch (err) {
				setCards(current => current.filter(item => item.id !== tempId));
				throw err;
			} finally {
				cardCreateLock.current.delete(lockKey);
			}
		},
		[accountId],
	);

	const patchCard = useSaving(saving,
		async (cardId, updates) => {
			if (!accountId || !cardId || String(cardId).startsWith('temp-')) return;
			if (deletingCardIds.current.has(cardId)) return;
			let previous = null;
			setCards(current => {
				previous = current.find(item => item.id === cardId) || null;
				return current.map(item => (item.id === cardId ? { ...item, ...updates } : item));
			});
			try {
				await updateBoardCard(accountId, cardId, {
					title: updates.title,
					description: updates.description,
					columnId: updates.listId,
					isStarred: updates.isStarred,
					priority: updates.priority,
					isCompleted: updates.isCompleted,
					labels: updates.labels,
					checklist: updates.checklist,
					comments: updates.comments,
					attachments: updates.attachments,
					coverImageUrl: updates.coverImage,
					dueAt:
						updates.dueDate === undefined
							? undefined
							: updates.dueDate
								? new Date(updates.dueDate).toISOString()
								: null,
				});
			} catch (err) {
				if (deletingCardIds.current.has(cardId)) return;
				if (previous) {
					setCards(current =>
						current.map(item => (item.id === cardId ? previous : item)),
					);
				}
				throw err;
			}
		},
		[accountId],
	);

	const removeCard = useSaving(saving,
		async cardId => {
			if (!accountId || String(cardId).startsWith('temp-')) return;
			deletingCardIds.current.add(cardId);
			let snapshot = [];
			setCards(current => {
				snapshot = current;
				return current.filter(item => item.id !== cardId);
			});
			try {
				await deleteBoardCard(accountId, cardId);
			} catch (err) {
				setCards(snapshot);
				throw err;
			} finally {
				deletingCardIds.current.delete(cardId);
			}
		},
		[accountId],
	);

	const persistColumnOrder = useSaving(saving,
		async orderedLists => {
			if (!accountId) return;
			const ids = orderedLists.map(item => item.id).filter(id => !String(id).startsWith('temp-'));
			await reorderBoardColumns(accountId, ids);
		},
		[accountId],
	);

	const persistCardMove = useSaving(saving,
		async (cardId, columnId, cardIdsInColumn) => {
			if (!accountId || String(cardId).startsWith('temp-')) return;
			const run = async () => {
				await moveBoardCard(accountId, cardId, { columnId });
				if (cardIdsInColumn?.length) {
					await reorderBoardCards(
						accountId,
						columnId,
						cardIdsInColumn.filter(id => !String(id).startsWith('temp-')),
					);
				}
			};
			const next = moveQueue.current.then(run, run);
			moveQueue.current = next.catch(() => undefined);
			return next;
		},
		[accountId],
	);

	return {
		accountId,
		board,
		lists,
		cards,
		setLists,
		setCards,
		loading,
		error,
		reload,
		setDragging,
		addList,
		updateList,
		removeList,
		addCard,
		patchCard,
		removeCard,
		persistColumnOrder,
		persistCardMove,
	};
}

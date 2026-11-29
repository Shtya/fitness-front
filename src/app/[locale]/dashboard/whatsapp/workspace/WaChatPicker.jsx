'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Search, Send } from 'lucide-react';
import { conversationTitle, conversationAvatarUrl, foldWhatsAppSearchText, shouldAutoFocusTextEntry } from '../whatsapp-utils';
import { fetchConversations } from '../hooks/useWhatsAppQueries';
import { Avatar } from './WaAvatar';

/** Rows drawn at first; more follow as you scroll (a full list of avatars made scrolling stutter). */
const FIRST_BATCH = 40;
const NEXT_BATCH = 40;
const SERVER_SEARCH_DELAY = 250;

/**
 * Searchable chat list used by "Send to", story share and contact share.
 *
 * The list you scroll is the chats already loaded; a search also asks the server (the same
 * search as the chat list), so it finds every chat on the account, not only the loaded ones.
 * Pass `accountId` to turn that on and `filterServerItem` to drop results the caller excludes.
 */
export function WaChatPicker({
	items,
	locale,
	onPick,
	busyId = '',
	emptyText,
	actionIcon,
	limit = 300,
	autoFocus = false,
	accountId = '',
	filterServerItem = null,
}) {
	const [query, setQuery] = useState('');
	const [desktopFocus] = useState(() => shouldAutoFocusTextEntry(typeof window === 'undefined' ? null : window));
	const [shown, setShown] = useState(FIRST_BATCH);
	const [server, setServer] = useState({ term: '', items: [], loading: false });
	const listRef = useRef(null);
	const sentinelRef = useRef(null);
	const ar = locale === 'ar';

	useEffect(() => {
		if (desktopFocus || typeof document === 'undefined') return;
		const active = document.activeElement;
		if (active instanceof HTMLElement && (active.matches('input, textarea') || active.isContentEditable)) {
			active.blur();
		}
	}, [desktopFocus]);

	const term = foldWhatsAppSearchText(query);

	// a new search starts at the top with a short list again
	useEffect(() => {
		setShown(FIRST_BATCH);
		if (listRef.current) listRef.current.scrollTop = 0;
	}, [term]);

	// the server search, a moment after typing stops
	useEffect(() => {
		const raw = query.trim();
		if (!accountId || raw.length < 2) {
			setServer({ term: '', items: [], loading: false });
			return undefined;
		}
		let cancelled = false;
		setServer(current => ({ ...current, loading: true }));
		const timer = window.setTimeout(() => {
			fetchConversations(accountId, { search: raw, limit: 60 })
				.then(({ items: found }) => {
					if (!cancelled) setServer({ term: raw, items: found || [], loading: false });
				})
				.catch(() => {
					if (!cancelled) setServer(current => ({ ...current, loading: false }));
				});
		}, SERVER_SEARCH_DELAY);
		return () => {
			cancelled = true;
			window.clearTimeout(timer);
		};
	}, [query, accountId]);

	// titles and phones folded once per list, not on every keystroke
	const index = useMemo(
		() =>
			(items || []).map(item => ({
				item,
				title: foldWhatsAppSearchText(conversationTitle(item)),
				phone: foldWhatsAppSearchText(
					item.phoneNumber || item.contactPhone || item.contact?.phoneNumber || item.providerChatId || '',
				),
			})),
		[items],
	);

	const rows = useMemo(() => {
		if (!term) return index.slice(0, limit).map(entry => entry.item);
		const local = index
			.filter(entry => entry.title.includes(term) || entry.phone.includes(term))
			.map(entry => entry.item);
		const seen = new Set(local.map(item => item.id));
		const extra = (server.items || []).filter(
			item => item?.id && !seen.has(item.id) && (!filterServerItem || filterServerItem(item)),
		);
		return [...local, ...extra].slice(0, limit);
	}, [index, term, limit, server.items, filterServerItem]);

	// draw more rows when the end of the list comes into view
	useEffect(() => {
		const sentinel = sentinelRef.current;
		if (!sentinel || shown >= rows.length || typeof IntersectionObserver === 'undefined') return undefined;
		const observer = new IntersectionObserver(
			entries => {
				if (entries.some(entry => entry.isIntersecting)) setShown(current => current + NEXT_BATCH);
			},
			{ root: listRef.current, rootMargin: '240px' },
		);
		observer.observe(sentinel);
		return () => observer.disconnect();
	}, [shown, rows.length]);

	const busy = Boolean(busyId);
	const visible = rows.slice(0, shown);
	const searching = Boolean(term) && server.loading;

	return (
		<>
			<div className="wa-dx__search-wrap">
				<label className="wa-dx__search">
					{searching ? (
						<Loader2 size={16} className="animate-spin" aria-hidden="true" />
					) : (
						<Search size={16} strokeWidth={2.2} aria-hidden="true" />
					)}
					<input
						type="search"
						value={query}
						autoFocus={autoFocus && desktopFocus}
						onChange={event => setQuery(event.target.value)}
						placeholder={ar ? 'ابحث باسم أو رقم' : 'Search name or number'}
						aria-label={ar ? 'ابحث عن محادثة' : 'Search chats'}
					/>
				</label>
			</div>
			<div ref={listRef} className="wa-dx__list wa-chat-picker__list wa-ui-scroll nice-scroll">
				{visible.length ? (
					<>
						{visible.map(item => {
							const title = conversationTitle(item);
							const isGroup = item.type === 'group' || String(item.providerChatId || '').endsWith('@g.us');
							const phone = String(item.contact?.phoneNumber || item.phoneNumber || '').trim();
							const sub = isGroup ? (ar ? 'جروب' : 'Group') : phone && !title.includes(phone) ? phone : '';
							const sending = busyId && busyId === item.id;
							return (
								<button
									key={item.id}
									type="button"
									disabled={busy}
									onClick={() => onPick(item)}
									className={`wa-dx__row${sending ? ' is-busy' : ''}`}
								>
									<Avatar label={title} size={10} src={conversationAvatarUrl(item)} isGroup={isGroup} />
									<span className="wa-dx__row-copy">
										<span className="wa-dx__row-title wa-privacy-identity" dir="auto">
											{title}
										</span>
										{sub ? (
											<span className="wa-dx__row-sub wa-privacy-identity" dir={isGroup ? 'auto' : 'ltr'}>
												{sub}
											</span>
										) : null}
									</span>
									<span className="wa-dx__row-action" aria-hidden="true">
										{sending ? (
											<Loader2 size={17} className="animate-spin" />
										) : (
											actionIcon || <Send size={16} strokeWidth={2.2} />
										)}
									</span>
								</button>
							);
						})}
						{shown < rows.length ? <span ref={sentinelRef} className="wa-chat-picker__more" aria-hidden="true" /> : null}
					</>
				) : searching ? (
					<div className="wa-dx__empty">
						<Loader2 size={22} className="animate-spin" aria-hidden="true" />
						<p>{ar ? 'بندوّر في كل المحادثات…' : 'Searching all chats…'}</p>
					</div>
				) : (
					<div className="wa-dx__empty">
						<Search size={22} strokeWidth={1.8} aria-hidden="true" />
						<p>{term ? (ar ? 'لا نتائج لهذا البحث' : 'No chats match your search') : emptyText}</p>
					</div>
				)}
			</div>
		</>
	);
}

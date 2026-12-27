'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
	Bookmark,
	Check,
	Clock3,
	ArrowLeft,
	ArrowRight,
	Code2,
	Copy,
	Eye,
	FileDown,
	FilePlus2,
	History,
	Link2,
	Loader2,
	PanelLeftClose,
	PanelLeftOpen,
	PanelRightClose,
	PanelRightOpen,
	PilcrowLeft,
	PilcrowRight,
	Languages,
	Pencil,
	Share2,
	Trash2,
	Users,
	X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useLocale } from 'next-intl';
import api from '@/utils/axios';
import { detectDominantDir } from '@/lib/smart-document/structure';
import { withoutMedia } from '@/lib/smart-document/embedded-media';
import { withoutFrame } from '@/lib/smart-document/markdown-frame';
import MarkdownVisualEditor from './MarkdownVisualEditor';
import TypographyPanel from './TypographyPanel';
import WordLookup, { captureLookup } from './WordLookup';
import { downloadWordDocument } from './export-document';
import { htmlToPlainText, isHtmlSource } from './source-format';
import { normalizeDirection, textDirection } from './bidi';
import { FONT_VARIABLE_CLASSES, TYPOGRAPHY_DEFAULTS, normalizeTypography, typographyStyle } from './typography';
import './smart-document.css';

const HISTORY_CAP = 40;
/** With remoteSync the database keeps every document; the local list is only a cache of it. */
const REMOTE_HISTORY_CAP = 300;
const REMOTE_PUSH_MS = 700;
// Below this width the history list floats over the document instead of taking a column.
const NARROW_QUERY = '(max-width: 900px)';

function isNarrow() {
	return typeof window !== 'undefined' && Boolean(window.matchMedia?.(NARROW_QUERY).matches);
}
const AUTOSAVE_MS = 900;
const SNAPSHOT_IDLE_MS = 4500;

function uid() {
	return `d_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function titleFromSource(raw) {
	const source = isHtmlSource(raw) ? htmlToPlainText(raw) : withoutFrame(raw || '');
	const lines = source
		.replace(/\r\n/g, '\n')
		.split('\n')
		.map((l) => l.trim())
		.filter(Boolean);
	for (const line of lines) {
		const h = line.match(/^#{1,6}\s+(.+)$/);
		if (h) return h[1].slice(0, 72);
		if (line.length >= 3) return line.replace(/^[*_`>#\-\d.\s]+/, '').slice(0, 72) || line.slice(0, 72);
	}
	return 'Untitled';
}

function readJson(key, fallback) {
	try {
		const raw = localStorage.getItem(key);
		if (!raw) return fallback;
		return JSON.parse(raw);
	} catch {
		return fallback;
	}
}

function writeJson(key, value) {
	try {
		localStorage.setItem(key, JSON.stringify(value));
	} catch {
		/* quota */
	}
}

function formatWhen(ts, labels) {
	if (!ts) return '';
	const d = new Date(ts);
	const now = Date.now();
	const diff = now - d.getTime();
	if (diff < 60_000) return labels.justNow || 'Just now';
	if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}${labels.minAgo || 'm'}`;
	if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}${labels.hourAgo || 'h'}`;
	return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatVisitTime(visit, locale) {
	const stamp = typeof visit?.stamp === 'string' ? visit.stamp : '';
	if (stamp && !/^\d{4}-\d{2}-\d{2}T/.test(stamp)) return stamp;
	const raw = visit?.at || stamp;
	if (!raw) return '—';
	const d = new Date(raw);
	if (Number.isNaN(d.getTime())) return String(raw);
	try {
		return d.toLocaleString(locale === 'ar' ? 'ar-EG' : 'en-GB', {
			timeZone: 'Africa/Cairo',
			year: 'numeric',
			month: 'short',
			day: 'numeric',
			hour: '2-digit',
			minute: '2-digit',
			second: '2-digit',
			hour12: false,
		});
	} catch {
		return d.toISOString();
	}
}

function visitLocationLabel(visit, labels) {
	const loc = String(visit?.location || '').trim();
	if (loc) {
		if (/local network/i.test(loc)) {
			return labels.shareVisitLocal || 'Local network (this device / LAN)';
		}
		return loc;
	}
	const ip = String(visit?.ip || '');
	if (!ip || ip === 'unknown' || ip === '::1' || ip === '127.0.0.1' || ip.startsWith('192.168.') || ip.startsWith('10.')) {
		return labels.shareVisitLocal || 'Local network (this device / LAN)';
	}
	return labels.shareVisitUnknownLocation || 'Unknown location';
}

function visitBrowserLine(visit, labels) {
	const parts = [visit?.browser, visit?.os, visit?.device].filter(Boolean);
	if (parts.length) return parts.join(' · ');
	return labels.shareVisitUnknownBrowser || 'Unknown browser';
}

function visitDeviceLine(visit) {
	return [visit?.platform, visit?.screen, visit?.timezone, visit?.language].filter(Boolean).join(' · ');
}

/**
 * `doc` switches the editor to one externally stored document (e.g. a Learn lecture): it opens
 * `doc.content`, reports edits through `onDocChange(content)` (debounced, flushed on blur /
 * hide / unmount) and keeps nothing but the typography settings in localStorage.
 * Without it the editor manages its own local history, as on the Documents tab.
 */
export default function SmartDocumentEditor({
	placeholder = 'Write Markdown…',
	storageKey = 'so7ba:smart-document',
	labels = {},
	doc = null,
	onDocChange,
	showHistory = true,
	showShare = true,
	initialMode = 'edit',
	compactChrome = false,
	toolbarStart = null,
	toolbarEnd = null,
	onStats,
	// Keep the history in the signed-in user's account (database); the browser copy is a cache.
	remoteSync = false,
	// Phone: a back arrow before the title (the host hides its own header and tab bar).
	onBack = null,
}) {
	const locale = useLocale();
	const controlled = Boolean(doc);
	const synced = remoteSync && !controlled;
	const historyCap = synced ? REMOTE_HISTORY_CAP : HISTORY_CAP;
	const onDocChangeRef = useRef(onDocChange);
	onDocChangeRef.current = onDocChange;
	const savedContentRef = useRef(doc ? String(doc.content || '') : '');
	const draftKey = `${storageKey}:draft`;
	const historyKey = `${storageKey}:history`;
	const activeIdKey = `${storageKey}:activeId`;
	const typographyKey = `${storageKey}:typography`;
	const sharesKey = `${storageKey}:shares`;
	const directionKey = `${storageKey}:direction`;
	const modeKey = `${storageKey}:mode`;
	const scrollKey = `${storageKey}:scroll`;

	const [mode, setMode] = useState(initialMode === 'preview' ? 'preview' : 'edit'); // edit | preview
	// Reading direction of the whole document: auto (each block by its first letter) | rtl | ltr.
	const [direction, setDirection] = useState('auto');
	const [text, setText] = useState('');
	const [activeId, setActiveId] = useState(null);
	const [history, setHistory] = useState([]);
	const [historyOpen, setHistoryOpen] = useState(true);
	const [ready, setReady] = useState(false);
	const [savedFlash, setSavedFlash] = useState(false);
	const [docDir, setDocDir] = useState('ltr');
	const [typography, setTypography] = useState(TYPOGRAPHY_DEFAULTS);
	const [docVersion, setDocVersion] = useState(0);
	const [renamingId, setRenamingId] = useState(null);
	const [copiedId, setCopiedId] = useState(null);
	const [renameDraft, setRenameDraft] = useState('');
	const [peek, setPeek] = useState(null);
	const [offer, setOffer] = useState(null);
	const [shelfOpen, setShelfOpen] = useState(false);
	const [shareTokens, setShareTokens] = useState({});
	const [sharing, setSharing] = useState(false);
	const [exporting, setExporting] = useState(false);
	const [shareCopied, setShareCopied] = useState(false);
	const [visitsOpen, setVisitsOpen] = useState(false);
	const [visitsLoading, setVisitsLoading] = useState(false);
	const [visitRows, setVisitRows] = useState([]);
	const renameRef = useRef(null);

	const textRef = useRef('');
	const activeIdRef = useRef(null);
	const dirtyRef = useRef(false);
	const lastSnapHashRef = useRef('');
	const saveTimer = useRef(null);
	const snapTimer = useRef(null);
	const pushTimers = useRef(new Map());
	const taRef = useRef(null);

	/** Send one history entry to the account (debounced per document; the next open retries a failure). */
	const pushDoc = useCallback(
		(entry) => {
			if (!synced || !entry?.id || !String(entry.content || '').trim()) return;
			const timers = pushTimers.current;
			if (timers.has(entry.id)) clearTimeout(timers.get(entry.id).timer);
			const send = () => {
				timers.delete(entry.id);
				api
					.put(`/smart-documents/docs/${encodeURIComponent(entry.id)}`, {
						title: entry.title,
						titleLocked: Boolean(entry.titleLocked),
						content: entry.content,
						updatedAt: entry.updatedAt || Date.now(),
					})
					.catch(() => {
						// offline / server down: the local copy is kept and the next sync sends it again
						setRemoteState('offline');
					});
			};
			timers.set(entry.id, { timer: setTimeout(send, REMOTE_PUSH_MS), send });
		},
		[synced],
	);

	// Leaving the editor (another tab, closing the pane) sends what is still waiting.
	useEffect(() => {
		const timers = pushTimers.current;
		return () => {
			for (const { timer, send } of [...timers.values()]) {
				clearTimeout(timer);
				send();
			}
		};
	}, []);

	const removeRemoteDoc = useCallback(
		(id) => {
			if (!synced || !id) return;
			const timers = pushTimers.current;
			if (timers.has(id)) {
				clearTimeout(timers.get(id).timer);
				timers.delete(id);
			}
			api.delete(`/smart-documents/docs/${encodeURIComponent(id)}`).catch(() => {
				toast.error(locale === 'ar' ? 'ماتمسحش من حسابك، جرّب تاني' : 'Could not delete it from your account — try again');
			});
		},
		[synced, locale],
	);
	const canvasRef = useRef(null);

	const countable = useMemo(() => {
		const words = withoutMedia(text);
		return isHtmlSource(words) ? htmlToPlainText(words) : words;
	}, [text]);
	const wordCount = useMemo(() => {
		const t = countable.trim();
		return t ? t.split(/\s+/).length : 0;
	}, [countable]);
	const charCount = countable.replace(/\s+/g, ' ').trim().length;
	const readMins = wordCount === 0 ? 0 : Math.max(1, Math.round(wordCount / 180));
	const countFmt = useMemo(
		() => new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US'),
		[locale],
	);
	const activeDoc = useMemo(
		() => (activeId ? history.find((h) => h.id === activeId) || null : null),
		[activeId, history],
	);
	const chromeTitle = controlled
		? doc.title || labels.untitled || 'Untitled'
		: activeDoc?.title || titleFromSource(text) || labels.untitled || 'Untitled';
	const uiDir = locale === 'ar' ? 'rtl' : 'ltr';
	const tableToolLabels = useMemo(
		() =>
			locale === 'ar'
				? {
						resizeColumn: 'غيّر عرض العمود',
						rowActions: 'أوامر الصف',
						rowUp: 'طلّعه لفوق',
						rowDown: 'نزّله لتحت',
						rowInsertBelow: 'صف جديد تحته',
						rowDuplicate: 'كرّر الصف',
						rowDelete: 'امسح الصف',
						bookmarks: 'العلامات',
						addBookmark: 'علّم السطر ده',
						removeBookmark: 'شيل العلامة',
						bookmarkMissing: 'السطر ده اتغيّر',
					}
				: {
						bookmarks: 'Bookmarks',
						addBookmark: 'Bookmark this line',
						removeBookmark: 'Remove bookmark',
						bookmarkMissing: 'This line was changed',
					},
		[locale],
	);

	const persistDraft = useCallback(
		(nextText, nextId) => {
			writeJson(draftKey, { content: nextText, updatedAt: Date.now(), id: nextId || null });
			if (nextId) localStorage.setItem(activeIdKey, nextId);
		},
		[draftKey, activeIdKey],
	);

	const upsertHistory = useCallback(
		(content, idHint) => {
			const trimmed = String(content || '');
			if (!trimmed.trim()) return null;
			const hash = trimmed;
			if (hash === lastSnapHashRef.current && idHint && idHint === activeIdRef.current) {
				return idHint;
			}

			const now = Date.now();
			let nextId = idHint || activeIdRef.current || uid();

			setHistory((prev) => {
				const list = Array.isArray(prev) ? [...prev] : [];
				const existing = list.find((h) => h.id === nextId);
				const title = existing?.titleLocked && existing.title ? existing.title : titleFromSource(trimmed);
				const entry = {
					id: nextId,
					title,
					titleLocked: Boolean(existing?.titleLocked),
					content: trimmed,
					updatedAt: now,
				};
				const without = list.filter((h) => h.id !== nextId);
				without.unshift(entry);
				const capped = without.slice(0, historyCap);
				writeJson(historyKey, capped);
				pushDoc(entry);
				return capped;
			});

			lastSnapHashRef.current = hash;
			activeIdRef.current = nextId;
			setActiveId(nextId);
			localStorage.setItem(activeIdKey, nextId);
			persistDraft(trimmed, nextId);

			setSavedFlash(true);
			window.setTimeout(() => setSavedFlash(false), 1200);
			return nextId;
		},
		[historyKey, activeIdKey, persistDraft, historyCap, pushDoc],
	);

	/* Load once */
	useEffect(() => {
		if (controlled) {
			const initial = String(doc.content || '');
			textRef.current = initial;
			activeIdRef.current = doc.id || null;
			savedContentRef.current = initial;
			setText(initial);
			setActiveId(doc.id || null);
			setHistory([]);
			setDocDir(detectDominantDir(initial));
			setTypography(normalizeTypography(readJson(typographyKey, null)));
			setHistoryOpen(false);
			setReady(true);
			return;
		}
		const draft = readJson(draftKey, null);
		const hist = readJson(historyKey, []);
		const savedId = localStorage.getItem(activeIdKey);
		const list = Array.isArray(hist) ? hist : [];
		setHistory(list);

		let initial = '';
		let id = null;
		if (draft?.content != null) {
			initial = String(draft.content);
			id = draft.id || savedId || null;
		} else if (savedId && list.length) {
			const found = list.find((h) => h.id === savedId);
			if (found) {
				initial = found.content;
				id = found.id;
			}
		} else if (list[0]) {
			initial = list[0].content;
			id = list[0].id;
		}

		textRef.current = initial;
		activeIdRef.current = id;
		lastSnapHashRef.current = initial.trim() ? initial : '';
		setText(initial);
		setActiveId(id);
		setDocDir(detectDominantDir(initial));
		setTypography(normalizeTypography(readJson(typographyKey, null)));
		setShareTokens(readJson(sharesKey, {}) || {});
		if (isNarrow()) setHistoryOpen(false);
		setReady(true);
		// A controlled editor is remounted (key) for another document; it loads once.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [draftKey, historyKey, activeIdKey, typographyKey, sharesKey]);

	/*
	 * Account sync, once per open: the browser's copies go up (the newer copy of each wins on the
	 * server, which also brings back documents that were only ever shared), the merged list comes
	 * back and becomes the history. The local list opened instantly; this only refines it.
	 */
	const [remoteState, setRemoteState] = useState('idle');
	const [syncTick, setSyncTick] = useState(0);
	const lastSyncRef = useRef(0);
	useEffect(() => {
		if (!synced) return undefined;
		const again = (minGap) => {
			if (Date.now() - lastSyncRef.current < minGap) return;
			setSyncTick((n) => n + 1);
		};
		const onOnline = () => again(0);
		const onVisible = () => {
			if (document.visibilityState === 'visible') again(15000);
		};
		window.addEventListener('online', onOnline);
		document.addEventListener('visibilitychange', onVisible);
		window.addEventListener('focus', onVisible);
		return () => {
			window.removeEventListener('online', onOnline);
			document.removeEventListener('visibilitychange', onVisible);
			window.removeEventListener('focus', onVisible);
		};
	}, [synced]);
	useEffect(() => {
		if (!synced || remoteState !== 'offline') return undefined;
		const id = window.setInterval(() => setSyncTick((n) => n + 1), 30000);
		return () => window.clearInterval(id);
	}, [synced, remoteState]);
	useEffect(() => {
		if (!synced || !ready) return undefined;
		lastSyncRef.current = Date.now();
		let cancelled = false;
		const local = readJson(historyKey, []);
		const outgoing = Array.isArray(local) ? local.filter((h) => h && h.id && String(h.content || '').trim()) : [];
		// Typing that never reached a history snapshot lives only in the draft.
		const draft = readJson(draftKey, null);
		if (draft?.id && String(draft.content || '').trim()) {
			const entry = outgoing.find((h) => h.id === draft.id);
			if (!entry) {
				outgoing.unshift({ id: draft.id, title: titleFromSource(draft.content), content: draft.content, updatedAt: draft.updatedAt || Date.now() });
			} else if (entry.content !== draft.content && (draft.updatedAt || 0) > (entry.updatedAt || 0)) {
				Object.assign(entry, { content: draft.content, updatedAt: draft.updatedAt });
				if (!entry.titleLocked) entry.title = titleFromSource(draft.content);
			}
		}
		setRemoteState('syncing');
		api
			.post('/smart-documents/docs/sync', { docs: outgoing })
			.then(({ data }) => {
				if (cancelled || !Array.isArray(data)) return;
				const merged = data.slice(0, historyCap);
				setHistory(merged);
				writeJson(historyKey, merged);
				setRemoteState('synced');
				if (dirtyRef.current) return; // the user is typing: never swap the page under them
				const current = String(textRef.current || '');
				const activeId = activeIdRef.current;
				const fromServer = activeId ? merged.find((h) => h.id === activeId) : null;
				const sent = activeId ? outgoing.find((h) => h.id === activeId) : null;
				let show = null;
				if (!current.trim() && merged[0]) show = merged[0];
				else if (fromServer && fromServer.content !== current && (fromServer.updatedAt || 0) > (sent?.updatedAt || 0)) show = fromServer;
				if (!show) return;
				textRef.current = show.content;
				activeIdRef.current = show.id;
				lastSnapHashRef.current = show.content;
				setText(show.content);
				setActiveId(show.id);
				setDocDir(detectDominantDir(show.content));
				persistDraft(show.content, show.id);
				setDocVersion((v) => v + 1);
			})
			.catch(() => {
				if (!cancelled) setRemoteState('offline');
			});
		return () => {
			cancelled = true;
		};
		// On open, then again when back online / back on the page / retrying a failed save.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [synced, ready, syncTick]);

	useEffect(() => {
		try {
			setDirection(normalizeDirection(localStorage.getItem(directionKey)));
		} catch {
			/* default: auto */
		}
	}, [directionKey]);

	/* Edit or Preview: the last one used comes back, instead of always starting in Edit. */
	useEffect(() => {
		try {
			const saved = localStorage.getItem(modeKey);
			if (saved === 'edit' || saved === 'preview') setMode(saved);
		} catch {
			/* default mode */
		}
	}, [modeKey]);

	const chooseMode = useCallback(
		(next) => {
			setMode(next);
			try {
				localStorage.setItem(modeKey, next);
			} catch {
				/* applies to this visit */
			}
		},
		[modeKey],
	);

	/*
	 * Each document remembers where it was scrolled to, separately for Edit and Preview, so
	 * leaving and coming back (or opening it again from the history) lands on the same spot.
	 */
	const scrollTarget = useCallback(
		() => (mode === 'edit' ? taRef.current : canvasRef.current),
		[mode],
	);
	useEffect(() => {
		if (!ready || !activeId) return undefined;
		const docKey = String(activeId);
		const saved = readJson(scrollKey, {}) || {};
		const wanted = Number(saved?.[docKey]?.[mode]) || 0;
		let userMoved = false;
		const timers = [];
		// The Preview lays out after parsing; try a few times until the page is tall enough.
		const restore = () => {
			const el = scrollTarget();
			if (!el || userMoved) return;
			if (!wanted) {
				// Not read before: start at the top, not where the last document was left.
				el.scrollTop = 0;
				return;
			}
			if (el.scrollHeight - el.clientHeight >= wanted - 4) el.scrollTop = wanted;
		};
		[0, 60, 180, 420, 900].forEach((delay) => timers.push(window.setTimeout(restore, delay)));
		let saveTimer = null;
		const el = scrollTarget();
		const onScroll = () => {
			if (saveTimer) return;
			saveTimer = window.setTimeout(() => {
				saveTimer = null;
				const target = scrollTarget();
				if (!target) return;
				const all = readJson(scrollKey, {}) || {};
				all[docKey] = { ...(all[docKey] || {}), [mode]: Math.round(target.scrollTop), at: Date.now() };
				// Keep the most recent 200 documents.
				const keys = Object.keys(all);
				if (keys.length > 200) {
					keys
						.sort((a, b) => (all[a]?.at || 0) - (all[b]?.at || 0))
						.slice(0, keys.length - 200)
						.forEach((key) => delete all[key]);
				}
				writeJson(scrollKey, all);
			}, 200);
		};
		const markUser = () => {
			userMoved = true;
		};
		el?.addEventListener('scroll', onScroll, { passive: true });
		el?.addEventListener('wheel', markUser, { passive: true });
		el?.addEventListener('touchstart', markUser, { passive: true });
		el?.addEventListener('keydown', markUser);
		return () => {
			timers.forEach((timer) => window.clearTimeout(timer));
			if (saveTimer) window.clearTimeout(saveTimer);
			el?.removeEventListener('scroll', onScroll);
			el?.removeEventListener('wheel', markUser);
			el?.removeEventListener('touchstart', markUser);
			el?.removeEventListener('keydown', markUser);
		};
	}, [ready, activeId, mode, docVersion, scrollKey, scrollTarget]);

	const chooseDirection = useCallback(
		(next) => {
			const value = normalizeDirection(next);
			setDirection(value);
			try {
				localStorage.setItem(directionKey, value);
			} catch {
				/* applies to this visit */
			}
		},
		[directionKey],
	);

	const onStatsRef = useRef(onStats);
	onStatsRef.current = onStats;
	useEffect(() => {
		onStatsRef.current?.({ words: wordCount, chars: charCount, readMins, saved: savedFlash });
	}, [wordCount, charCount, readMins, savedFlash]);

	const activeShareToken = activeId ? shareTokens[activeId] || null : null;

	const rememberShareToken = useCallback(
		(docId, token) => {
			if (!docId || !token) return;
			setShareTokens((prev) => {
				const next = { ...(prev || {}), [docId]: token };
				writeJson(sharesKey, next);
				return next;
			});
		},
		[sharesKey],
	);

	const buildShareUrl = useCallback(
		(token) => {
			if (typeof window === 'undefined' || !token) return '';
			return `${window.location.origin}/${locale}/d/${token}`;
		},
		[locale],
	);

	const updateTypography = useCallback(
		(next) => {
			const normalized = normalizeTypography(next);
			setTypography(normalized);
			writeJson(typographyKey, normalized);
		},
		[typographyKey],
	);

	const shellStyle = useMemo(() => typographyStyle(typography), [typography]);

	/** Controlled: hand the content to the owner if it changed since the last hand-off. */
	const emitDocChange = useCallback(() => {
		const current = String(textRef.current || '');
		if (current === savedContentRef.current) return;
		savedContentRef.current = current;
		onDocChangeRef.current?.(current);
		setSavedFlash(true);
		window.setTimeout(() => setSavedFlash(false), 1200);
	}, []);

	const scheduleAutosave = useCallback(
		(next) => {
			if (controlled) {
				if (saveTimer.current) clearTimeout(saveTimer.current);
				saveTimer.current = setTimeout(emitDocChange, AUTOSAVE_MS);
				return;
			}
			dirtyRef.current = true;
			if (saveTimer.current) clearTimeout(saveTimer.current);
			saveTimer.current = setTimeout(() => {
				persistDraft(next, activeIdRef.current);
			}, AUTOSAVE_MS);

			if (snapTimer.current) clearTimeout(snapTimer.current);
			snapTimer.current = setTimeout(() => {
				if (!dirtyRef.current) return;
				upsertHistory(next, activeIdRef.current);
				dirtyRef.current = false;
			}, SNAPSHOT_IDLE_MS);
		},
		[controlled, emitDocChange, persistDraft, upsertHistory],
	);

	const applyText = useCallback(
		(next) => {
			textRef.current = next;
			setText(next);
			setDocDir(detectDominantDir(next));
			scheduleAutosave(next);
		},
		[scheduleAutosave],
	);

	const onChange = (e) => applyText(e.target.value);

	const flushSave = useCallback(() => {
		if (controlled) {
			if (saveTimer.current) clearTimeout(saveTimer.current);
			emitDocChange();
			return;
		}
		const current = textRef.current;
		persistDraft(current, activeIdRef.current);
		if (current.trim()) {
			upsertHistory(current, activeIdRef.current);
			dirtyRef.current = false;
		}
	}, [controlled, emitDocChange, persistDraft, upsertHistory]);

	const shareActiveDocument = useCallback(async () => {
		if (sharing) return;
		flushSave();
		const content = String(textRef.current || '');
		if (!content.trim()) {
			toast.error(labels.shareEmpty || 'Write something before sharing');
			return;
		}
		let docId = activeIdRef.current;
		if (!docId) {
			docId = upsertHistory(content, null) || uid();
			activeIdRef.current = docId;
			setActiveId(docId);
		}
		const title =
			history.find((h) => h.id === docId)?.title || titleFromSource(content) || labels.untitled || 'Untitled';
		setSharing(true);
		try {
			const { data } = await api.post('/smart-documents/shares', {
				localDocId: docId,
				title,
				content,
				typography,
				token: shareTokens[docId] || null,
			});
			const token = String(data?.token || '');
			if (!token) throw new Error('no-token');
			rememberShareToken(docId, token);
			const url = buildShareUrl(token);
			try {
				await navigator.clipboard.writeText(url);
				setShareCopied(true);
				window.setTimeout(() => setShareCopied(false), 1600);
				toast.success(labels.shareCopied || 'Share link copied');
			} catch {
				toast.success(labels.shareReady || 'Share link ready');
				window.prompt(labels.shareCopyHint || 'Copy this link', url);
			}
		} catch {
			toast.error(labels.shareFailed || 'Could not create share link');
		} finally {
			setSharing(false);
		}
	}, [
		sharing,
		flushSave,
		upsertHistory,
		history,
		labels,
		typography,
		shareTokens,
		rememberShareToken,
		buildShareUrl,
	]);

	const copyExistingShareLink = useCallback(async () => {
		if (!activeShareToken) {
			void shareActiveDocument();
			return;
		}
		const url = buildShareUrl(activeShareToken);
		try {
			await navigator.clipboard.writeText(url);
			setShareCopied(true);
			window.setTimeout(() => setShareCopied(false), 1600);
			toast.success(labels.shareCopied || 'Share link copied');
		} catch {
			window.prompt(labels.shareCopyHint || 'Copy this link', url);
		}
	}, [activeShareToken, buildShareUrl, labels, shareActiveDocument]);

	const loadVisits = useCallback(async () => {
		if (!activeShareToken) {
			toast.error(labels.shareVisitsNeedShare || 'Share the document first');
			return;
		}
		setVisitsOpen(true);
		setVisitsLoading(true);
		try {
			const { data } = await api.get(
				`/smart-documents/shares/${encodeURIComponent(activeShareToken)}/visits`,
			);
			setVisitRows(Array.isArray(data?.visits) ? data.visits : []);
		} catch {
			toast.error(labels.shareVisitsFailed || 'Could not load visitors');
			setVisitRows([]);
		} finally {
			setVisitsLoading(false);
		}
	}, [activeShareToken, labels]);

	useEffect(() => {
		const onHide = () => {
			if (document.visibilityState === 'hidden') flushSave();
		};
		const onUnload = () => flushSave();
		document.addEventListener('visibilitychange', onHide);
		window.addEventListener('beforeunload', onUnload);
		window.addEventListener('pagehide', onUnload);
		return () => {
			document.removeEventListener('visibilitychange', onHide);
			window.removeEventListener('beforeunload', onUnload);
			window.removeEventListener('pagehide', onUnload);
			if (saveTimer.current) clearTimeout(saveTimer.current);
			if (snapTimer.current) clearTimeout(snapTimer.current);
			flushSave();
		};
	}, [flushSave]);

	const openHistoryItem = (item) => {
		flushSave();
		textRef.current = item.content;
		activeIdRef.current = item.id;
		lastSnapHashRef.current = item.content;
		setText(item.content);
		setActiveId(item.id);
		setDocDir(detectDominantDir(item.content));
		persistDraft(item.content, item.id);
		setDocVersion((v) => v + 1);
		if (isNarrow()) setHistoryOpen(false);
		if (mode === 'edit') requestAnimationFrame(() => taRef.current?.focus());
	};

	const newDocument = () => {
		flushSave();
		const id = uid();
		textRef.current = '';
		activeIdRef.current = id;
		lastSnapHashRef.current = '';
		dirtyRef.current = false;
		setText('');
		setActiveId(id);
		persistDraft('', id);
		setDocVersion((v) => v + 1);
		if (mode === 'edit') requestAnimationFrame(() => taRef.current?.focus());
	};

	const exportActiveDocument = useCallback(async () => {
		flushSave();
		const content = String(textRef.current || '');
		if (!content.trim()) {
			toast.error(labels.exportEmpty || 'Write something before exporting');
			return;
		}
		const title = controlled
			? chromeTitle
			: history.find((h) => h.id === activeIdRef.current)?.title ||
				titleFromSource(content) ||
				labels.untitled ||
				'Untitled';
		setExporting(true);
		try {
			// Prefer the live preview DOM when open — keeps tables/formatting as seen.
			let bodyHtml = '';
			if (mode === 'preview' && typeof document !== 'undefined') {
				const preview = document.querySelector('.sd-markdown-preview .ProseMirror, .sd-markdown-preview .sd-md');
				if (preview?.innerHTML?.trim()) bodyHtml = preview.innerHTML;
			}
			await Promise.resolve(
				downloadWordDocument({
					title,
					source: content,
					bodyHtml: bodyHtml || undefined,
					dir: direction === 'auto' ? docDir : direction,
					typography,
				}),
			);
			toast.success(labels.exportDone || 'Document downloaded');
		} catch (error) {
			if (error?.code === 'empty') {
				toast.error(labels.exportEmpty || 'Write something before exporting');
			} else {
				toast.error(labels.exportFailed || 'Could not export document');
			}
		} finally {
			setExporting(false);
		}
	}, [chromeTitle, controlled, direction, docDir, flushSave, history, labels, mode, typography]);

	const copyHistoryItem = async (item, e) => {
		e?.preventDefault?.();
		e?.stopPropagation?.();
		const raw = String(item?.content || '');
		const plain = isHtmlSource(raw) ? htmlToPlainText(raw) : raw;
		try {
			await navigator.clipboard.writeText(plain);
			setCopiedId(item.id);
			window.setTimeout(() => setCopiedId(current => (current === item.id ? null : current)), 1200);
		} catch {
			/* clipboard blocked */
		}
	};

	const deleteHistoryItem = (id, e) => {
		e?.stopPropagation?.();
		setHistory((prev) => {
			const next = (prev || []).filter((h) => h.id !== id);
			writeJson(historyKey, next);
			return next;
		});
		removeRemoteDoc(id);
		if (renamingId === id) {
			setRenamingId(null);
			setRenameDraft('');
		}
		try {
			localStorage.removeItem(`${storageKey}:bookmarks:${id}`);
		} catch {
			/* storage blocked */
		}
		if (activeIdRef.current === id) newDocument();
	};

	const startRename = (item, e) => {
		e?.preventDefault?.();
		e?.stopPropagation?.();
		setRenamingId(item.id);
		setRenameDraft(item.title || '');
		requestAnimationFrame(() => {
			renameRef.current?.focus();
			renameRef.current?.select();
		});
	};

	const commitRename = () => {
		const id = renamingId;
		if (!id) return;
		const nextTitle = renameDraft.trim().slice(0, 72);
		setRenamingId(null);
		setRenameDraft('');
		if (!nextTitle) return;
		setHistory((prev) => {
			const next = (prev || []).map((h) =>
				h.id === id ? { ...h, title: nextTitle, titleLocked: true, updatedAt: Date.now() } : h,
			);
			writeJson(historyKey, next);
			pushDoc(next.find((h) => h.id === id));
			return next;
		});
	};

	const cancelRename = () => {
		setRenamingId(null);
		setRenameDraft('');
	};

	const takeSelection = (host, point, open) => {
		const hit = captureLookup(host);
		if (!hit?.word) {
			if (!open) setOffer((prev) => (prev ? null : prev));
			return;
		}
		const rect = hit.rect;
		const anchor = rect && (rect.width || rect.height)
			? { x: rect.left + rect.width / 2, top: rect.top, bottom: rect.bottom }
			: { x: point.x, top: point.y, bottom: point.y };
		const payload = { word: hit.word, sentence: hit.sentence || '', ...anchor, at: Date.now() };
		if (open) {
			setOffer(null);
			setPeek(payload);
			return;
		}
		setOffer(payload);
	};

	const keepEditorFocus = (host, prior) => {
		if (!(prior instanceof HTMLElement) || !host?.contains(prior)) return;
		if (document.activeElement !== prior) prior.focus({ preventScroll: true });
	};

	if (!ready) {
		return (
			<div className={`sd-shell sd-shell--md ${FONT_VARIABLE_CLASSES}`}>
				<div className="sd-loading">{labels.loading || 'Loading editor…'}</div>
			</div>
		);
	}

	return (
		<div
			className={`sd-shell sd-shell--md is-ready ${FONT_VARIABLE_CLASSES} ${showHistory && historyOpen ? 'has-history' : ''}${controlled ? ' is-controlled' : ''}${showHistory ? '' : ' no-history'}`}
			dir={uiDir}
			style={shellStyle}
		>
			{showHistory ? (
			<aside className={`sd-history ${historyOpen ? 'is-open' : ''}`} aria-label={labels.history || 'History'}>
				<div className="sd-history-head">
					<span className="sd-history-title">
						<History size={15} strokeWidth={2} aria-hidden />
						{labels.history || 'History'}
						{history.length ? <span className="sd-history-count">{countFmt.format(history.length)}</span> : null}
					</span>
					<button type="button" className="sd-icon-btn" onClick={newDocument} title={labels.newDoc || 'New document'} aria-label={labels.newDoc || 'New document'}>
						<FilePlus2 size={16} />
					</button>
					<button
						type="button"
						className="sd-icon-btn sd-history-close"
						onClick={() => setHistoryOpen(false)}
						title={labels.hideHistory || 'Hide history'}
						aria-label={labels.hideHistory || 'Hide history'}
					>
						<X size={16} />
					</button>
				</div>
				<ul className="sd-history-list">
					{!history.length && (
						<li className="sd-history-empty">
							{synced && remoteState === 'syncing'
								? locale === 'ar'
									? 'بنجيب مستنداتك…'
									: 'Loading your documents…'
								: labels.historyEmpty || 'Autosaved drafts appear here.'}
						</li>
					)}
					{history.map((item) => {
						const itemTitle = item.title || labels.untitled || 'Untitled';
						const when = formatWhen(item.updatedAt, labels);
						return (
							<li key={item.id}>
								<div className={`sd-history-item ${item.id === activeId ? 'is-active' : ''}`}>
									{renamingId === item.id ? (
										<input
											ref={renameRef}
											className="sd-history-rename"
											value={renameDraft}
											maxLength={72}
											dir="auto"
											aria-label={labels.rename || 'Rename'}
											onChange={(e) => setRenameDraft(e.target.value)}
											onClick={(e) => e.stopPropagation()}
											onBlur={commitRename}
											onKeyDown={(e) => {
												if (e.key === 'Enter') {
													e.preventDefault();
													commitRename();
												} else if (e.key === 'Escape') {
													e.preventDefault();
													cancelRename();
												}
											}}
										/>
									) : (
										<>
											<button
												type="button"
												className="sd-history-item-open"
												title={`${itemTitle}\n${when}`}
												aria-current={item.id === activeId ? 'true' : undefined}
												onClick={() => openHistoryItem(item)}
												onDoubleClick={(e) => startRename(item, e)}
											>
												{(() => {
													// "مرجع مشروع ACG — منصة «وادي»": the name on top, what follows the dash under it.
													const [main, ...rest] = itemTitle.split(/\s[—–]\s/);
													const sub = rest.join(' — ').trim();
													return (
														<>
															<span className="sd-history-item-title" dir={textDirection(main) || 'auto'}>
																{main}
															</span>
															{sub ? (
																<span className="sd-history-item-sub" dir={textDirection(sub) || 'auto'}>
																	{sub}
																</span>
															) : null}
														</>
													);
												})()}
												<span className="sd-history-item-meta">
													<Clock3 size={11} aria-hidden />
													{when}
												</span>
											</button>
											<div className="sd-history-actions">
												<button
													type="button"
													className="sd-history-act"
													title={labels.rename || 'Rename'}
													aria-label={`${labels.rename || 'Rename'}: ${itemTitle}`}
													onClick={(e) => startRename(item, e)}
												>
													<Pencil size={13} />
												</button>
												<button
													type="button"
													className="sd-history-act sd-history-copy"
													title={labels.copy || 'Copy text'}
													aria-label={`${labels.copy || 'Copy text'}: ${itemTitle}`}
													onClick={(e) => copyHistoryItem(item, e)}
												>
													{copiedId === item.id ? <Check size={13} /> : <Copy size={13} />}
												</button>
												<button
													type="button"
													className="sd-history-act sd-history-del"
													title={labels.delete || 'Delete'}
													aria-label={`${labels.delete || 'Delete'}: ${itemTitle}`}
													onClick={(e) => deleteHistoryItem(item.id, e)}
												>
													<Trash2 size={13} />
												</button>
											</div>
										</>
									)}
								</div>
							</li>
						);
					})}
				</ul>
			</aside>
			) : null}

			<div className="sd-main">
				<header className={`sd-chrome sd-chrome--editor${compactChrome ? ' sd-chrome--compact' : ''}`} dir={uiDir}>
					{compactChrome ? <div className="sd-chrome-start">{toolbarStart}</div> : null}
					{compactChrome ? null : (
					<div className="sd-chrome-lead">
						{onBack ? (
							<button type="button" className="sd-tool-btn sd-back-btn" onClick={onBack} aria-label={locale === 'ar' ? 'رجوع' : 'Back'} title={locale === 'ar' ? 'رجوع' : 'Back'}>
								{uiDir === 'rtl' ? <ArrowRight size={19} /> : <ArrowLeft size={19} />}
							</button>
						) : null}
						{showHistory ? (
						<button
							type="button"
							className={`sd-tool-btn sd-chrome-history${historyOpen ? ' is-open' : ''}`}
							onClick={() => setHistoryOpen((v) => !v)}
							title={historyOpen ? labels.hideHistory || 'Hide history' : labels.showHistory || 'Show history'}
							aria-pressed={historyOpen}
							aria-label={historyOpen ? labels.hideHistory || 'Hide history' : labels.showHistory || 'Show history'}
						>
							{uiDir === 'rtl' ? (
								historyOpen ? <PanelRightClose size={18} /> : <PanelRightOpen size={18} />
							) : historyOpen ? (
								<PanelLeftClose size={18} />
							) : (
								<PanelLeftOpen size={18} />
							)}
						</button>
						) : null}
						<div className="sd-chrome-identity">
							{renamingId && renamingId === activeId ? (
								<input
									ref={renameRef}
									className="sd-chrome-title-input"
									value={renameDraft}
									onChange={(e) => setRenameDraft(e.target.value)}
									onBlur={commitRename}
									onKeyDown={(e) => {
										if (e.key === 'Enter') {
											e.preventDefault();
											commitRename();
										} else if (e.key === 'Escape') {
											e.preventDefault();
											cancelRename();
										}
									}}
									aria-label={labels.rename || 'Rename'}
								/>
							) : (
								<button
									type="button"
									className="sd-chrome-title"
									title={activeDoc ? labels.renameHint || 'Click to rename' : chromeTitle}
									onClick={(e) => {
										if (activeDoc) startRename(activeDoc, e);
									}}
								>
									<span dir={textDirection(chromeTitle) || 'auto'}>{chromeTitle}</span>
								</button>
							)}
							<span className="sd-chrome-sub" aria-live="polite">
								<span className="sd-chrome-kind">{labels.badge || 'Document'}</span>
								{savedFlash ? (
									<span className="sd-saved">
										<Check size={12} strokeWidth={2.6} aria-hidden />
										{labels.saved || 'Saved'}
									</span>
								) : null}
								<span className="sd-chrome-count">
									{countFmt.format(wordCount)} {labels.words || 'words'}
								</span>
								<span className="sd-chrome-count is-chars">
									{countFmt.format(charCount)} {labels.chars || 'chars'}
								</span>
								<span className="sd-chrome-count is-mins">
									{countFmt.format(readMins)} {labels.readMins || 'min'}
								</span>
							</span>
						</div>
					</div>
					)}

						<div className="sd-chrome-center">
						<div className="sd-seg sd-mode-seg" role="tablist" aria-label={labels.modeLabel || 'Mode'}>
							<button
								type="button"
								role="tab"
								aria-selected={mode === 'edit'}
								className={mode === 'edit' ? 'is-active' : ''}
								title={labels.edit || 'Edit'}
								onClick={() => chooseMode('edit')}
							>
								<Code2 size={15} aria-hidden />
								<span className="sd-seg-label">{labels.edit || 'Edit'}</span>
							</button>
							<button
								type="button"
								role="tab"
								aria-selected={mode === 'preview'}
								className={mode === 'preview' ? 'is-active' : ''}
								title={labels.preview || 'Preview'}
								onClick={() => {
									flushSave();
									setDocVersion((v) => v + 1);
									chooseMode('preview');
								}}
							>
								<Eye size={15} aria-hidden />
								<span className="sd-seg-label">{labels.preview || 'Preview'}</span>
							</button>
						</div>

						<div className="sd-seg sd-dir-seg" role="radiogroup" aria-label={labels.direction || (locale === 'ar' ? 'اتجاه النص' : 'Text direction')}>
							{[
								['auto', Languages, labels.dirAuto || (locale === 'ar' ? 'تلقائي' : 'Auto')],
								['rtl', PilcrowLeft, labels.dirRtl || 'RTL'],
								['ltr', PilcrowRight, labels.dirLtr || 'LTR'],
							].map(([value, Icon, label]) => (
								<button
									key={value}
									type="button"
									role="radio"
									aria-checked={direction === value}
									className={direction === value ? 'is-active' : ''}
									title={label}
									onClick={() => chooseDirection(value)}
								>
									<Icon size={15} aria-hidden />
									<span className="sd-seg-label">{label}</span>
								</button>
							))}
						</div>
						</div>

					<div className="sd-chrome-actions">
						{toolbarEnd}
						<div className="sd-tool-group" role="group" aria-label={labels.typography || 'Typography'}>
							<TypographyPanel
								settings={typography}
								onChange={updateTypography}
								labels={labels}
								triggerLabel={labels.typeShort || labels.typography || 'Type'}
							/>
							<button
								type="button"
								className={`sd-tool-btn sd-lookup-launch${shelfOpen ? ' is-open' : ''}`}
								title={labels.shelfButton || 'Review words'}
								onClick={() => setShelfOpen((v) => !v)}
							>
								<Bookmark size={15} />
								<span className="sd-tool-label">{labels.reviewShort || labels.shelfButton || 'Review'}</span>
							</button>
						</div>
						{showShare ? (
						<div className="sd-tool-group" role="group">
							<button
								type="button"
								className={`sd-tool-btn sd-share-btn${activeShareToken ? ' is-live' : ''}${shareCopied ? ' is-copied' : ''}`}
								title={
									activeShareToken
										? labels.shareAgain || 'Copy share link (updates the live doc)'
										: labels.share || 'Share document'
								}
								disabled={sharing}
								onClick={() => void shareActiveDocument()}
								onContextMenu={(e) => {
									e.preventDefault();
									void copyExistingShareLink();
								}}
							>
								{sharing ? (
									<Loader2 size={15} className="animate-spin" />
								) : shareCopied ? (
									<Check size={15} />
								) : activeShareToken ? (
									<Link2 size={15} />
								) : (
									<Share2 size={15} />
								)}
								<span className="sd-tool-label">
									{activeShareToken
										? labels.shareLive || labels.shareShort || 'Live'
										: labels.shareShort || 'Share'}
								</span>
							</button>
							{activeShareToken ? (
								<button
									type="button"
									className={`sd-tool-btn${visitsOpen ? ' is-open' : ''}`}
									title={labels.shareVisitors || 'Who opened this link'}
								aria-label={labels.shareVisitors || 'Who opened this link'}
									onClick={() => void loadVisits()}
								>
									<Users size={15} />
								</button>
							) : null}
						</div>
						) : null}
						<button
							type="button"
							className="sd-tool-btn sd-export-btn"
							title={labels.export || 'Export as Word document'}
							disabled={exporting}
							onClick={() => void exportActiveDocument()}
						>
							{exporting ? (
								<Loader2 size={15} className="animate-spin" />
							) : (
								<FileDown size={15} />
							)}
							<span className="sd-export-label">{labels.exportShort || labels.export || 'Export'}</span>
						</button>
					</div>
				</header>

				<div
					ref={canvasRef}
					className={`sd-canvas sd-canvas--bleed ${mode === 'edit' ? 'is-source' : 'is-preview'}`}
					onMouseUp={(e) => {
						if (e.detail >= 2) return;
						if (e.target.closest('button, a, input, label, .sd-lookup-pin')) return;
						const host = e.currentTarget;
						const point = { x: e.clientX, y: e.clientY };
						const prior = document.activeElement;
						window.setTimeout(() => {
							takeSelection(host, point, false);
							keepEditorFocus(host, prior);
						}, 0);
					}}
				>
					{mode === 'edit' ? (
						<textarea
							ref={taRef}
							className="sd-markdown-source"
							value={text}
							onChange={onChange}
							onBlur={flushSave}
							placeholder={placeholder}
							spellCheck
							dir={direction === 'auto' ? docDir : direction}
							data-direction={direction}
						/>
					) : (
						<MarkdownVisualEditor
							key={docVersion}
							markdown={text}
							onChange={applyText}
							onBlur={flushSave}
							placeholder={labels.previewEmpty || 'Start writing here…'}
							dir={docDir}
							direction={direction}
							autoFocus={!text.trim()}
							layoutKey={activeId ? `${storageKey}:columns:${activeId}` : null}
							bookmarkKey={activeId ? `${storageKey}:bookmarks:${activeId}` : null}
							labels={tableToolLabels}
						/>
					)}
				</div>
			</div>
			<WordLookup
				labels={labels}
				peek={peek}
				onClosePeek={() => setPeek(null)}
				offer={offer}
				onOpenOffer={(payload) => {
					setOffer(null);
					setPeek(payload);
				}}
				onClearOffer={() => setOffer(null)}
				shelfOpen={shelfOpen}
				onShelfOpen={setShelfOpen}
			/>

			{visitsOpen ? (
				<div className="sd-visits-backdrop" role="presentation" onClick={() => setVisitsOpen(false)}>
					<aside
						className="sd-visits-panel"
						role="dialog"
						aria-label={labels.shareVisitors || 'Visitors'}
						onClick={(e) => e.stopPropagation()}
					>
						<header className="sd-visits-head">
							<div>
								<p className="sd-visits-kicker">{labels.shareVisitors || 'Visitors'}</p>
								<p className="sd-visits-sub">
									{labels.shareVisitorsHint || 'Every open of the share link is listed here.'}
								</p>
							</div>
							<button
								type="button"
								className="sd-icon-btn"
								onClick={() => setVisitsOpen(false)}
								title={labels.close || 'Close'}
							>
								<X size={15} />
							</button>
						</header>
						<div className="sd-visits-body">
							{visitsLoading ? (
								<div className="sd-visits-empty">
									<Loader2 size={16} className="animate-spin" />
									{labels.loading || 'Loading…'}
								</div>
							) : !visitRows.length ? (
								<div className="sd-visits-empty">
									{labels.shareVisitsEmpty || 'No one has opened the link yet.'}
								</div>
							) : (
								<ul className="sd-visits-list">
									{visitRows.map((visit, index) => {
										const deviceLine = visitDeviceLine(visit);
										const isp = visit?.isp ? String(visit.isp) : '';
										return (
											<li key={`${visit.at || index}-${visit.ip || index}`} className="sd-visits-item">
												<div className="sd-visits-item-time">{formatVisitTime(visit, locale)}</div>
												<div className="sd-visits-item-main">
													<div className="sd-visits-row">
														<span className="sd-visits-label">{labels.shareVisitLocation || 'Location'}</span>
														<span>{visitLocationLabel(visit, labels)}</span>
													</div>
													<div className="sd-visits-row">
														<span className="sd-visits-label">{labels.shareVisitBrowser || 'Browser'}</span>
														<span>{visitBrowserLine(visit, labels)}</span>
													</div>
													<div className="sd-visits-row">
														<span className="sd-visits-label">{labels.shareVisitIp || 'IP'}</span>
														<span className="sd-visits-mono">{visit.ip || '—'}</span>
													</div>
													{isp ? (
														<div className="sd-visits-row">
															<span className="sd-visits-label">{labels.shareVisitIsp || 'ISP'}</span>
															<span>{isp}</span>
														</div>
													) : null}
													{deviceLine ? (
														<div className="sd-visits-row">
															<span className="sd-visits-label">{labels.shareVisitDevice || 'Device'}</span>
															<span className="sd-visits-item-meta">{deviceLine}</span>
														</div>
													) : null}
												</div>
											</li>
										);
									})}
								</ul>
							)}
						</div>
						<footer className="sd-visits-foot">
							<button type="button" className="sd-visits-refresh" onClick={() => void loadVisits()}>
								{labels.shareVisitsRefresh || 'Refresh'}
							</button>
						</footer>
					</aside>
				</div>
			) : null}
		</div>
	);
}

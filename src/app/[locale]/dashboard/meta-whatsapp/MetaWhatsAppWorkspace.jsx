'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useLocale } from 'next-intl';
import { motion } from 'framer-motion';
import {
	ArrowDownWideNarrow,
	ArrowLeft,
	ArrowUpNarrowWide,
	Bell,
	BellOff,
	BookOpen,
	CircleCheckBig,
	Copy,
	EllipsisVertical,
	History,
	LayoutTemplate,
	ListFilter,
	MessageCircle,
	MessageCirclePlus,
	Plus,
	Radar,
	ReceiptText,
	RefreshCw,
	Search,
	SendHorizontal,
	Settings,
	Star,
	Tags,
	Trash2,
	X,
} from 'lucide-react';
import {
	announceMetaWhatsAppMessage,
	isMetaWhatsAppSoundMuted,
	playMetaWhatsAppChime,
	setMetaWhatsAppSoundMuted,
	skipMetaWhatsAppChime,
	unlockMetaWhatsAppSound,
} from '@/lib/meta-whatsapp-sound';
import { notifyMetaWhatsAppUnreadChanged } from '@/lib/outreach-unread';
import { metaWhatsAppApi } from './meta-whatsapp-api';
import { COPY } from './mw-copy';
import {
	bestMessageTimestampMs,
	buildTemplateSendComponents,
	canEditMetaTemplate,
	careWindowLeftMs,
	describeFlash,
	detectTranslateTarget,
	emptyConfigForm,
	emptyCreateTemplateForm,
	exampleParamsFromText,
	extractTemplatePlaceholders,
	formFromMetaTemplate,
	formFromServerStatus,
	formatWindowLeft,
	getMessageTranslateText,
	hasOpenCustomerCareWindow,
	isSuccessFlash,
	mergeConversationCare,
	nextButtonId,
	normalizeMessagesPayload,
	normalizeWaPhone,
	randomVerifyToken,
	readApiError,
	resolveWebhookUrl,
	templateButtons,
	templateFooterText,
	templateHeaderComponent,
	templateHeaderFormat,
	templateHeaderText,
	templatePreviewText,
	toSendableImage,
	validateCreateTemplateForm,
	validateTemplateSendValues,
} from './mw-helpers';
import { MediaLightbox } from './mw-media';
import { Avatar, Btn, Dialog, Empty, IconBtn, Spinner, TemplateBubble, TemplateVars, Toast } from './mw-ui';
import ActivityPane from './ActivityPane';
import LabelsDialog from './LabelsDialog';
import ChatMenu from './ChatMenu';
import ChatRow from './ChatRow';
import Composer from './Composer';
import SendToChats from './SendToChats';
import { loadPriceReplies } from './price-reply';
import { plainText, sortByWindowLeft } from './send-many';
import SettingsPane from './SettingsPane';
import TemplateEditor from './TemplateEditor';
import ReadyTemplates from './ReadyTemplates';
import TemplatesPane, { templateKey } from './TemplatesPane';
import Thread from './Thread';
import UsagePane from './UsagePane';
import './meta-whatsapp.css';

const MEDIA_HEADERS = ['IMAGE', 'VIDEO', 'DOCUMENT'];
const NONE_PICKED = new Set();
const EMPTY_COMPOSER = { draft: '', attachments: [] };

function TemplateItemBubble({ item }) {
	const raw = item?.raw || {};
	return (
		<TemplateBubble
			header={item.header || raw.header || raw.header_text}
			body={item.body || item.note || raw.body || raw.body_text}
			footer={item.footer || raw.footer || raw.footer_text}
			buttons={item.buttons || raw.buttons || []}
		/>
	);
}

export default function MetaWhatsAppWorkspace() {
	const locale = useLocale();
	const isAr = locale === 'ar';
	const t = COPY[isAr ? 'ar' : 'en'];

	const [status, setStatus] = useState(null);
	const [loading, setLoading] = useState(true);
	const [flash, setFlash] = useState(null);
	const [error, setError] = useState(null);
	const [view, setView] = useState('chats'); // chats | templates | usage | activity | settings
	const [soundOn, setSoundOn] = useState(true);
	const [filterMenuOpen, setFilterMenuOpen] = useState(false);
	const [chatMenu, setChatMenu] = useState(null); // { chat, x, y }
	const [threadLoading, setThreadLoading] = useState(false);
	const [dragging, setDragging] = useState(false);
	/** conversationId -> { draft, attachments }, so nothing written for one customer reaches another */
	const [composers, setComposers] = useState({});
	const [usageData, setUsageData] = useState(null);
	const [usageLoading, setUsageLoading] = useState(false);
	const [phoneOpen, setPhoneOpen] = useState(false);
	const [phoneInput, setPhoneInput] = useState('');
	const [phoneName, setPhoneName] = useState('');
	const [phoneTouched, setPhoneTouched] = useState(false);
	const [phoneError, setPhoneError] = useState(null);
	const [openingPhone, setOpeningPhone] = useState(false);
	const [saving, setSaving] = useState(false);
	const [validating, setValidating] = useState(false);

	const [form, setForm] = useState(emptyConfigForm);

	const [q, setQ] = useState('');
	const [filter, setFilter] = useState('all');
	const [filterCounts, setFilterCounts] = useState({
		all: 0,
		unread: 0,
		leads: 0,
		fav: 0,
		replied: 0,
		unreplied: 0,
		window24h: 0,
	});
	const [labels, setLabels] = useState(null); // null: this server has no categories yet
	const [labelsOpen, setLabelsOpen] = useState(null); // { chat } — no chat means all categories
	const [sort, setSort] = useState(''); // time left of the 24h window: '' | 'least' | 'most'
	const [pickedChats, setPickedChats] = useState(null); // Map id -> chat; null: not selecting
	const [pickedIds, setPickedIds] = useState(NONE_PICKED); // messages of the open chat
	const [sendTo, setSendTo] = useState(null); // { chats } or { messages }
	const [priceReplies, setPriceReplies] = useState([]);
	const [listLoading, setListLoading] = useState(false);
	const [conversations, setConversations] = useState([]);
	const [activeId, setActiveId] = useState(null);
	const [active, setActive] = useState(null);
	const [messages, setMessages] = useState([]);
	const [quickRepliesOpen, setQuickRepliesOpen] = useState(false);
	const [quickReplies, setQuickReplies] = useState([]);
	const [quickRepliesLoading, setQuickRepliesLoading] = useState(false);
	const [quickReplySaving, setQuickReplySaving] = useState(false);
	const [quickReplyFormOpen, setQuickReplyFormOpen] = useState(false);
	const [quickReplyTitle, setQuickReplyTitle] = useState('');
	const [quickReplyBody, setQuickReplyBody] = useState('');
	const [openingChatPhone, setOpeningChatPhone] = useState(false);
	/** messageId -> { open, loading, text, sourceLang, targetLang, error } */
	const [messageTranslations, setMessageTranslations] = useState({});
	const [templates, setTemplates] = useState([]);
	const [templatesLoading, setTemplatesLoading] = useState(false);
	const [templatesError, setTemplatesError] = useState(null);
	const [templatesMode, setTemplatesMode] = useState('list'); // list | create
	const [readyOpen, setReadyOpen] = useState(false);
	const [libraryItems, setLibraryItems] = useState([]);
	const [libraryVerification, setLibraryVerification] = useState([]);
	const [libraryLoading, setLibraryLoading] = useState(false);
	const [librarySearch, setLibrarySearch] = useState('');
	const [libraryCreatingKey, setLibraryCreatingKey] = useState('');
	const [libraryOpen, setLibraryOpen] = useState(false);
	const [verifyOpen, setVerifyOpen] = useState(false);
	const [verifyPhone, setVerifyPhone] = useState('');
	const [verifyTemplate, setVerifyTemplate] = useState(null); // { name, language, components?, body? }
	const [deletingTemplateKey, setDeletingTemplateKey] = useState('');
	const [createFormErrors, setCreateFormErrors] = useState({});
	const [sendTemplateOpen, setSendTemplateOpen] = useState(false);
	const [selectedTemplateKey, setSelectedTemplateKey] = useState('');
	const [templateVarValues, setTemplateVarValues] = useState({});
	const [templateVarErrors, setTemplateVarErrors] = useState({});
	const [creatingTemplate, setCreatingTemplate] = useState(false);
	const [createForm, setCreateForm] = useState(() => emptyCreateTemplateForm(isAr));
	const [editingTemplateId, setEditingTemplateId] = useState('');
	const [existingHeaderComponent, setExistingHeaderComponent] = useState(null);
	const [headerSampleFile, setHeaderSampleFile] = useState(null);
	const [headerSamplePreview, setHeaderSamplePreview] = useState('');
	const [sending, setSending] = useState(false);
	const [recording, setRecording] = useState(false);
	const [recordingSeconds, setRecordingSeconds] = useState(0);
	const [recordingLevel, setRecordingLevel] = useState(0.2);
	const [mediaLightbox, setMediaLightbox] = useState(null); // { url, kind }
	const [initialConversation, setInitialConversation] = useState(null);
	const messagesScrollRef = useRef(null);
	const stickToBottomRef = useRef(true);
	const inboundSeenRef = useRef({ lookedAt: 0, newest: 0, unread: 0 });
	const activeIdRef = useRef(null);
	const mediaRecorderRef = useRef(null);
	const chunksRef = useRef([]);
	const recordingDiscardRef = useRef(false);
	const recordingStartedAtRef = useRef(0);
	const recordingAnalyserRef = useRef(null);
	const recordingRafRef = useRef(0);
	const recordingAudioCtxRef = useRef(null);
	const searchTimer = useRef(null);
	const qRef = useRef(q);
	const filterRef = useRef(filter);
	qRef.current = q;
	filterRef.current = filter;
	activeIdRef.current = activeId;
	const { draft, attachments } = composers[activeId] || EMPTY_COMPOSER;

	const webhookUrl = useMemo(() => resolveWebhookUrl(status), [status]);

	useEffect(() => {
		if (typeof window === 'undefined') return;
		const params = new URLSearchParams(window.location.search);
		const conv = params.get('conversation');
		if (conv) setInitialConversation(conv);
		if (params.get('tab') === 'settings') setView('settings');
	}, []);

	const loadStatus = useCallback(async () => {
		const data = await metaWhatsAppApi.status();
		setStatus(data);
		setForm(formFromServerStatus(data));
		if (typeof window !== 'undefined') {
			try {
				window.localStorage.removeItem('so7ba.meta-whatsapp.config.draft');
			} catch {
				/* ignore */
			}
		}
		if (!data.hasAccessToken || !data.enabled) setView('settings');
		return data;
	}, []);

	useEffect(() => {
		setSoundOn(!isMetaWhatsAppSoundMuted());
		return unlockMetaWhatsAppSound();
	}, []);

	function toggleSound() {
		const next = !soundOn;
		setSoundOn(next);
		setMetaWhatsAppSoundMuted(!next);
		if (next) void playMetaWhatsAppChime();
	}

	/** Chimes when a poll shows a customer message that was not there on the previous one. */
	const announceNewMessages = useCallback((rows, counts) => {
		const seen = inboundSeenRef.current;
		const newest = rows.reduce((max, row) => Math.max(max, bestMessageTimestampMs(row.lastInboundAt)), 0);
		const unread = Number(counts?.unreadMessages ?? seen.unread) || 0;
		const isNew = seen.lookedAt > 0 && (newest > seen.newest || unread > seen.unread);
		const since = seen.lookedAt;
		inboundSeenRef.current = { lookedAt: Date.now(), newest: Math.max(newest, seen.newest), unread };
		if (!isNew) return;
		void announceMetaWhatsAppMessage(since).then(played => {
			if (played) inboundSeenRef.current.lookedAt = Date.now();
		});
	}, []);

	const loadConversations = useCallback(async (query, nextFilter, { silent = true } = {}) => {
		const qValue = query !== undefined ? query : qRef.current;
		const filterValue = nextFilter !== undefined ? nextFilter : filterRef.current;
		const serverFilter = ['unread', 'leads', 'fav', 'replied', 'unreplied', 'window24h'].includes(
			filterValue,
		)
			? filterValue
			: undefined;
		const labelId = filterValue.startsWith('label:') ? filterValue.slice(6) : undefined;
		if (!silent) setListLoading(true);
		try {
			const [rows, counts] = await Promise.all([
				metaWhatsAppApi.conversations({
					q: qValue || undefined,
					limit:
						filterValue === 'replied' ||
						filterValue === 'window24h' ||
						filterValue === 'unreplied' ||
						labelId
							? 5000
							: 500,
					...(serverFilter ? { filter: serverFilter } : {}),
					...(labelId ? { label: labelId } : {}),
				}),
				metaWhatsAppApi.conversationFilterCounts().catch(() => null),
			]);
			const list = Array.isArray(rows) ? rows : [];
			setConversations(list);
			announceNewMessages(list, counts);
			if (counts && typeof counts === 'object') {
				setLabels(Array.isArray(counts.labels) ? counts.labels : null);
				setFilterCounts({
					all: Number(counts.all) || 0,
					unread: Number(counts.unread) || 0,
					leads: Number(counts.leads) || 0,
					fav: Number(counts.fav) || 0,
					replied: Number(counts.replied) || 0,
					unreplied: Number(counts.unreplied) || 0,
					window24h: Number(counts.window24h) || 0,
				});
			}
		} finally {
			if (!silent) setListLoading(false);
		}
	}, [announceNewMessages]);

	const loadMessages = useCallback(async conversationId => {
		if (!conversationId) return;
		const [conv, rawMsgs] = await Promise.all([
			metaWhatsAppApi.conversation(conversationId),
			metaWhatsAppApi.messages(conversationId, { limit: 200 }),
		]);
		// Another chat was opened while this one was loading.
		if (activeIdRef.current !== conversationId) return;
		const { messages: list, care } = normalizeMessagesPayload(rawMsgs);
		const nextActive = mergeConversationCare(conv, care, list);
		setActive(nextActive);
		setMessages(list);
		void metaWhatsAppApi
			.markRead(conversationId)
			.then(() => {
				notifyMetaWhatsAppUnreadChanged();
				return loadConversations();
			})
			.catch(() => {});
	}, [loadConversations]);

	const bootstrap = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			await loadStatus();
			await loadConversations('', 'all', { silent: true });
		} catch (e) {
			setError(e?.response?.data?.message || t.loadError);
		} finally {
			setLoading(false);
		}
	}, [loadConversations, loadStatus, t.loadError]);

	useEffect(() => {
		void bootstrap();
		// Mount once — switching filters must not remount/hide the workspace.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	useEffect(() => {
		if (!flash && !error && !templatesError) return undefined;
		const timer = window.setTimeout(() => {
			setFlash(null);
			setError(null);
			setTemplatesError(null);
		}, 5000);
		return () => window.clearTimeout(timer);
	}, [flash, error, templatesError]);

	useEffect(() => {
		if (!initialConversation) return;
		setActiveId(initialConversation);
		activeIdRef.current = initialConversation;
		void loadMessages(initialConversation).catch(() => {});
	}, [initialConversation, loadMessages]);

	const scrollChatToBottom = useCallback(() => {
		const jump = () => {
			const el = messagesScrollRef.current;
			if (el) el.scrollTop = el.scrollHeight;
		};
		// Wait for bubbles to layout before jumping (avoids top→bottom animation)
		requestAnimationFrame(() => {
			jump();
			requestAnimationFrame(jump);
		});
	}, []);

	useEffect(() => {
		stickToBottomRef.current = true;
	}, [activeId]);

	useEffect(() => {
		// Someone reading older messages is left where they are.
		if (activeId && stickToBottomRef.current) scrollChatToBottom();
	}, [messages, activeId, view, scrollChatToBottom]);

	// The composer grows with attachments and long drafts; keep the last message above it.
	const threadShown = view === 'chats' && Boolean(active);
	useEffect(() => {
		const el = messagesScrollRef.current;
		if (!threadShown || !el) return undefined;
		const observer = new ResizeObserver(() => {
			if (stickToBottomRef.current) el.scrollTop = el.scrollHeight;
		});
		observer.observe(el);
		return () => observer.disconnect();
	}, [threadShown, activeId]);

	// Live poll: always refresh chat list; also pull open-thread messages (webhook inbound)
	useEffect(() => {
		let cancelled = false;
		const tick = async () => {
			try {
				await loadConversations();
				if (cancelled || !activeId) return;
				const [conv, rawMsgs] = await Promise.all([
					metaWhatsAppApi.conversation(activeId),
					metaWhatsAppApi.messages(activeId, { limit: 200 }),
				]);
				if (cancelled) return;
				const { messages: list, care } = normalizeMessagesPayload(rawMsgs);
				if (conv || care) {
					setActive(prev => mergeConversationCare(conv || prev, care, list));
				}
				setMessages(prev => {
					const prevKey = prev.map(m => `${m.id}:${m.status}`).join('|');
					const nextKey = list.map(m => `${m.id}:${m.status}`).join('|');
					return prevKey === nextKey ? prev : list;
				});
			} catch {
				/* ignore transient poll errors */
			}
		};
		const timer = setInterval(() => void tick(), 2500);
		const onFocus = () => void tick();
		if (typeof document !== 'undefined') {
			document.addEventListener('visibilitychange', onFocus);
			window.addEventListener('focus', onFocus);
		}
		void tick();
		return () => {
			cancelled = true;
			clearInterval(timer);
			if (typeof document !== 'undefined') {
				document.removeEventListener('visibilitychange', onFocus);
				window.removeEventListener('focus', onFocus);
			}
		};
	}, [activeId, loadConversations]);

	const loadUsageBilling = useCallback(async () => {
		setUsageLoading(true);
		try {
			const data = await metaWhatsAppApi.usageBilling();
			setUsageData(data);
		} catch (err) {
			setFlash(apiErrorMessage(err, t.usageLoadError));
			setUsageData(null);
		} finally {
			setUsageLoading(false);
		}
	}, [t.usageLoadError]);

	useEffect(() => {
		if (view !== 'usage') return;
		void loadUsageBilling();
	}, [view, loadUsageBilling]);

	const loadTemplates = useCallback(async () => {
		setTemplatesLoading(true);
		setTemplatesError(null);
		try {
			const rows = await metaWhatsAppApi.templates();
			setTemplates(Array.isArray(rows) ? rows : []);
		} catch (err) {
			setTemplates([]);
			const msg = err?.response?.data?.message;
			setTemplatesError(typeof msg === 'string' ? msg : t.templateLoadError);
		} finally {
			setTemplatesLoading(false);
		}
	}, [t.templateLoadError]);

	useEffect(() => {
		if (!status?.hasAccessToken || !status?.wabaId) return;
		void loadTemplates();
	}, [status?.hasAccessToken, status?.wabaId, loadTemplates]);

	useEffect(() => {
		if (view === 'templates') void loadTemplates();
	}, [view, loadTemplates]);

	const canSendFreeform = hasOpenCustomerCareWindow(messages, active);

	const approvedTemplates = useMemo(
		() =>
			templates.filter(x => String(x.status || '').toUpperCase() === 'APPROVED'),
		[templates],
	);

	const selectedTemplate = useMemo(() => {
		if (!selectedTemplateKey) return null;
		return (
			templates.find(x => `${x.name}::${x.language}` === selectedTemplateKey) || null
		);
	}, [selectedTemplateKey, templates]);

	const selectedPlaceholders = useMemo(
		() => extractTemplatePlaceholders(selectedTemplate?.components),
		[selectedTemplate],
	);

	const parsedPhone = useMemo(() => normalizeWaPhone(phoneInput), [phoneInput]);

	const connectionLabel =
		status?.connectionStatus === 'connected'
			? t.connected
			: status?.connectionStatus === 'error'
				? t.error
				: t.disconnected;

	function onSearchChange(value) {
		setQ(value);
		clearTimeout(searchTimer.current);
		searchTimer.current = setTimeout(() => {
			void loadConversations(value, filterRef.current, { silent: false });
		}, 300);
	}

	function onFilterChange(nextFilter) {
		if (nextFilter === filter) return;
		setFilter(nextFilter);
		if (nextFilter === 'all') setSort('');
		void loadConversations(qRef.current, nextFilter, { silent: false });
	}

	/** Every chat with time left is in the "open window" list, so that is what gets sorted when nothing is filtered. */
	function onSortChange(next) {
		setSort(next);
		if (next && filter === 'all') onFilterChange('window24h');
	}

	const shownChats = useMemo(() => sortByWindowLeft(conversations, sort, careWindowLeftMs), [conversations, sort]);

	const pickChat = useCallback(
		chat =>
			setPickedChats(current => {
				const next = new Map(current);
				if (!next.delete(chat.id)) next.set(chat.id, chat);
				return next;
			}),
		[],
	);

	function pickMessages(list) {
		if (recording) return;
		setPickedIds(current => {
			const next = new Set(current);
			const add = !list.every(m => next.has(m.id));
			list.forEach(m => (add ? next.add(m.id) : next.delete(m.id)));
			return next;
		});
	}
	const pickedMessages = messages.filter(m => pickedIds.has(m.id));

	useEffect(() => setPickedIds(NONE_PICKED), [activeId]);

	const isPicking = Boolean(pickedChats || pickedIds.size);
	useEffect(() => {
		if (!isPicking) return undefined;
		const onKey = e => {
			if (e.key !== 'Escape' || document.querySelector('.mw-veil')) return;
			setPickedChats(null);
			setPickedIds(NONE_PICKED);
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [isPicking]);

	async function onSentToChats(finished) {
		if (finished) {
			setSendTo(null);
			setPickedChats(null);
			setPickedIds(NONE_PICKED);
			setFlash(t.sentToMany);
		}
		await Promise.all([activeIdRef.current && loadMessages(activeIdRef.current), loadConversations()]).catch(() => {});
	}

	function missingConnectionFields(nextStatus = status, nextForm = form) {
		const missing = [];
		if (!nextForm.phoneNumberId?.trim() && !nextStatus?.phoneNumberId) missing.push(t.phoneNumberId);
		if (!nextForm.wabaId?.trim() && !nextStatus?.wabaId) missing.push(t.wabaId);
		if (!nextForm.verifyToken?.trim() && !nextStatus?.verifyToken && !nextStatus?.hasVerifyToken) {
			missing.push(t.verifyToken);
		}
		if (!nextForm.accessToken?.trim() && !nextStatus?.hasAccessToken) missing.push(t.accessToken);
		if (!nextForm.appSecret?.trim() && !nextStatus?.hasAppSecret) missing.push(t.appSecret);
		return missing;
	}

	const apiErrorMessage = (err, fallback = t.loadError) => readApiError(err, fallback);

	async function persistConfig() {
		const payload = {
			phoneNumberId: form.phoneNumberId.trim(),
			wabaId: form.wabaId.trim(),
		};
		if (form.accessToken.trim()) payload.accessToken = form.accessToken.trim();
		if (form.verifyToken.trim()) payload.verifyToken = form.verifyToken.trim();
		if (form.appSecret.trim()) payload.appSecret = form.appSecret.trim();
		const data = await metaWhatsAppApi.saveConfig(payload);
		setStatus(data);
		const next = {
			accessToken: data.accessToken || form.accessToken || '',
			appSecret: data.appSecret || form.appSecret || '',
			phoneNumberId: data.phoneNumberId || form.phoneNumberId || '',
			wabaId: data.wabaId || form.wabaId || '',
			verifyToken: data.verifyToken || form.verifyToken || '',
		};
		setForm(next);
		return data;
	}

	async function onSave(e) {
		e?.preventDefault?.();
		setSaving(true);
		setFlash(null);
		try {
			if (!form.phoneNumberId.trim()) {
				setFlash(`${t.missingRequired}: ${t.phoneNumberId}`);
				return;
			}
			await persistConfig();
			setFlash(t.saveOk);
		} catch (err) {
			setFlash(apiErrorMessage(err));
		} finally {
			setSaving(false);
		}
	}

	async function onValidate() {
		setValidating(true);
		setFlash(null);
		try {
			const missing = missingConnectionFields();
			if (missing.length) {
				setFlash(`${t.missingRequired}: ${missing.join(', ')}`);
				return;
			}
			const saved = await persistConfig();
			const stillMissing = missingConnectionFields(saved);
			if (stillMissing.length) {
				setFlash(`${t.missingRequired}: ${stillMissing.join(', ')}`);
				return;
			}
			const data = await metaWhatsAppApi.validate();
			const nextStatus = data.status || data;
			setStatus(nextStatus);
			if (nextStatus?.wabaId || data.wabaId) {
				const resolvedWaba = nextStatus?.wabaId || data.wabaId;
				setForm(f => ({ ...f, wabaId: resolvedWaba }));
			}
			setFlash(
				data.wabaAutoResolved
					? `${t.validateOk} — WABA auto-fixed`
					: t.validateOk,
			);
		} catch (err) {
			setFlash(apiErrorMessage(err));
			await loadStatus().catch(() => {});
		} finally {
			setValidating(false);
		}
	}

	async function onToggleEnabled() {
		setFlash(null);
		const enabling = !status?.enabled;
		try {
			if (enabling) {
				const missing = missingConnectionFields();
				if (missing.length) {
					setFlash(`${t.missingRequired}: ${missing.join(', ')}`);
					return;
				}
				await persistConfig();
			}
			const data = await metaWhatsAppApi.setEnabled(enabling);
			setStatus(data);
		} catch (err) {
			setFlash(apiErrorMessage(err));
		}
	}

	async function selectConversation(id) {
		setView('chats');
		if (id !== activeIdRef.current) {
			// Show the picked customer at once, never the previous one's messages.
			setActive(conversations.find(c => c.id === id) || null);
			setMessages([]);
			setMessageTranslations({});
			setThreadLoading(true);
		}
		setActiveId(id);
		activeIdRef.current = id;
		try {
			await loadMessages(id);
		} catch (err) {
			setFlash(apiErrorMessage(err));
		} finally {
			if (activeIdRef.current === id) setThreadLoading(false);
		}
	}

	function closeActiveChat() {
		setActiveId(null);
		setActive(null);
		setMessages([]);
		setMessageTranslations({});
		setThreadLoading(false);
	}

	async function toggleFavorite(conversation) {
		if (!conversation?.id) return;
		const next = !conversation.isFavorite;
		setConversations(current =>
			current.map(item => (item.id === conversation.id ? { ...item, isFavorite: next } : item)),
		);
		if (active?.id === conversation.id) {
			setActive(current => (current ? { ...current, isFavorite: next } : current));
		}
		try {
			const data = await metaWhatsAppApi.setConversationFavorite(conversation.id, next);
			setConversations(current =>
				current.map(item => (item.id === conversation.id ? { ...item, ...data } : item)),
			);
			if (active?.id === conversation.id) setActive(data);
			setFlash(t.favoriteUpdated);
		} catch (err) {
			setConversations(current =>
				current.map(item =>
					item.id === conversation.id ? { ...item, isFavorite: !next } : item,
				),
			);
			if (active?.id === conversation.id) {
				setActive(current => (current ? { ...current, isFavorite: !next } : current));
			}
			setFlash(apiErrorMessage(err, t.favoriteFailed));
		}
	}

	const openChatMenu = useCallback((chat, x, y) => setChatMenu({ chat, x, y }), []);
	const closeChatMenu = useCallback(() => setChatMenu(null), []);

	async function setChatUnread(chat, unread) {
		const paint = count =>
			setConversations(list => list.map(item => (item.id === chat.id ? { ...item, unreadCount: count } : item)));
		paint(unread ? 1 : 0);
		// Left open, the chat would be read again at the next message.
		if (unread && activeIdRef.current === chat.id) closeActiveChat();
		try {
			if (unread) {
				await metaWhatsAppApi.markUnread(chat.id);
				skipMetaWhatsAppChime();
			} else {
				await metaWhatsAppApi.markRead(chat.id);
			}
			notifyMetaWhatsAppUnreadChanged();
			await loadConversations();
		} catch (err) {
			paint(chat.unreadCount || 0);
			setFlash(apiErrorMessage(err, t.markFailed));
		}
	}

	async function setChatLabels(chat, labelIds) {
		await metaWhatsAppApi.setConversationLabels(chat.id, labelIds);
		setConversations(list => list.map(item => (item.id === chat.id ? { ...item, labelIds } : item)));
		setActive(current => (current?.id === chat.id ? { ...current, labelIds } : current));
		await loadConversations().catch(() => {});
	}

	/** What the entries in chat-actions.js can call. */
	const chatMenuDoes = {
		pick: pickChat,
		setUnread: setChatUnread,
		toggleFavorite,
		editLabels: chat => setLabelsOpen({ chat }),
		close: closeActiveChat,
		openInNewTab: chat => window.open(`/${locale}/dashboard/meta-whatsapp?conversation=${chat.id}`, '_blank', 'noopener'),
		sendTemplate: async chat => {
			await selectConversation(chat.id);
			if (activeIdRef.current === chat.id) openSendTemplate();
		},
		copy: async text => {
			try {
				await navigator.clipboard.writeText(text);
				setFlash(t.copied);
			} catch {
				setError(t.copyFailed);
			}
		},
	};

	async function onOpenPhone(e) {
		e.preventDefault();
		setPhoneTouched(true);
		const raw = phoneInput.trim();
		if (!raw) {
			setPhoneError(t.phoneRequired);
			return;
		}
		const waId = normalizeWaPhone(raw);
		if (!waId) {
			setPhoneError(t.phoneInvalid);
			return;
		}
		setPhoneError(null);
		setOpeningPhone(true);
		try {
			const conv = await metaWhatsAppApi.openPhone(waId, phoneName.trim() || undefined);
			setPhoneOpen(false);
			setPhoneInput('');
			setPhoneName('');
			setPhoneTouched(false);
			setFlash(conv.metaHistoryNote || null);
			await loadConversations();
			await selectConversation(conv.id);
		} catch (err) {
			const msg = err?.response?.data?.message;
			setPhoneError(typeof msg === 'string' ? msg : Array.isArray(msg) ? msg.join(', ') : t.phoneInvalid);
		} finally {
			setOpeningPhone(false);
		}
	}

	async function openChatFromPhoneNumber(waId, displayHint) {
		if (!waId || openingChatPhone) return;
		setOpeningChatPhone(true);
		setFlash(t.openPhoneFromChat);
		try {
			const conv = await metaWhatsAppApi.openPhone(waId, displayHint || undefined);
			setFlash(null);
			await loadConversations();
			await selectConversation(conv.id);
		} catch (err) {
			setFlash(err?.response?.data?.message || t.phoneInvalid);
		} finally {
			setOpeningChatPhone(false);
		}
	}

	async function toggleMessageTranslation(message) {
		const id = message?.id;
		if (!id) return;
		const existing = messageTranslations[id];
		if (existing?.open && existing.text) {
			setMessageTranslations(prev => ({
				...prev,
				[id]: { ...prev[id], open: false },
			}));
			return;
		}
		if (existing?.text && !existing.error) {
			setMessageTranslations(prev => ({
				...prev,
				[id]: { ...prev[id], open: true, error: null },
			}));
			return;
		}

		const text = getMessageTranslateText(message, templates);
		if (!text) return;
		const targetLang = detectTranslateTarget(text);

		setMessageTranslations(prev => ({
			...prev,
			[id]: {
				...(prev[id] || {}),
				open: true,
				loading: true,
				error: null,
				targetLang,
			},
		}));

		try {
			const result = await metaWhatsAppApi.translate(text, targetLang);
			setMessageTranslations(prev => ({
				...prev,
				[id]: {
					open: true,
					loading: false,
					text: String(result?.translatedText || '').trim(),
					sourceLang: result?.sourceLang || (targetLang === 'ar' ? 'en' : 'ar'),
					targetLang: result?.targetLang || targetLang,
					error: null,
				},
			}));
		} catch (err) {
			const msg = err?.response?.data?.message;
			setMessageTranslations(prev => ({
				...prev,
				[id]: {
					...(prev[id] || {}),
					open: true,
					loading: false,
					error: typeof msg === 'string' ? msg : t.translateFailed,
				},
			}));
		}
	}

	async function loadQuickReplies() {
		setQuickRepliesLoading(true);
		try {
			const rows = await metaWhatsAppApi.listQuickReplies();
			setQuickReplies(Array.isArray(rows) ? rows : []);
		} catch {
			setQuickReplies([]);
		} finally {
			setQuickRepliesLoading(false);
		}
	}

	async function openQuickReplies() {
		setQuickRepliesOpen(true);
		setQuickReplyFormOpen(false);
		void loadPriceReplies(locale)
			.then(setPriceReplies)
			.catch(() => {});
		await loadQuickReplies();
	}

	/** Goes out as it is; whatever is being written stays in the box. */
	async function sendQuickReply(reply) {
		const chatId = activeId;
		if (!chatId || sending) return;
		setSending(true);
		stickToBottomRef.current = true;
		try {
			await metaWhatsAppApi.sendText({ conversationId: chatId, text: reply.body });
			setQuickRepliesOpen(false);
		} catch (err) {
			setFlash(apiErrorMessage(err, t.sendError));
		} finally {
			setSending(false);
		}
		await Promise.all([loadMessages(chatId), loadConversations()]).catch(() => {});
	}

	function insertQuickReply(reply) {
		if (!reply?.body) return;
		updateComposer(activeId, { draft: String(reply.body) });
		setQuickRepliesOpen(false);
	}

	async function saveQuickReply(e) {
		e?.preventDefault?.();
		const title = quickReplyTitle.trim();
		const body = quickReplyBody.trim() || draft.trim();
		if (!title || !body) {
			setFlash(isAr ? 'العنوان والنص مطلوبان' : 'Title and reply text are required');
			return;
		}
		setQuickReplySaving(true);
		try {
			await metaWhatsAppApi.createQuickReply({ title, body });
			setQuickReplyTitle('');
			setQuickReplyBody('');
			setQuickReplyFormOpen(false);
			setFlash(t.fastReplySaved);
			await loadQuickReplies();
		} catch (err) {
			setFlash(err?.response?.data?.message || t.loadError);
		} finally {
			setQuickReplySaving(false);
		}
	}

	async function deleteQuickReply(id) {
		if (!id) return;
		try {
			await metaWhatsAppApi.deleteQuickReply(id);
			setFlash(t.fastReplyDeleted);
			await loadQuickReplies();
		} catch (err) {
			setFlash(err?.response?.data?.message || t.loadError);
		}
	}

	function updateComposer(id, patch) {
		if (!id) return;
		setComposers(all => {
			const current = all[id] || EMPTY_COMPOSER;
			return { ...all, [id]: { ...current, ...(typeof patch === 'function' ? patch(current) : patch) } };
		});
	}

	function attachFiles(files) {
		const items = files.map((file, i) => ({
			id: `${Date.now()}_${i}_${file.name}`,
			file,
			url: file.type.startsWith('image/') ? URL.createObjectURL(file) : '',
		}));
		updateComposer(activeId, current => ({ attachments: [...current.attachments, ...items] }));
	}

	function removeAttachment(chatId, id) {
		updateComposer(chatId, current => ({
			attachments: current.attachments.filter(item => {
				if (item.id !== id) return true;
				if (item.url) URL.revokeObjectURL(item.url);
				return false;
			}),
		}));
	}

	/** Sends the attachments in order; the written text is the caption of the first that can have one. */
	async function onSend() {
		const chatId = activeId;
		const text = draft.trim();
		if (!chatId || sending || (!text && !attachments.length)) return;
		setSending(true);
		stickToBottomRef.current = true;
		try {
			const captioned = text ? attachments.find(item => !item.file.type.startsWith('audio/')) : null;
			for (const item of attachments) {
				await metaWhatsAppApi.sendMedia({
					conversationId: chatId,
					file: await toSendableImage(item.file),
					caption: item === captioned ? text : '',
				});
				removeAttachment(chatId, item.id);
				if (item === captioned) updateComposer(chatId, { draft: '' });
			}
			if (text && !captioned) {
				await metaWhatsAppApi.sendText({ conversationId: chatId, text });
				updateComposer(chatId, { draft: '' });
			}
		} catch (err) {
			// Whatever was not sent stays in the composer.
			setFlash(apiErrorMessage(err, t.sendError));
		} finally {
			setSending(false);
		}
		await Promise.all([loadMessages(chatId), loadConversations()]).catch(() => {});
	}

	async function onSendTemplate(e) {
		e?.preventDefault?.();
		if (!activeId || !selectedTemplate) return;
		const fieldErrors = validateTemplateSendValues(
			selectedPlaceholders,
			templateVarValues,
			t,
		);
		setTemplateVarErrors(fieldErrors);
		if (Object.keys(fieldErrors).length) {
			setFlash(Object.values(fieldErrors)[0]);
			return;
		}
		setSending(true);
		setFlash(null);
		try {
			const components = buildTemplateSendComponents(
				selectedPlaceholders,
				templateVarValues,
			);
			await metaWhatsAppApi.sendTemplate({
				conversationId: activeId,
				templateName: selectedTemplate.name,
				language: selectedTemplate.language || 'en',
				components,
			});
			setSendTemplateOpen(false);
			setSelectedTemplateKey('');
			setTemplateVarValues({});
			setTemplateVarErrors({});
			await loadMessages(activeId);
			await loadConversations();
		} catch (err) {
			setFlash(err?.response?.data?.message || t.sendError);
		} finally {
			setSending(false);
		}
	}

	async function onCreateTemplate(e) {
		e.preventDefault();
		const isEditing = Boolean(editingTemplateId);
		const keepExistingMedia =
			isEditing &&
			['IMAGE', 'VIDEO', 'DOCUMENT'].includes(String(createForm.headerFormat || '').toUpperCase()) &&
			Boolean(existingHeaderComponent) &&
			!headerSampleFile;
		const errors = validateCreateTemplateForm(createForm, t, {
			hasHeaderSample: Boolean(
				headerSampleFile || createForm.headerHandle || keepExistingMedia,
			),
		});
		setCreateFormErrors(errors);
		if (Object.keys(errors).length) {
			setFlash(Object.values(errors)[0]);
			return;
		}
		setCreatingTemplate(true);
		setFlash(null);
		try {
			const safeName = createForm.name.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
			const headerFormat = String(createForm.headerFormat || 'NONE').toUpperCase();
			let headerHandle = createForm.headerHandle || undefined;
			if (['IMAGE', 'VIDEO', 'DOCUMENT'].includes(headerFormat) && headerSampleFile) {
				const uploaded = await metaWhatsAppApi.uploadTemplateHeader(headerSampleFile);
				headerHandle = uploaded?.headerHandle;
				if (!headerHandle) throw new Error(t.headerSampleRequired);
			}
			const payload = {
				headerFormat,
				headerText:
					headerFormat === 'TEXT' ? createForm.headerText.trim() || undefined : undefined,
				headerHandle: ['IMAGE', 'VIDEO', 'DOCUMENT'].includes(headerFormat)
					? headerHandle
					: undefined,
				existingHeaderComponent:
					keepExistingMedia && !headerHandle ? existingHeaderComponent : undefined,
				bodyText: createForm.bodyText.trim(),
				footerText: createForm.footerText.trim() || undefined,
				buttons: (createForm.buttons || [])
					.filter(b => String(b.text || '').trim())
					.map(b => ({
						type: b.type,
						text: String(b.text).trim(),
						url: b.url?.trim() || undefined,
						phone_number: b.phone_number?.trim() || undefined,
					})),
				exampleBodyParams: exampleParamsFromText(createForm.bodyText),
				exampleHeaderParams:
					headerFormat === 'TEXT' ? exampleParamsFromText(createForm.headerText) : undefined,
			};
			if (isEditing) {
				// Meta rejects category changes on APPROVED templates (#100).
				await metaWhatsAppApi.updateTemplate(editingTemplateId, payload);
				setFlash(t.templateEditOk);
			} else {
				const { existingHeaderComponent: _keep, ...createPayload } = payload;
				await metaWhatsAppApi.createTemplate({
					...createPayload,
					category: createForm.category,
					name: safeName,
					language: createForm.language.trim() || 'en_US',
				});
				setFlash(t.templateCreateOk);
			}
			resetCreateTemplate();
			setTemplatesMode('list');
			await loadTemplates();
		} catch (err) {
			setFlash(apiErrorMessage(err, t.sendError));
		} finally {
			setCreatingTemplate(false);
		}
	}

	function resetCreateTemplate() {
		setCreateForm(emptyCreateTemplateForm(isAr));
		setEditingTemplateId('');
		setExistingHeaderComponent(null);
		setHeaderSampleFile(null);
		if (headerSamplePreview) URL.revokeObjectURL(headerSamplePreview);
		setHeaderSamplePreview('');
		setCreateFormErrors({});
		setFlash(null);
	}

	function openEditTemplate(tpl) {
		if (!canEditMetaTemplate(tpl)) {
			setFlash(t.templateCannotEdit);
			return;
		}
		const headerFormat = templateHeaderFormat(tpl.components) || 'NONE';
		setCreateForm(formFromMetaTemplate(tpl, isAr));
		setEditingTemplateId(String(tpl.id));
		setExistingHeaderComponent(
			['IMAGE', 'VIDEO', 'DOCUMENT'].includes(headerFormat)
				? templateHeaderComponent(tpl.components)
				: null,
		);
		setHeaderSampleFile(null);
		if (headerSamplePreview) URL.revokeObjectURL(headerSamplePreview);
		setHeaderSamplePreview('');
		setCreateFormErrors({});
		setTemplatesMode('create');
		setFlash(null);
	}

	function onHeaderSamplePick(file) {
		if (!file) return;
		setHeaderSampleFile(file);
		setExistingHeaderComponent(null);
		if (headerSamplePreview) URL.revokeObjectURL(headerSamplePreview);
		if (String(file.type || '').startsWith('image/')) {
			setHeaderSamplePreview(URL.createObjectURL(file));
		} else {
			setHeaderSamplePreview('');
		}
		setCreateFormErrors(err => ({ ...err, headerSample: undefined }));
	}

	function insertBodyVar() {
		const existing = [
			...String(createForm.bodyText || '').matchAll(/\{\{\s*(\d+)\s*\}\}/g),
		].map(m => Number(m[1]));
		const next = existing.length ? Math.max(...existing) + 1 : 1;
		setCreateForm(f => ({ ...f, bodyText: `${f.bodyText}{{${next}}}` }));
		setCreateFormErrors(err => ({ ...err, bodyText: undefined }));
	}

	function addTemplateButton(type = 'QUICK_REPLY') {
		setCreateForm(f => {
			if ((f.buttons || []).length >= 10) return f;
			return {
				...f,
				buttons: [
					...(f.buttons || []),
					{ id: nextButtonId(), type, text: '', url: '', phone_number: '' },
				],
			};
		});
	}

	async function loadMetaLibrary(search = librarySearch) {
		setLibraryOpen(true);
		setLibraryLoading(true);
		setFlash(null);
		setTemplatesError(null);
		try {
			const data = await metaWhatsAppApi.templateLibrary({
				search: search?.trim() || undefined,
				language: isAr ? 'ar' : undefined,
			});
			setLibraryVerification(Array.isArray(data?.verification) ? data.verification : []);
			setLibraryItems(Array.isArray(data?.templates) ? data.templates : []);
		} catch (err) {
			setFlash(apiErrorMessage(err, t.metaLibraryLoadError));
		} finally {
			setLibraryLoading(false);
		}
	}

	function openVerifySend(tpl) {
		if (!tpl?.name) return;
		setFlash(null);
		setVerifyTemplate({
			name: tpl.name,
			language: tpl.language || 'en_US',
			components: tpl.components || null,
			body: tpl.body || templatePreviewText(tpl.components) || '',
			isVerification: Boolean(tpl.isVerification),
		});
		setVerifyPhone(active?.waId || '');
		setTemplateVarValues({});
		setVerifyOpen(true);
	}

	async function copyTemplateName(name) {
		try {
			await navigator.clipboard.writeText(String(name || ''));
			setFlash(t.templateCopied);
		} catch {
			setFlash(t.sendError);
		}
	}

	async function onDeleteTemplate(tpl) {
		if (!tpl?.name) return;
		const key = templateKey(tpl);
		if (!window.confirm(t.templateDeleteConfirm)) return;
		setDeletingTemplateKey(key);
		setFlash(null);
		try {
			await metaWhatsAppApi.deleteTemplate({
				name: tpl.name,
				...(tpl.id ? { hsmId: tpl.id } : {}),
			});
			setFlash(t.templateDeleted);
			await loadTemplates();
		} catch (err) {
			setFlash(apiErrorMessage(err, t.sendError));
		} finally {
			setDeletingTemplateKey('');
		}
	}

	async function onAddFromLibrary(item) {
		const libraryName = item?.libraryTemplateName || item?.name;
		if (!libraryName) return;
		const key = `${libraryName}::${item.language || 'en_US'}`;
		setLibraryCreatingKey(key);
		setFlash(null);
		try {
			const slug = String(libraryName)
				.toLowerCase()
				.replace(/[^a-z0-9_]+/g, '_')
				.slice(0, 40);
			const buttons = item.buttons || item.raw?.buttons || [];
			await metaWhatsAppApi.createFromLibrary({
				name: `${slug}_${Date.now().toString(36).slice(-4)}`,
				language: item.language || (isAr ? 'ar' : 'en_US'),
				category: item.category || 'UTILITY',
				libraryTemplateName: libraryName,
				buttons,
				buttonUrl: isAr ? 'https://so7bafit.com/ar/presentation' : 'https://so7bafit.com/en/presentation',
				buttonPhone: status?.displayPhoneNumber || undefined,
			});
			setFlash(t.libraryAdded);
			await loadTemplates();
		} catch (err) {
			setFlash(apiErrorMessage(err, t.sendError));
		} finally {
			setLibraryCreatingKey('');
		}
	}

	async function onVerifySend(e) {
		e?.preventDefault?.();
		if (!verifyTemplate?.name) return;
		const raw = String(verifyPhone || '').trim();
		if (!raw) {
			setFlash(t.phoneRequired);
			return;
		}
		const waId = normalizeWaPhone(raw);
		if (!waId) {
			setFlash(t.phoneInvalid);
			return;
		}
		const placeholders = extractTemplatePlaceholders(verifyTemplate.components);
		const fieldErrors = validateTemplateSendValues(placeholders, templateVarValues, t);
		setTemplateVarErrors(fieldErrors);
		if (Object.keys(fieldErrors).length) {
			setFlash(Object.values(fieldErrors)[0]);
			return;
		}
		setSending(true);
		setFlash(null);
		try {
			const components = buildTemplateSendComponents(placeholders, templateVarValues);
			await metaWhatsAppApi.sendTemplate({
				phone: waId,
				templateName: verifyTemplate.name,
				language: verifyTemplate.language || 'en_US',
				components,
			});
			setVerifyOpen(false);
			setVerifyTemplate(null);
			setTemplateVarErrors({});
			setFlash(t.verifySendOk);
			await loadConversations();
			if (activeId) await loadMessages(activeId);
		} catch (err) {
			setFlash(apiErrorMessage(err, t.sendError));
		} finally {
			setSending(false);
		}
	}

	function openSendTemplate() {
		setFlash(null);
		setTemplateVarErrors({});
		setSendTemplateOpen(true);
		void loadTemplates();
	}

	async function uploadFile(file, { asVoice = false, caption = '' } = {}) {
		if (!activeId || !file) return;
		setSending(true);
		setFlash(null);
		try {
			await metaWhatsAppApi.sendMedia({
				conversationId: activeId,
				file,
				caption,
				asVoice,
			});
			await loadMessages(activeId);
			await loadConversations();
		} catch (err) {
			setFlash(err?.response?.data?.message || t.sendError);
		} finally {
			setSending(false);
		}
	}

	function cleanupRecordingMeters() {
		if (recordingRafRef.current) {
			cancelAnimationFrame(recordingRafRef.current);
			recordingRafRef.current = 0;
		}
		try {
			recordingAudioCtxRef.current?.close?.();
		} catch {
			/* ignore */
		}
		recordingAudioCtxRef.current = null;
		recordingAnalyserRef.current = null;
		setRecordingLevel(0.2);
		setRecordingSeconds(0);
	}

	async function startRecording() {
		if (!canSendFreeform) {
			setFlash(t.windowClosed);
			return;
		}
		if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
			setFlash(isAr ? 'المتصفح لا يدعم تسجيل الصوت' : 'Browser does not support voice recording');
			return;
		}
		try {
			const stream = await navigator.mediaDevices.getUserMedia({
				audio: {
					echoCancellation: true,
					noiseSuppression: true,
					channelCount: 1,
				},
			});
			const preferred = [
				'audio/ogg;codecs=opus',
				'audio/webm;codecs=opus',
				'audio/webm',
				'audio/mp4',
			];
			const mimeType =
				preferred.find(tp => {
					try {
						return MediaRecorder.isTypeSupported(tp);
					} catch {
						return false;
					}
				}) || '';
			const recorder = mimeType
				? new MediaRecorder(stream, { mimeType })
				: new MediaRecorder(stream);
			chunksRef.current = [];
			recordingDiscardRef.current = false;
			recorder.ondataavailable = ev => {
				if (ev.data?.size) chunksRef.current.push(ev.data);
			};
			recorder.onerror = () => {
				stream.getTracks().forEach(tr => tr.stop());
				cleanupRecordingMeters();
				setRecording(false);
				setFlash(isAr ? 'فشل تسجيل الصوت' : 'Voice recording failed');
			};
			recorder.onstop = async () => {
				stream.getTracks().forEach(tr => tr.stop());
				cleanupRecordingMeters();
				const discarded = recordingDiscardRef.current;
				recordingDiscardRef.current = false;
				if (discarded) return;
				const type = recorder.mimeType || mimeType || 'audio/webm';
				const blob = new Blob(chunksRef.current, { type });
				if (!blob.size) {
					setFlash(isAr ? 'التسجيل فاضي — جرب تاني' : 'Empty recording — try again');
					return;
				}
				const ext = type.includes('ogg') ? 'ogg' : type.includes('mp4') ? 'm4a' : 'webm';
				const file = new File([blob], `voice-${Date.now()}.${ext}`, { type: blob.type || type });
				try {
					await uploadFile(file, { asVoice: true });
				} catch {
					/* uploadFile already flashes */
				}
			};
			mediaRecorderRef.current = recorder;
			recorder.start(250);

			// Live timer + mic level meter (WhatsApp-like feedback)
			recordingStartedAtRef.current = Date.now();
			setRecordingSeconds(0);
			try {
				const Ctx = window.AudioContext || window.webkitAudioContext;
				if (Ctx) {
					const ctx = new Ctx();
					const source = ctx.createMediaStreamSource(stream);
					const analyser = ctx.createAnalyser();
					analyser.fftSize = 256;
					source.connect(analyser);
					recordingAudioCtxRef.current = ctx;
					recordingAnalyserRef.current = analyser;
					const data = new Uint8Array(analyser.frequencyBinCount);
					const tick = () => {
						const elapsed = Math.floor((Date.now() - recordingStartedAtRef.current) / 1000);
						setRecordingSeconds(elapsed);
						analyser.getByteFrequencyData(data);
						let sum = 0;
						for (let i = 0; i < data.length; i += 1) sum += data[i];
						const avg = sum / (data.length || 1) / 255;
						setRecordingLevel(Math.max(0.12, Math.min(1, avg * 1.8)));
						recordingRafRef.current = requestAnimationFrame(tick);
					};
					recordingRafRef.current = requestAnimationFrame(tick);
				} else {
					recordingRafRef.current = requestAnimationFrame(function tick() {
						setRecordingSeconds(Math.floor((Date.now() - recordingStartedAtRef.current) / 1000));
						setRecordingLevel(0.25 + Math.random() * 0.55);
						recordingRafRef.current = requestAnimationFrame(tick);
					});
				}
			} catch {
				recordingRafRef.current = requestAnimationFrame(function tick() {
					setRecordingSeconds(Math.floor((Date.now() - recordingStartedAtRef.current) / 1000));
					setRecordingLevel(0.25 + Math.random() * 0.55);
					recordingRafRef.current = requestAnimationFrame(tick);
				});
			}

			setRecording(true);
			setFlash(null);
		} catch (err) {
			const name = String(err?.name || '');
			setFlash(
				name === 'NotAllowedError' || name === 'PermissionDeniedError'
					? isAr
						? 'اسمح بالوصول للميكروفون من إعدادات المتصفح'
						: 'Allow microphone access in browser settings'
					: isAr
						? 'لا يمكن الوصول للميكروفون'
						: 'Microphone permission denied',
			);
		}
	}

	function stopRecording() {
		const recorder = mediaRecorderRef.current;
		recordingDiscardRef.current = false;
		if (recorder && recorder.state !== 'inactive') {
			try {
				recorder.requestData?.();
			} catch {
				/* ignore */
			}
			recorder.stop();
		}
		cleanupRecordingMeters();
		setRecording(false);
	}

	function cancelRecording() {
		const recorder = mediaRecorderRef.current;
		recordingDiscardRef.current = true;
		chunksRef.current = [];
		if (recorder && recorder.state !== 'inactive') {
			recorder.stop();
		}
		cleanupRecordingMeters();
		setRecording(false);
	}	const closeDialogs = {
		labels: useCallback(() => setLabelsOpen(null), []),
		library: useCallback(() => setLibraryOpen(false), []),
		ready: useCallback(() => setReadyOpen(false), []),
		template: useCallback(() => setSendTemplateOpen(false), []),
		verify: useCallback(() => {
			setVerifyOpen(false);
			setVerifyTemplate(null);
		}, []),
		replies: useCallback(() => setQuickRepliesOpen(false), []),
		sendTo: useCallback(() => setSendTo(null), []),
		phone: useCallback(() => {
			setPhoneOpen(false);
			setPhoneError(null);
			setPhoneTouched(false);
		}, []),
	};
	const openMedia = useCallback((url, kind) => setMediaLightbox({ url, kind }), []);

	function changeTemplateVar(id, value) {
		setTemplateVarValues(v => ({ ...v, [id]: value }));
		setTemplateVarErrors(({ [id]: _fixed, ...rest }) => rest);
	}

	if (loading) {
		return (
			<div className="grid h-full min-h-[60vh] place-items-center">
				<RefreshCw className="h-6 w-6 animate-spin" style={{ color: 'var(--ui-ink-3)' }} aria-label={t.loading} />
			</div>
		);
	}

	const notice = templatesError || flash || error;
	const noticeIsError = Boolean(templatesError || error || !isSuccessFlash(flash, t));
	const live = Boolean(status?.enabled && status?.connectionStatus === 'connected');
	const tabs = [
		{ id: 'chats', label: t.chats, icon: MessageCircle, count: filterCounts.unread },
		{ id: 'templates', label: t.templates, icon: LayoutTemplate },
		{ id: 'usage', label: t.tabUsage, icon: ReceiptText },
		{ id: 'activity', label: t.tabActivity, icon: History },
		{ id: 'settings', label: t.tabSettings, icon: Settings, alert: !live },
	];
	const mainFilters = [
		{ id: 'all', label: t.all },
		{ id: 'unread', label: t.unread },
		{ id: 'unreplied', label: t.unreplied },
	];
	const moreFilters = [
		{ id: 'window24h', label: t.window24h, title: t.window24hTitle },
		{ id: 'replied', label: t.replied, title: t.repliedTitle },
		{ id: 'leads', label: t.leads },
		{ id: 'fav', label: t.fav },
	];
	const extraFilter = moreFilters.find(f => f.id === filter);
	const activeName = active ? active.displayName || active.businessName || active.waId : '';
	const activeLeft = canSendFreeform ? careWindowLeftMs(active?.lastInboundAt) : 0;
	const verifyPlaceholders = extractTemplatePlaceholders(verifyTemplate?.components);
	const verificationItems = libraryVerification.length
		? libraryVerification
		: templates.some(tpl => tpl.name === 'hello_world')
			? [{ name: 'hello_world', language: 'en_US', category: 'UTILITY', body: 'Hello World sample', isVerification: true }]
			: [];

	return (
		<div className={`mw ${view === 'chats' && activeId ? 'is-reading' : ''}`} dir={isAr ? 'rtl' : 'ltr'}>
			{notice ? (
				<Toast
					{...describeFlash(notice, noticeIsError, t)}
					isError={noticeIsError}
					closeLabel={t.errorDismiss}
					onClose={() => {
						setFlash(null);
						setError(null);
						setTemplatesError(null);
					}}
				/>
			) : null}

			<header className="mw-bar">
				<div className="mw-ident" title={status?.enabled ? connectionLabel : t.disabled}>
					<span className={`mw-ident__dot ${live ? '' : 'is-off'}`} />
					<span className="mw-ident__text">
						<span className="mw-ident__num"><bdi dir="ltr">{status?.displayPhoneNumber || 'Meta WhatsApp'}</bdi></span>
						<span className="mw-ident__state">{status?.enabled ? connectionLabel : t.disabled}</span>
					</span>
				</div>
				<nav className="mw-tabs" role="tablist" aria-label="Meta WhatsApp">
					{tabs.map(({ id, label, icon: Icon, count, alert }) => (
						<button key={id} type="button" role="tab" aria-selected={view === id} aria-label={label} title={label} className="mw-tab" onClick={() => setView(id)}>
							{view === id ? <motion.span layoutId="mw-tab" className="mw-tab__pill" transition={{ type: 'spring', stiffness: 520, damping: 42 }} /> : null}
							<Icon strokeWidth={1.9} />
							<span className="mw-tab__label">{label}</span>
							{count > 0 ? <span className="mw-count">{count > 99 ? '99+' : count}</span> : null}
							{alert ? <span className="mw-tab__alert" /> : null}
						</button>
					))}
				</nav>
				<div className="mw-bar__end">
					<Link href={`/${locale}/dashboard/fitness-leads`} className="mw-icon-btn mw-hide-sm" title={t.backLeads} aria-label={t.backLeads}>
						<Radar />
					</Link>
					<IconBtn label={t.refresh} className="mw-hide-sm" onClick={() => void bootstrap()}><RefreshCw /></IconBtn>
					<IconBtn label={soundOn ? t.soundOn : t.soundOff} aria-pressed={soundOn} className={soundOn ? 'is-on' : ''} onClick={toggleSound}>
						{soundOn ? <Bell /> : <BellOff />}
					</IconBtn>
				</div>
			</header>

			{view === 'chats' ? (
				<div className={`mw-split ${activeId ? 'has-detail' : ''}`}>
					<section className="mw-side">
						<div className="mw-side__head">
							<div className="flex items-center gap-1">
								<label className="mw-search min-w-0 flex-1">
									<Search />
									<input className="mw-input" value={q} onChange={e => onSearchChange(e.target.value)} placeholder={t.search} aria-label={t.search} />
								</label>
								<IconBtn label={t.pickChats} aria-pressed={Boolean(pickedChats)} className={pickedChats ? 'is-on' : ''} onClick={() => setPickedChats(current => (current ? null : new Map()))}>
									<CircleCheckBig />
								</IconBtn>
								<IconBtn
									label={t.newChat}
									className="is-on"
									onClick={() => {
										closeDialogs.phone();
										setPhoneOpen(true);
									}}
								>
									<MessageCirclePlus />
								</IconBtn>
							</div>
							<div className="mw-filters">
								{extraFilter ? (
									<button type="button" className="mw-filter" aria-pressed title={t.clearFilter} onClick={() => onFilterChange('all')}>
										{extraFilter.label}
										<b>{filterCounts[extraFilter.id]}</b>
										<X className="h-3.5 w-3.5" />
									</button>
								) : (
									mainFilters.map(f => (
										<button key={f.id} type="button" className="mw-filter" aria-pressed={filter === f.id} onClick={() => onFilterChange(f.id)}>
											{f.label}
											{filterCounts[f.id] ? <b>{filterCounts[f.id] > 999 ? '999+' : filterCounts[f.id]}</b> : null}
										</button>
									))
								)}
								<div
									className="mw-filters__more"
									onBlur={e => {
										if (!e.currentTarget.contains(e.relatedTarget)) setFilterMenuOpen(false);
									}}
									onKeyDown={e => {
										if (e.key === 'Escape') setFilterMenuOpen(false);
									}}
								>
									<IconBtn label={t.moreFilters} aria-haspopup="menu" aria-expanded={filterMenuOpen} className={extraFilter || sort ? 'is-on' : ''} onClick={() => setFilterMenuOpen(open => !open)}>
										<ListFilter />
									</IconBtn>
									{filterMenuOpen ? (
										<div className="mw-menu" role="menu">
											{moreFilters.map(f => (
												<button
													key={f.id}
													type="button"
													role="menuitemradio"
													aria-checked={filter === f.id}
													title={f.title}
													onClick={() => {
														onFilterChange(f.id);
														setFilterMenuOpen(false);
													}}
												>
													{f.label}
													<b>{filterCounts[f.id]}</b>
												</button>
											))}
											<p className="mw-menu__head">{t.sortBy}</p>
											{['least', 'most'].map(id => (
												<button
													key={id}
													type="button"
													role="menuitemradio"
													aria-checked={sort === id}
													onClick={() => {
														onSortChange(sort === id ? '' : id);
														setFilterMenuOpen(false);
													}}
												>
													{id === 'least' ? t.sortLeast : t.sortMost}
													{id === 'least' ? <ArrowUpNarrowWide /> : <ArrowDownWideNarrow />}
												</button>
											))}
										</div>
									) : null}
								</div>
							</div>
							{sort ? (
								<div className="mw-sort">
									<button type="button" className="mw-label is-filter" aria-pressed onClick={() => onSortChange(sort === 'least' ? 'most' : 'least')}>
										{sort === 'least' ? <ArrowUpNarrowWide /> : <ArrowDownWideNarrow />}
										{sort === 'least' ? t.sortLeast : t.sortMost}
									</button>
									<IconBtn label={t.sortOff} onClick={() => onSortChange('')}><X /></IconBtn>
								</div>
							) : null}
							{labels ? (
								<div className="mw-labelbar">
									<div className="mw-labelbar__list">
										{labels.map(l => (
											<button
												key={l.id}
												type="button"
												className="mw-label is-filter"
												aria-pressed={filter === `label:${l.id}`}
												onClick={() => onFilterChange(filter === `label:${l.id}` ? 'all' : `label:${l.id}`)}
											>
												<i className="mw-dot" data-color={l.color} />
												<bdi>{l.name}</bdi>
												{l.count ? <b>{l.count}</b> : null}
											</button>
										))}
									</div>
									<button type="button" className="mw-label is-filter is-add" title={t.labels} aria-label={t.labels} onClick={() => setLabelsOpen({})}>
										<Tags />
										{labels.length ? null : t.labelNew}
									</button>
								</div>
							) : null}
						</div>
						<div className="mw-list mw-scroll">
							{listLoading ? (
								<div className="mw-empty"><Spinner /></div>
							) : !conversations.length ? (
								<Empty title={t.noConversations}>
									{{ replied: t.noRepliedHint, unreplied: t.noUnrepliedHint, window24h: t.noWindowHint }[filter] || (filter.startsWith('label:') ? t.noLabelHint : t.noConversationsHint)}
								</Empty>
							) : (
								shownChats.map(c => (
									<ChatRow
										key={c.id}
										chat={c}
										labels={labels || undefined}
										isActive={activeId === c.id}
										menuOpen={chatMenu?.chat.id === c.id}
										showLeft={Boolean(sort) || filter === 'window24h'}
										picking={Boolean(pickedChats)}
										picked={Boolean(pickedChats?.has(c.id))}
										onPick={pickChat}
										onOpen={id => void selectConversation(id)}
										onMenu={openChatMenu}
										locale={locale}
										t={t}
									/>
								))
							)}
						</div>
						{pickedChats ? (
							<div className="mw-picked" role="toolbar" aria-label={t.pickChats}>
								<IconBtn label={t.cancelPick} onClick={() => setPickedChats(null)}><X /></IconBtn>
								<strong aria-live="polite">{pickedChats.size ? t.pickedChats(pickedChats.size) : t.pickChatsHint}</strong>
								<Btn
									className="is-quiet is-small"
									onClick={() => setPickedChats(new Map(shownChats.every(c => pickedChats.has(c.id)) ? [] : [...pickedChats, ...shownChats.map(c => [c.id, c])]))}
								>
									{shownChats.length && shownChats.every(c => pickedChats.has(c.id)) ? t.unpickAll : t.pickAll}
								</Btn>
								{pickedChats.size ? (
									<Btn
										className="is-primary is-small"
										icon={SendHorizontal}
										onClick={() => setSendTo({ chats: [...pickedChats.values()].map(c => conversations.find(row => row.id === c.id) || c) })}
									>
										{t.messageThem}
									</Btn>
								) : null}
							</div>
						) : null}
					</section>

					<section
						className="mw-main mw-canvas"
						onDragOver={e => {
							if (!active || !canSendFreeform || ![...e.dataTransfer.types].includes('Files')) return;
							e.preventDefault();
							setDragging(true);
						}}
						onDragLeave={e => {
							if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false);
						}}
						onDrop={e => {
							if (!dragging) return;
							e.preventDefault();
							setDragging(false);
							attachFiles([...e.dataTransfer.files]);
						}}
					>
						{!activeId ? (
							<Empty icon={MessageCircle} title={t.emptyChat}>{t.emptyChatHint}</Empty>
						) : !active ? (
							<div className="mw-empty"><Spinner /></div>
						) : (
							<>
								<header className="mw-head" style={{ background: 'var(--mw-surface)' }}>
									<IconBtn label={t.backToChats} className="mw-only-sm" onClick={closeActiveChat}><ArrowLeft className="mw-flip" /></IconBtn>
									<Avatar name={activeName} size={46} leftMs={activeLeft} />
									<div className="min-w-0 flex-1">
										<div className="mw-head__title"><bdi>{activeName}</bdi></div>
										<div className="mw-head__sub"><bdi dir="ltr">+{active.waId}</bdi></div>
									</div>
									<span className={`mw-tag ${activeLeft >= 3 * 60 * 60 * 1000 ? 'is-ok' : 'is-wait'}`} title={t.metaNote}>
										{activeLeft ? <>{formatWindowLeft(activeLeft, t)}<span className="mw-hide-sm">{t.windowLeft}</span></> : canSendFreeform ? t.windowOpen : t.windowClosed}
									</span>
									<IconBtn
										label={active.isFavorite ? t.removeFavorite : t.addFavorite}
										aria-pressed={Boolean(active.isFavorite)}
										className={active.isFavorite ? 'is-star' : ''}
										onClick={() => void toggleFavorite(active)}
									>
										<Star />
									</IconBtn>
									<IconBtn
										label={t.chatOptions}
										aria-haspopup="menu"
										aria-expanded={chatMenu?.chat.id === active.id}
										onClick={e => {
											const box = e.currentTarget.getBoundingClientRect();
											const listed = conversations.find(c => c.id === active.id);
											openChatMenu({ ...listed, ...active, unreadCount: listed?.unreadCount || 0 }, isAr ? box.right : box.left, box.bottom + 4);
										}}
									>
										<EllipsisVertical />
									</IconBtn>
									<IconBtn label={t.closeChat} className="mw-hide-sm" onClick={closeActiveChat}><X /></IconBtn>
								</header>
								<div
									ref={messagesScrollRef}
									className="mw-thread mw-scroll"
									onScroll={e => {
										const el = e.currentTarget;
										stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 90;
									}}
									onLoadCapture={() => {
										if (stickToBottomRef.current) scrollChatToBottom();
									}}
								>
									{threadLoading ? <div className="grid h-full place-items-center"><Spinner /></div> : null}
									<Thread
										messages={messages}
										templates={templates}
										translations={messageTranslations}
										picked={pickedIds}
										onPick={pickMessages}
										onTranslate={toggleMessageTranslation}
										onPhoneClick={openChatFromPhoneNumber}
										onOpenMedia={openMedia}
										locale={locale}
										t={t}
									/>
								</div>
								{dragging ? <div className="mw-drop">{t.dropHere}</div> : null}
								<div className="mw-compose-wrap">
									{pickedMessages.length ? (
										<div className="mw-compose mw-picked" role="toolbar" aria-label={t.pickMessage}>
											<IconBtn label={t.cancelPick} onClick={() => setPickedIds(NONE_PICKED)}><X /></IconBtn>
											<strong aria-live="polite">{t.pickedChats(pickedMessages.length)}</strong>
											<Btn
												className="is-quiet is-small"
												icon={Copy}
												title={t.copyText}
												aria-label={t.copyText}
												onClick={() => {
													void chatMenuDoes.copy(pickedMessages.map(m => getMessageTranslateText(m, templates)).filter(Boolean).join('\n\n'));
													setPickedIds(NONE_PICKED);
												}}
											>
												<span className="mw-hide-sm">{t.copyText}</span>
											</Btn>
											<Btn className="is-primary is-small" icon={SendHorizontal} onClick={() => setSendTo({ messages: pickedMessages })}>{t.sendToChat}</Btn>
										</div>
									) : (
									<Composer
										t={t}
										chatId={activeId}
										canWrite={canSendFreeform}
										draft={draft}
										onDraft={text => updateComposer(activeId, { draft: text })}
										onTyping={() => metaWhatsAppApi.typing(activeId)}
										attachments={attachments}
										onAttach={attachFiles}
										onRemoveAttachment={id => removeAttachment(activeId, id)}
										onSend={() => void onSend()}
										sending={sending}
										onTemplate={openSendTemplate}
										onQuickReplies={() => void openQuickReplies()}
										recording={recording}
										recordingSeconds={recordingSeconds}
										recordingLevel={recordingLevel}
										onStartRecording={() => void startRecording()}
										onCancelRecording={cancelRecording}
										onStopRecording={stopRecording}
									/>
									)}
								</div>
							</>
						)}
					</section>
				</div>
			) : null}

			{sendTo ? (
				<SendToChats
					{...sendTo}
					templates={templates}
					skipId={activeId}
					onSent={finished => void onSentToChats(finished)}
					onClose={closeDialogs.sendTo}
					t={t}
				/>
			) : null}

			{labelsOpen && labels ? (
				<LabelsDialog
					chat={labelsOpen.chat}
					labels={labels}
					onAssign={setChatLabels}
					onChanged={() => loadConversations()}
					onDeleted={id => filterRef.current === `label:${id}` && onFilterChange('all')}
					onClose={closeDialogs.labels}
					t={t}
				/>
			) : null}

			{chatMenu ? (
				<ChatMenu {...chatMenu} isActive={chatMenu.chat.id === activeId} does={chatMenuDoes} onClose={closeChatMenu} t={t} />
			) : null}

			{view === 'templates' && templatesMode === 'create' ? (
				<TemplateEditor
					t={t}
					form={createForm}
					errors={createFormErrors}
					editing={Boolean(editingTemplateId)}
					saving={creatingTemplate}
					samplePreview={headerSamplePreview}
					sampleFile={headerSampleFile}
					hasExistingSample={Boolean(existingHeaderComponent && editingTemplateId)}
					onChange={(patch, field) => {
						setCreateForm(f => ({ ...f, ...patch }));
						if (field) setCreateFormErrors(err => ({ ...err, [field]: undefined }));
					}}
					onHeaderFormat={format => {
						if (format !== createForm.headerFormat) {
							setHeaderSampleFile(null);
							setHeaderSamplePreview('');
						}
						setCreateForm(f => ({ ...f, headerFormat: format }));
						if (!MEDIA_HEADERS.includes(format)) setExistingHeaderComponent(null);
						setCreateFormErrors(err => ({ ...err, headerSample: undefined, headerText: undefined }));
					}}
					onSample={onHeaderSamplePick}
					onInsertVar={insertBodyVar}
					onAddButton={addTemplateButton}
					onSubmit={onCreateTemplate}
					onBack={() => {
						resetCreateTemplate();
						setTemplatesMode('list');
					}}
				/>
			) : view === 'templates' ? (
				<TemplatesPane
					t={t}
					templates={templates}
					loading={templatesLoading}
					deletingKey={deletingTemplateKey}
					onRefresh={() => void loadTemplates()}
					onCreate={() => {
						resetCreateTemplate();
						setTemplatesMode('create');
					}}
					onReady={() => setReadyOpen(true)}
					onLibrary={() => void loadMetaLibrary()}
					onUse={openVerifySend}
					onEdit={openEditTemplate}
					onCopyName={name => void copyTemplateName(name)}
					onDelete={tpl => void onDeleteTemplate(tpl)}
				/>
			) : null}

			{view === 'usage' ? <UsagePane t={t} locale={locale} data={usageData} loading={usageLoading} onRefresh={() => void loadUsageBilling()} /> : null}
			{view === 'activity' ? <ActivityPane t={t} locale={locale} /> : null}
			{view === 'settings' ? (
				<SettingsPane
					t={t}
					status={status}
					connectionLabel={connectionLabel}
					form={form}
					onField={(key, value) => setForm(f => ({ ...f, [key]: value }))}
					webhookUrl={webhookUrl}
					onGenerateToken={() => setForm(f => ({ ...f, verifyToken: randomVerifyToken() }))}
					onSave={onSave}
					saving={saving}
					onValidate={() => void onValidate()}
					validating={validating}
					onToggleEnabled={() => void onToggleEnabled()}
					soundOn={soundOn}
					onToggleSound={toggleSound}
				/>
			) : null}

			{readyOpen ? <ReadyTemplates t={t} isAr={isAr} templates={templates} onSubmitted={() => void loadTemplates()} onClose={closeDialogs.ready} /> : null}

			{libraryOpen ? (
				<Dialog wide title={t.metaLibrary} hint={t.metaLibraryHint} closeLabel={t.errorDismiss} onClose={closeDialogs.library}>
					<form
						className="flex gap-2"
						onSubmit={e => {
							e.preventDefault();
							void loadMetaLibrary(librarySearch);
						}}
					>
						<label className="mw-search flex-1">
							<Search />
							<input className="mw-input" value={librarySearch} onChange={e => setLibrarySearch(e.target.value)} placeholder={t.metaLibrarySearch} aria-label={t.metaLibrarySearch} />
						</label>
						<Btn type="submit" className="is-primary" busy={libraryLoading}>{isAr ? 'بحث' : 'Search'}</Btn>
					</form>
					{libraryLoading ? (
						<div className="mw-empty" style={{ minHeight: 280 }}><Spinner /></div>
					) : (
						<div className="mw-canvas rounded-2xl p-5">
							{!libraryItems.length ? <Empty icon={BookOpen}>{t.metaLibraryEmpty}</Empty> : null}
							<div className="mw-lib">
								{libraryItems.map(item => {
									const name = item.libraryTemplateName || item.name;
									const key = `${name}::${item.language || ''}`;
									return (
										<article key={key} className="mw-lib__item">
											<div className="mw-lib__head">
												<div className="min-w-0">
													<div className="truncate text-[13px] font-bold" dir="ltr" title={name}>{name}</div>
													<div className="text-[12px]" style={{ color: 'var(--mw-ink-3)' }}>{t.categoryLabels[String(item.category || '').toUpperCase()] || item.category} <bdi>({item.language})</bdi></div>
												</div>
												<Btn className="is-small is-primary" busy={libraryCreatingKey === `${name}::${item.language || 'en_US'}`} onClick={() => void onAddFromLibrary(item)}>{t.addFromLibrary}</Btn>
											</div>
											<TemplateItemBubble item={item} />
										</article>
									);
								})}
							</div>
							{verificationItems.length ? (
								<>
									<h4 className="mb-4 mt-8 text-[14px] font-bold">{t.verificationTemplates}</h4>
									<div className="mw-lib">
										{verificationItems.map(item => {
											const own =
												templates.find(tpl => tpl.name === item.name && String(tpl.language) === String(item.language || 'en_US')) ||
												templates.find(tpl => tpl.name === item.name);
											return (
												<article key={`${item.name}-${item.language}`} className="mw-lib__item">
													<div className="mw-lib__head">
														<div className="truncate text-[13px] font-bold" dir="ltr">{item.name}</div>
														<Btn className="is-small" onClick={() => openVerifySend({ ...item, components: own?.components || null })}>{t.verifySend}</Btn>
													</div>
													<TemplateItemBubble item={item} />
												</article>
											);
										})}
									</div>
								</>
							) : null}
						</div>
					)}
				</Dialog>
			) : null}

			{sendTemplateOpen ? (
				<Dialog
					title={t.sendTemplate}
					hint={activeName}
					closeLabel={t.errorDismiss}
					onClose={closeDialogs.template}
					onSubmit={onSendTemplate}
					footer={
						<>
							<Btn onClick={closeDialogs.template}>{t.cancel}</Btn>
							<Btn type="submit" className="is-primary" icon={SendHorizontal} busy={sending} disabled={!selectedTemplate}>{t.sendTemplate}</Btn>
						</>
					}
				>
					{templatesLoading && !templates.length ? (
						<div className="mw-empty"><Spinner /></div>
					) : !approvedTemplates.length ? (
						<Empty icon={LayoutTemplate}>{t.templatesHint}</Empty>
					) : (
						<select
							className="mw-input"
							aria-label={t.templatePick}
							required
							value={selectedTemplateKey}
							onChange={e => {
								setSelectedTemplateKey(e.target.value);
								setTemplateVarValues({});
								setTemplateVarErrors({});
							}}
						>
							<option value="">{t.templatePick}</option>
							{approvedTemplates.map(tpl => (
								<option key={`${tpl.name}::${tpl.language}`} value={`${tpl.name}::${tpl.language}`}>{tpl.name} ({tpl.language})</option>
							))}
						</select>
					)}
					{selectedTemplate ? (
						<>
							<div className="mw-canvas grid justify-items-center rounded-2xl p-5">
								<TemplateBubble
									format={templateHeaderFormat(selectedTemplate.components)}
									header={templateHeaderText(selectedTemplate.components)}
									body={templatePreviewText(selectedTemplate.components)}
									footer={templateFooterText(selectedTemplate.components)}
									buttons={templateButtons(selectedTemplate.components)}
								/>
							</div>
							<TemplateVars placeholders={selectedPlaceholders} values={templateVarValues} errors={templateVarErrors} onChange={changeTemplateVar} t={t} />
						</>
					) : null}
				</Dialog>
			) : null}

			{verifyOpen && verifyTemplate ? (
				<Dialog
					title={t.sendTemplate}
					hint={t.verifySendHint}
					closeLabel={t.errorDismiss}
					onClose={closeDialogs.verify}
					onSubmit={onVerifySend}
					footer={
						<>
							<Btn onClick={closeDialogs.verify}>{t.cancel}</Btn>
							<Btn type="submit" className="is-primary" icon={SendHorizontal} busy={sending}>{t.sendTemplate}</Btn>
						</>
					}
				>
					<label className="mw-field">
						<span className="mw-field__label">{isAr ? 'رقم المستلم' : 'Recipient number'}</span>
						<input type="tel" dir="ltr" className="mw-input" required autoFocus value={verifyPhone} onChange={e => setVerifyPhone(e.target.value)} placeholder="2010xxxxxxx" />
						<p className="mw-hint">{t.phoneHint}</p>
					</label>
					<div className="mw-canvas grid justify-items-center rounded-2xl p-5">
						<TemplateBubble
							format={templateHeaderFormat(verifyTemplate.components || [])}
							header={templateHeaderText(verifyTemplate.components || [])}
							body={verifyTemplate.body}
							footer={templateFooterText(verifyTemplate.components || [])}
							buttons={templateButtons(verifyTemplate.components || [])}
						/>
					</div>
					<TemplateVars placeholders={verifyPlaceholders} values={templateVarValues} errors={templateVarErrors} onChange={changeTemplateVar} t={t} />
				</Dialog>
			) : null}

			{quickRepliesOpen ? (
				<Dialog
					title={t.fastReplies}
					hint={t.fastRepliesHint}
					closeLabel={t.errorDismiss}
					onClose={closeDialogs.replies}
					onSubmit={quickReplyFormOpen ? e => void saveQuickReply(e) : undefined}
					footer={
						quickReplyFormOpen ? (
							<>
								<Btn onClick={() => setQuickReplyFormOpen(false)}>{t.cancel}</Btn>
								<Btn type="submit" className="is-primary" busy={quickReplySaving}>{t.fastReplySave}</Btn>
							</>
						) : (
							<Btn
								className="is-primary"
								icon={Plus}
								onClick={() => {
									setQuickReplyTitle('');
									setQuickReplyBody(draft.trim());
									setQuickReplyFormOpen(true);
								}}
							>
								{t.fastReplyAdd}
							</Btn>
						)
					}
				>
					{quickReplyFormOpen ? (
						<>
							<label className="mw-field">
								<span className="mw-field__label">{t.fastReplyTitle}</span>
								<input className="mw-input" dir="auto" autoFocus required value={quickReplyTitle} onChange={e => setQuickReplyTitle(e.target.value)} />
							</label>
							<label className="mw-field">
								<span className="mw-field__label">{t.fastReplyBody}</span>
								<textarea className="mw-input" dir="auto" rows={5} required value={quickReplyBody} onChange={e => setQuickReplyBody(e.target.value)} />
							</label>
						</>
					) : quickRepliesLoading ? (
						<div className="mw-empty"><Spinner /></div>
					) : !quickReplies.length && !priceReplies.length ? (
						<Empty>{t.fastReplyEmpty}</Empty>
					) : (
						<div className="-mx-3">
							{[...priceReplies.map(r => ({ ...r, title: t.priceReply[r.lang], tag: t.priceReplyTag })), ...quickReplies].map(reply => (
								<div key={reply.id} className="mw-reply">
									<button type="button" onClick={() => insertQuickReply(reply)}>
										<span className="flex items-center gap-2 text-[14px] font-semibold">
											{reply.title}
											{reply.tag || reply.isDefault ? <span className="mw-tag">{reply.tag || t.quickRepliesDefault}</span> : null}
										</span>
										<p dir="auto">{plainText(reply.body)}</p>
									</button>
									<IconBtn label={t.sendNow} className="is-on" disabled={sending} onClick={() => void sendQuickReply(reply)}><SendHorizontal className="mw-flip" /></IconBtn>
									{!reply.isDefault && !reply.tag ? <IconBtn label={t.fastReplyDelete} className="is-danger" onClick={() => void deleteQuickReply(reply.id)}><Trash2 /></IconBtn> : null}
								</div>
							))}
						</div>
					)}
				</Dialog>
			) : null}

			{phoneOpen ? (
				<Dialog
					title={t.newChat}
					closeLabel={t.errorDismiss}
					onClose={closeDialogs.phone}
					onSubmit={onOpenPhone}
					footer={
						<>
							<Btn onClick={closeDialogs.phone}>{t.cancel}</Btn>
							<Btn type="submit" className="is-primary" busy={openingPhone} disabled={!parsedPhone}>{t.open}</Btn>
						</>
					}
				>
					<label className="mw-field">
						<span className="mw-field__label">{t.buttonPhone}</span>
						<input
							type="tel"
							dir="ltr"
							className="mw-input"
							autoFocus
							value={phoneInput}
							onChange={e => {
								setPhoneInput(e.target.value);
								if (!phoneTouched) return;
								const next = e.target.value.trim();
								setPhoneError(!next ? t.phoneRequired : !normalizeWaPhone(next) ? t.phoneInvalid : null);
							}}
							onBlur={() => setPhoneTouched(true)}
							placeholder="2010xxxxxxx"
							aria-invalid={Boolean(phoneError)}
						/>
						{phoneError ? (
							<p className="mw-error">{phoneError}</p>
						) : (
							<p className="mw-hint">{parsedPhone ? <>{t.phoneNormalized}: <bdi dir="ltr">+{parsedPhone}</bdi></> : t.phoneHint}</p>
						)}
					</label>
					<label className="mw-field">
						<span className="mw-field__label">{t.displayNameOptional}</span>
						<input className="mw-input" dir="auto" value={phoneName} onChange={e => setPhoneName(e.target.value)} />
					</label>
				</Dialog>
			) : null}

			{mediaLightbox?.url ? <MediaLightbox url={mediaLightbox.url} kind={mediaLightbox.kind} onClose={() => setMediaLightbox(null)} /> : null}
		</div>
	);
}

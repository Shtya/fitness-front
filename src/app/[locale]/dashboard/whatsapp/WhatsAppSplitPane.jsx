'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import {
	Check,
	CheckCheck,
	Clock,
	Columns2,
	Loader2,
	Mic,
	Send,
	X,
} from 'lucide-react';
import api from '@/utils/axios';
import { VoiceRecordingBar } from './VoiceRecordingBar';
import { useVoiceRecordingPreview } from './use-voice-recording-preview';
import {
	VOICE_NOTE_MAX_SECONDS,
	VOICE_TICK_SECONDS,
	buildVoiceNoteFile,
	createVoiceMediaRecorder,
	getVoiceMediaStream,
	releaseVoiceMediaStream,
	stopWarmVoiceStream,
	mediaUploadFailedMessage,
} from './whatsapp-voice-recorder';
import {
	conversationTitle,
	conversationAvatarUrl,
	buildOptimisticMediaMessage,
	mergeMessages,
	messageDeliveryState,
	isSelfChatConversation,
	looksLikeMarkdown,
	messageTextPresentation,
	messagesFormBubbleCluster,
	quotedMessagePreview,
	quotedPreviewFromMessage,
	resolveQuotedReplySource,
	buildChatViewerImages,
	normalizeWhatsAppReactions,
} from './whatsapp-utils';
import {
	MESSAGE_PAGE_SIZE,
	shouldProviderBackfill,
} from './whatsapp-message-sync';
import ExpandableMessageText from './ExpandableMessageText';
import { MessageAttachments } from './workspace/WaMessageAttachments';
import { GRADIENT } from './workspace/WaConversationRow';
import { ChatImageViewer } from './workspace/WaImageViewer';
import { WaReactionSummary } from './workspace/WaReactionSummary';
import MarkdownMessage from '../ai-free/MarkdownMessage';

function newClientMessageId() {
	if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
		return crypto.randomUUID();
	}
	return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function DeliveryTicks({ message, selfChat = false }) {
	const state = messageDeliveryState(message, { selfChat });
	if (state === 'hidden') return null;
	if (state === 'pending') return <Clock size={12} className="animate-pulse" />;
	if (state === 'read') return <CheckCheck size={12} className="text-[#53BDEB]" />;
	if (state === 'delivered') return <CheckCheck size={12} className="text-[#8696A0]" />;
	return <Check size={12} />;
}

function SplitAvatar({ label = '?', src = '', size = 36 }) {
	return (
		<div
			className="wa-avatar-3d relative grid shrink-0 place-items-center overflow-hidden rounded-full bg-[#dfe5e7] text-[#54656f] shadow-sm"
			style={{ width: size, height: size }}
			title={label}
		>
			<svg width="52%" height="52%" viewBox="0 0 24 24" aria-hidden="true">
				<path
					fill="currentColor"
					d="M19.652 19.405c.552-.115.882-.693.607-1.187c-.606-1.087-1.56-2.043-2.78-2.771C15.907 14.509 13.98 14 12 14s-3.907.508-5.479 1.447c-1.22.728-2.174 1.684-2.78 2.771c-.275.494.055 1.072.607 1.187a37.5 37.5 0 0 0 15.303 0"
				/>
				<circle cx="12" cy="8" r="5" fill="currentColor" />
			</svg>
			{src ? (
				<img
					src={src}
					alt=""
					className="absolute inset-0 h-full w-full object-cover"
					referrerPolicy="no-referrer"
					onError={event => {
						event.currentTarget.style.display = 'none';
					}}
				/>
			) : null}
		</div>
	);
}

export default function WhatsAppSplitPane({
	conversation,
	accountId,
	locale = 'en',
	labels = {},
	canCompose = true,
	onClose,
	liveMessage = null,
}) {
	const ar = String(locale).toLowerCase().startsWith('ar');
	const timeLocale = ar ? 'ar-EG' : 'en-GB';
	const conversationId = conversation?.id || null;
	const title = conversation ? conversationTitle(conversation) : '';
	const [messages, setMessages] = useState([]);
	const [loading, setLoading] = useState(false);
	const [loadingOlder, setLoadingOlder] = useState(false);
	const [hasMore, setHasMore] = useState(true);
	const [draft, setDraft] = useState('');
	const [recordingVoice, setRecordingVoice] = useState(false);
	const [recordingStarting, setRecordingStarting] = useState(false);
	const [recordingPaused, setRecordingPaused] = useState(false);
	const [recordingSeconds, setRecordingSeconds] = useState(0);
	const [pendingVoiceDraft, setPendingVoiceDraft] = useState(null);
	const scrollRef = useRef(null);
	// Images in this chat, for the same full-screen viewer the main chat opens.
	const [registeredImages, setRegisteredImages] = useState({});
	const [activeImageId, setActiveImageId] = useState(null);
	const chatImages = useMemo(() => buildChatViewerImages(messages, registeredImages), [messages, registeredImages]);
	const registerImage = useCallback((id, image) => {
		setRegisteredImages(current => {
			if (!image) {
				if (!current[id]) return current;
				const next = { ...current };
				delete next[id];
				return next;
			}
			if (current[id]?.url === image.url && current[id]?.previewUrl === image.previewUrl) return current;
			return { ...current, [id]: image };
		});
	}, []);
	const isGroupChat =
		conversation?.type === 'group' || String(conversation?.providerChatId || '').endsWith('@g.us');
	const resolveReactor = useCallback(
		reaction => {
			const key = typeof reaction === 'string' ? reaction : reaction?.actorKey;
			if (key === 'me') return { name: ar ? 'إنت' : 'You', sub: '', avatar: '' };
			const name =
				(typeof reaction === 'object' && reaction?.actorName) ||
				(isGroupChat ? String(key || '').split('@')[0] : title);
			return { name, sub: '', avatar: '' };
		},
		[ar, isGroupChat, title],
	);
	const loadingOlderRef = useRef(false);
	const messagesRef = useRef([]);
	const mediaRecorderRef = useRef(null);
	const recordingStreamRef = useRef(null);
	const recordingChunksRef = useRef([]);
	const recordingTimerRef = useRef(null);
	const recordingSecondsRef = useRef(0);
	const discardRecordingRef = useRef(false);
	const {
		voicePreviewActive,
		voicePreviewPlaying,
		voicePreviewProgress,
		voicePreviewCurrentTime,
		voicePreviewDuration,
		clearVoicePreview,
		toggleVoicePreview,
		seekVoicePreview,
	} = useVoiceRecordingPreview({
		mediaRecorderRef,
		recordingChunksRef,
		setRecordingPaused,
		labels,
	});
	const clearVoicePreviewRef = useRef(clearVoicePreview);
	clearVoicePreviewRef.current = clearVoicePreview;
	const stickToBottomRef = useRef(true);
	const hydrationRef = useRef({
		conversationId: null,
		providerHydratedAt: 0,
		lastProviderSyncAt: null,
	});
	const lastProviderSyncAtRef = useRef(conversation?.lastProviderSyncAt || null);
	lastProviderSyncAtRef.current = conversation?.lastProviderSyncAt || null;

	useEffect(() => {
		messagesRef.current = messages;
	}, [messages]);

	const loadMessages = useCallback(async () => {
		if (!conversationId) return;
		setLoading(true);
		setHasMore(true);
		try {
			const { data } = await api.get(`/whatsapp/conversations/${conversationId}/messages`, {
				params: { limit: MESSAGE_PAGE_SIZE, live: 0 },
			});
			const local = Array.isArray(data?.items)
				? data.items
				: Array.isArray(data)
					? data
					: [];
			let next = local;
			let providerHasMore;
			if (hydrationRef.current.conversationId !== conversationId) {
				hydrationRef.current = {
					conversationId,
					providerHydratedAt: 0,
					lastProviderSyncAt: lastProviderSyncAtRef.current || null,
				};
			} else if (lastProviderSyncAtRef.current) {
				hydrationRef.current.lastProviderSyncAt = lastProviderSyncAtRef.current;
			}
			const backfill = shouldProviderBackfill({
				canSync: Boolean(accountId && canCompose),
				itemCount: local.length,
				providerHydratedAt: hydrationRef.current.providerHydratedAt,
				lastProviderSyncAt:
					hydrationRef.current.lastProviderSyncAt || lastProviderSyncAtRef.current,
			});
			// Prefer Postgres page. Ask WhatsApp only when hydration policy says so —
			// never because the thread is simply shorter than one page.
			if (backfill.needed) {
				try {
					const synced = await api.post(
						`/whatsapp/conversations/${conversationId}/sync/latest`,
						null,
						{
							params: { limit: MESSAGE_PAGE_SIZE },
							timeout: 90000,
						},
					);
					const syncedItems = Array.isArray(synced?.data?.items)
						? synced.data.items
						: [];
					next = mergeMessages(local, syncedItems);
					providerHasMore = synced?.data?.hasMore;
					hydrationRef.current.providerHydratedAt = Date.now();
					hydrationRef.current.lastProviderSyncAt =
						synced?.data?.lastProviderSyncAt || new Date().toISOString();
				} catch {
					/* keep DB/local result */
				}
			} else if (local.length > 0) {
				hydrationRef.current.providerHydratedAt =
					hydrationRef.current.providerHydratedAt || Date.now();
			}
			setMessages(mergeMessages([], next, conversationId));
			setHasMore(
				typeof providerHasMore === 'boolean'
					? providerHasMore
					: local.length >= MESSAGE_PAGE_SIZE,
			);
			stickToBottomRef.current = true;
		} catch (error) {
			toast.error(
				error.response?.data?.message ||
					(ar ? 'تعذر تحميل الرسائل' : 'Could not load messages'),
			);
			setMessages([]);
		} finally {
			setLoading(false);
		}
	}, [accountId, ar, canCompose, conversationId]);

	const loadOlder = useCallback(async () => {
		const currentMessages = messagesRef.current;
		if (!conversationId || loadingOlderRef.current || !hasMore || !currentMessages.length) return;
		loadingOlderRef.current = true;
		setLoadingOlder(true);
		const box = scrollRef.current;
		const previousHeight = box?.scrollHeight || 0;
		const oldest = currentMessages[0];
		const previousCount = currentMessages.length;
		try {
			const { data } = await api.get(`/whatsapp/conversations/${conversationId}/messages`, {
				params: { before: oldest?.id, limit: MESSAGE_PAGE_SIZE, live: 0 },
			});
			let local = Array.isArray(data)
				? data
				: Array.isArray(data?.items)
					? data.items
					: [];
			let synced = [];
			let providerHasMore;
			// Explicit older load: ask WhatsApp Web when DB page is short/empty.
			if (accountId && canCompose && local.length < MESSAGE_PAGE_SIZE) {
				try {
					const response = await api.post(
						`/whatsapp/conversations/${conversationId}/sync/older`,
						null,
						{ params: { limit: MESSAGE_PAGE_SIZE, force: 1 }, timeout: 90_000 },
					);
					synced = Array.isArray(response?.data?.items) ? response.data.items : [];
					providerHasMore = response?.data?.hasMore;
				} catch {
					/* keep DB page */
				}
			}
			const incoming = [...local, ...synced];
			if (!incoming.length) {
				setHasMore(false);
				return;
			}
			setMessages(current => {
				const next = mergeMessages(incoming, current);
				const added = Math.max(0, next.length - previousCount);
				const dbHasMore = local.length >= MESSAGE_PAGE_SIZE;
				if (added === 0 && !dbHasMore) {
					setHasMore(typeof providerHasMore === 'boolean' ? Boolean(providerHasMore) : false);
				} else {
					setHasMore(
						typeof providerHasMore === 'boolean'
							? Boolean(providerHasMore) || dbHasMore
							: dbHasMore,
					);
				}
				return next;
			});
			requestAnimationFrame(() => {
				const currentBox = scrollRef.current;
				if (currentBox) {
					currentBox.scrollTop += currentBox.scrollHeight - previousHeight;
				}
			});
		} catch (error) {
			toast.error(
				error.response?.data?.message ||
					(ar ? 'تعذر تحميل رسائل أقدم' : 'Could not load older messages'),
			);
		} finally {
			loadingOlderRef.current = false;
			setLoadingOlder(false);
		}
	}, [accountId, ar, canCompose, conversationId, hasMore]);

	useEffect(() => {
		setDraft('');
		setMessages([]);
		void loadMessages();
	}, [loadMessages]);

	useEffect(() => {
		if (!liveMessage || !conversationId) return;
		if (liveMessage.conversationId && liveMessage.conversationId !== conversationId) return;
		stickToBottomRef.current = true;
		setMessages(current => mergeMessages(current, [liveMessage], conversationId));
	}, [conversationId, liveMessage]);

	useEffect(() => {
		const node = scrollRef.current;
		if (!node || !stickToBottomRef.current) return;
		node.scrollTop = node.scrollHeight;
	}, [messages.length, conversationId]);

	const stopVoiceRecording = useCallback((send = true) => {
		clearVoicePreviewRef.current?.();
		const recorder = mediaRecorderRef.current;
		if (!recorder || recorder.state === 'inactive') return;
		discardRecordingRef.current = !send;
		setRecordingPaused(false);
		recorder.stop();
	}, []);

	useEffect(
		() => () => {
			clearVoicePreviewRef.current?.();
			if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
			recordingStreamRef.current?.getTracks().forEach(track => track.stop());
			stopWarmVoiceStream();
			if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
				try {
					mediaRecorderRef.current.stop();
				} catch {
					/* ignore */
				}
			}
		},
		[],
	);

	const sendText = async event => {
		event?.preventDefault?.();
		if (recordingVoice) {
			stopVoiceRecording(true);
			return;
		}
		if (!conversationId || !draft.trim()) return;
		const targetConversationId = conversationId;
		const text = draft.trim();
		const clientMessageId = newClientMessageId();
		const optimistic = {
			id: `pending:${clientMessageId}`,
			clientMessageId,
			type: 'text',
			text,
			direction: 'outbound',
			status: 'pending',
			providerTimestamp: new Date().toISOString(),
			created_at: new Date().toISOString(),
			optimistic: true,
		};
		setDraft('');
		stickToBottomRef.current = true;
		setMessages(current => mergeMessages(current, [optimistic], targetConversationId));
		void (async () => {
			try {
				const { data } = await api.post(`/whatsapp/conversations/${targetConversationId}/messages`, {
					type: 'text',
					text,
					clientMessageId,
				});
				setMessages(current =>
					mergeMessages(current, [{ ...data.message, clientMessageId }], targetConversationId),
				);
			} catch (error) {
				setMessages(current => current.filter(item => item.id !== optimistic.id));
				setDraft(current => (current ? current : text));
				toast.error(
					error.response?.data?.message || (ar ? 'تعذر إرسال الرسالة' : 'Could not send message'),
				);
			}
		})();
	};

	const clearPendingVoiceDraft = useCallback(() => {
		setPendingVoiceDraft(current => {
			if (current?.previewUrl) {
				try {
					URL.revokeObjectURL(current.previewUrl);
				} catch {
					/* ignore */
				}
			}
			return null;
		});
	}, []);

	const restorePendingVoiceDraft = useCallback((file, seconds = 1) => {
		if (!file) return;
		setPendingVoiceDraft(current => {
			if (current?.previewUrl) {
				try {
					URL.revokeObjectURL(current.previewUrl);
				} catch {
					/* ignore */
				}
			}
			return {
				file,
				seconds: Math.max(1, Number(seconds) || 1),
				previewUrl: URL.createObjectURL(file),
			};
		});
	}, []);

	const sendVoiceFile = async (file, meta = {}) => {
		const durationSec = Math.max(1, Number(meta.seconds) || 1);
		if (!file || !conversationId || !accountId) {
			if (file) restorePendingVoiceDraft(file, durationSec);
			return false;
		}
		if (file.size > 25 * 1024 * 1024) {
			toast.error(ar ? 'حجم الملف يجب ألا يتجاوز 25 ميجابايت' : 'File size must not exceed 25 MB');
			restorePendingVoiceDraft(file, durationSec);
			return false;
		}
		const targetConversationId = conversationId;
		const uploadAccountId = accountId;
		const clientMessageId = newClientMessageId();
		const previewUrl = URL.createObjectURL(file);
		const optimistic = buildOptimisticMediaMessage({
			conversationId: targetConversationId,
			clientMessageId,
			type: 'voice',
			file,
			previewUrl,
		});
		stickToBottomRef.current = true;
		setMessages(current => mergeMessages(current, [optimistic], targetConversationId));
		clearPendingVoiceDraft();
		void (async () => {
			try {
				const form = new FormData();
				form.append('file', file);
				const { data: uploaded } = await api.post(
					`/whatsapp/accounts/${uploadAccountId}/media`,
					form,
					{
						maxBodyLength: Infinity,
						maxContentLength: Infinity,
					},
				);
				const { data } = await api.post(`/whatsapp/conversations/${targetConversationId}/messages`, {
					type: 'voice',
					fileId: uploaded.fileId,
					clientMessageId,
				});
				setMessages(current =>
					mergeMessages(current, [{ ...data.message, clientMessageId }], targetConversationId),
				);
			} catch (error) {
				setMessages(current => current.filter(item => item.id !== optimistic.id));
				restorePendingVoiceDraft(file, durationSec);
				toast.error(
					mediaUploadFailedMessage(error, locale) ||
						(ar ? 'تعذر إرسال الرسالة الصوتية' : 'Could not send voice message'),
				);
			} finally {
				window.setTimeout(() => URL.revokeObjectURL(previewUrl), 8000);
			}
		})();
		return true;
	};

	const pauseVoiceRecording = () => {
		clearVoicePreviewRef.current?.();
		const recorder = mediaRecorderRef.current;
		if (!recorder || recorder.state !== 'recording') return;
		try {
			if (typeof recorder.requestData === 'function') recorder.requestData();
			recorder.pause();
			setRecordingPaused(true);
		} catch {
			toast.error(ar ? 'تعذر إيقاف التسجيل' : 'Could not pause recording');
		}
	};

	const resumeVoiceRecording = () => {
		clearVoicePreviewRef.current?.();
		const recorder = mediaRecorderRef.current;
		if (!recorder || recorder.state !== 'paused') return;
		try {
			recorder.resume();
			setRecordingPaused(false);
		} catch {
			toast.error(ar ? 'تعذر استكمال التسجيل' : 'Could not resume recording');
		}
	};

	const isVoiceRecordingMode = recordingVoice || recordingStarting || Boolean(pendingVoiceDraft?.file);

	useEffect(() => {
		clearPendingVoiceDraft();
	}, [conversationId, clearPendingVoiceDraft]);

	const startVoiceRecording = async () => {
		if (!conversationId || recordingVoice || recordingStarting) return;
		if (
			typeof navigator === 'undefined' ||
			!navigator.mediaDevices?.getUserMedia ||
			typeof MediaRecorder === 'undefined'
		) {
			toast.error(ar ? 'التسجيل غير مدعوم' : 'Recording unsupported');
			return;
		}
		let stream = null;
		clearVoicePreviewRef.current?.();
		setRecordingStarting(true);
		try {
			stream = await getVoiceMediaStream();
			const recorder = createVoiceMediaRecorder(stream);
			recordingStreamRef.current = stream;
			mediaRecorderRef.current = recorder;
			recordingChunksRef.current = [];
			discardRecordingRef.current = false;
			recordingSecondsRef.current = 0;
			setRecordingSeconds(0);
			setRecordingPaused(false);
			setRecordingStarting(false);
			setRecordingVoice(true);

			recorder.ondataavailable = event => {
				if (event.data?.size) recordingChunksRef.current.push(event.data);
			};
			recorder.onstop = () => {
				if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
				recordingTimerRef.current = null;
				// Keep the mic warm for the next voice note (no new permission prompt).
				releaseVoiceMediaStream(recordingStreamRef.current);
				recordingStreamRef.current = null;
				mediaRecorderRef.current = null;
				const durationSec = Math.max(1, Math.round(recordingSecondsRef.current || 1));
				setRecordingVoice(false);
				setRecordingPaused(false);
				setRecordingSeconds(0);
				recordingSecondsRef.current = 0;
				const discard = discardRecordingRef.current;
				const chunks = recordingChunksRef.current;
				recordingChunksRef.current = [];
				if (discard || !chunks.length) return;
				const file = buildVoiceNoteFile(chunks, recorder, durationSec);
				if (!file) return;
				void sendVoiceFile(file, { seconds: durationSec });
			};
			recorder.start();
			// Quarter-second ticks so pause/resume does not skew the length (see the main composer).
			recordingTimerRef.current = setInterval(() => {
				if (mediaRecorderRef.current?.state !== 'recording') return;
				recordingSecondsRef.current += VOICE_TICK_SECONDS;
				const next = Math.floor(recordingSecondsRef.current);
				setRecordingSeconds(next);
				if (next >= VOICE_NOTE_MAX_SECONDS && recorder.state !== 'inactive') {
					discardRecordingRef.current = false;
					recorder.stop();
				}
			}, VOICE_TICK_SECONDS * 1000);
		} catch {
			stream?.getTracks().forEach(track => track.stop());
			setRecordingStarting(false);
			setRecordingVoice(false);
			setRecordingPaused(false);
			toast.error(ar ? 'تعذر الوصول للميكروفون' : 'Microphone access failed');
		}
	};

	useEffect(() => {
		if (!recordingVoice) return undefined;
		const onKeyDown = event => {
			if (event.key !== 'Enter' || event.shiftKey || event.altKey || event.metaKey || event.ctrlKey) return;
			if (event.repeat || event.isComposing || event.keyCode === 229) return;
			const target = event.target;
			if (target instanceof HTMLElement) {
				const tag = target.tagName;
				if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable) return;
				if (target.closest('[role="dialog"]')) return;
			}
			event.preventDefault();
			stopVoiceRecording(true);
		};
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	}, [recordingVoice]);

	if (!conversation) return null;

	return (
		// Colours come from the WhatsApp page's own theme variables (wa-desktop.css), like the main
		// chat, so the pane follows light/dark with it; Tailwind dark: classes did not, which left a
		// white frame and composer around dark bubbles.
		<section className="wa-split wa-split-pane wa-chat-thread-pane flex min-h-0 min-w-0 flex-col overflow-hidden" dir={ar ? 'rtl' : 'ltr'}>
			<header className="wa-split__head">
				<SplitAvatar label={title} src={conversationAvatarUrl(conversation)} size={40} />
				<div className="min-w-0 flex-1">
					<p className="wa-split__title wa-privacy-identity" title={title} dir="auto">
						{title}
					</p>
					<p className="wa-split__sub">
						<Columns2 size={12} aria-hidden="true" />
						<span className="truncate">
							{ar ? 'شات جانبي' : 'Split chat'}
							{conversation.assignedUser?.name ? ` · ${conversation.assignedUser.name}` : ''}
						</span>
					</p>
				</div>
				<button
					type="button"
					onClick={onClose}
					aria-label={ar ? 'إغلاق الشات الجانبي' : 'Close split chat'}
					title={ar ? 'إغلاق الشات الجانبي' : 'Close split chat'}
					className="wa-split__icon-btn"
				>
					<X size={18} />
				</button>
			</header>

			<div className="wa-chat-wallpaper-host relative flex min-h-0 flex-1 flex-col">
			<div className="wa-chat-wallpaper-layer" aria-hidden="true" />
			<div
				ref={scrollRef}
				className="wa-message-wallpaper relative z-[1] min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-3 nice-scroll"
				onScroll={event => {
					const node = event.currentTarget;
					stickToBottomRef.current =
						node.scrollHeight - node.scrollTop - node.clientHeight < 80;
					if (!loading && !loadingOlder && hasMore && node.scrollHeight > node.clientHeight + 8 && node.scrollTop < 50) {
						void loadOlder();
					}
				}}
			>
				{loadingOlder ? (
					<div className="wa-split__muted flex justify-center py-2">
						<Loader2 size={16} className="animate-spin" />
					</div>
				) : null}
				{loading && messages.length === 0 ? (
					<div className="wa-split__muted flex h-40 items-center justify-center">
						<Loader2 size={22} className="animate-spin" />
					</div>
				) : messages.length === 0 ? (
					<p className="wa-split__muted py-10 text-center text-sm">
						{ar ? 'لا توجد رسائل بعد' : 'No messages yet'}
					</p>
				) : (
					<div className="wa-message-thread">
					{messages.map((message, index) => {
						const mine = message.direction === 'outbound';
						const followsSame = messagesFormBubbleCluster(messages[index - 1], message, { isGroupChat });
						const precedesSame = messagesFormBubbleCluster(message, messages[index + 1], { isGroupChat });
						const kinds = (message.attachments || []).map(item => String(item?.type || '').toLowerCase());
						const isVoice = kinds.some(kind => ['audio', 'ptt', 'voice'].includes(kind));
						const isVisual = kinds.some(kind => ['image', 'sticker', 'video'].includes(kind));
						const reactions = normalizeWhatsAppReactions(message.reactions);
						const quoteThumb = message.replyTo ? quotedPreviewFromMessage(message) : null;
						const quotedSource = message.replyTo ? resolveQuotedReplySource(message.replyTo, messages) : null;
						const quoted = message.replyTo
							? quotedMessagePreview(quotedSource || message.replyTo, locale, { isGroupChat })
							: null;
						const quotedMine = (quotedSource || message.replyTo)?.direction === 'outbound';
						const quotedAuthor =
							quoted?.senderName || (quotedMine ? (ar ? 'أنت' : 'You') : !isGroupChat ? title : null);
						const quotedBody = quoted && !quoted.isVoice ? messageTextPresentation(quoted.body) : null;
						const presentation = messageTextPresentation(message.text);
						const attachments = message.attachments || [];
						const textIsMarkdown = looksLikeMarkdown(message.text);
						return (
							// Same row wrapper as the main thread: its bottom padding is the gap between messages.
							<div
								key={message.id}
								className={`wa-message-row min-w-0 max-w-full ${followsSame ? 'wa-follows-same' : ''} ${precedesSame ? 'wa-precedes-same' : ''}`}
							>
							<div
								className={`wa-message-line flex min-w-0 max-w-full ${mine ? 'justify-end' : 'justify-start'} ${message.optimistic ? 'opacity-70' : ''} ${reactions.length ? 'has-reactions' : ''}`}
							>
								<div
									className={`wa-message-bubble relative min-w-0 max-w-[65%] shrink ${mine ? 'wa-message-mine' : 'wa-message-other'} ${
										followsSame ? 'wa-follows-same' : 'wa-has-tail'
									} ${precedesSame ? 'wa-precedes-same' : ''} ${isVisual ? 'wa-message-media' : ''} ${
										isVoice ? 'wa-message-voice' : ''
									} ${isVisual && message.text ? 'wa-message-has-caption' : ''} wa-split__bubble ${mine ? 'is-mine' : 'is-theirs'}`}
								>
									{message.replyTo && quoted ? (
										<div className={`wa-reply-quote mb-2 ${quotedMine ? 'is-mine' : 'is-theirs'}`}>
											<div className="wa-reply-quote__content">
												{quotedAuthor ? (
													<p className="wa-reply-quote__sender" dir="auto">
														{quotedAuthor}
													</p>
												) : null}
												<p
													className={`wa-reply-quote__body ${quoted.isDeleted ? 'wa-reply-quote__body--deleted' : ''} ${quotedBody?.className || ''}`}
													dir={quotedBody?.dir}
													lang={quotedBody?.lang}
													style={quotedBody?.style}
												>
													{quoted.isVoice ? (
														<Mic size={12} className="wa-reply-quote__voice-icon shrink-0" aria-hidden="true" />
													) : null}
													<span className="min-w-0">{quoted.body}</span>
												</p>
											</div>
											{quoteThumb ? (
												<img src={quoteThumb} alt="" loading="lazy" className="wa-reply-quote-thumb" />
											) : null}
										</div>
									) : null}
									{attachments.length ? (
										<MessageAttachments
											attachments={attachments}
											mine={mine}
											labels={labels}
											onImageReady={registerImage}
											onOpenImage={setActiveImageId}
											messageRaw={message.raw}
											message={message}
											avatarLabel={mine ? (ar ? 'أنا' : 'Me') : title || '?'}
											avatarSrc={mine ? '' : conversationAvatarUrl(conversation)}
										/>
									) : null}
									{message.text ? (
										<div
											className="wa-message-copy"
											dir={presentation.dir}
											lang={presentation.lang}
										>
											<div className="wa-message-copy-body">
												<ExpandableMessageText
												text={message.text}
												dir={presentation.dir}
												lang={presentation.lang}
												style={{
													...presentation.style,
													...(textIsMarkdown ? { whiteSpace: 'normal' } : null),
												}}
												className={`wa-message-text ${
													textIsMarkdown ? 'wa-message-text--md' : 'whitespace-pre-wrap'
												} ${presentation.className || ''}`}
												readMoreLabel={labels.readMore || (ar ? 'اقرأ المزيد' : 'Read more')}
												previewChars={textIsMarkdown ? 3600 : undefined}
												previewLines={textIsMarkdown ? 64 : undefined}
												readMoreStep={textIsMarkdown ? 2400 : undefined}
												readMoreLines={textIsMarkdown ? 40 : undefined}
												renderText={value =>
													textIsMarkdown || looksLikeMarkdown(value) ? (
														<MarkdownMessage content={value} className="wa-chat-md" />
													) : (
														value
													)
												}
											/>
											<div className="wa-message-meta wa-split__meta">
												{new Date(message.providerTimestamp || message.created_at).toLocaleTimeString(timeLocale, {
													hour: '2-digit',
													minute: '2-digit',
												})}
												{mine ? (
													<DeliveryTicks
														message={message}
														selfChat={isSelfChatConversation(conversation)}
													/>
												) : null}
											</div>
										</div>
										</div>
									) : (
										<div className="wa-message-meta wa-split__meta">
											{new Date(message.providerTimestamp || message.created_at).toLocaleTimeString(timeLocale, {
												hour: '2-digit',
												minute: '2-digit',
											})}
											{mine ? (
												<DeliveryTicks
													message={message}
													selfChat={isSelfChatConversation(conversation)}
												/>
											) : null}
										</div>
									)}
									{reactions.length ? (
										<WaReactionSummary reactions={reactions} mine={mine} locale={locale} resolve={resolveReactor} disabled />
									) : null}
								</div>
							</div>
							</div>
						);
					})}
					</div>
				)}
			</div>
			</div>

			{canCompose ? (
				<form
					onSubmit={sendText}
					className={`wa-split__composer wa-composer flex shrink-0 items-center gap-2 border-0 p-2 ${isVoiceRecordingMode ? 'is-recording' : ''}`}
				>
					{recordingVoice ? (
						<div dir="ltr" className="wa-vr-shell is-live">
							<VoiceRecordingBar
								stream={recordingStreamRef.current}
								seconds={recordingSeconds}
								paused={recordingPaused}
								labels={labels}
								onCancel={() => stopVoiceRecording(false)}
								onPause={pauseVoiceRecording}
								onResume={resumeVoiceRecording}
								onPreview={() => void toggleVoicePreview()}
								previewActive={voicePreviewActive}
								previewPlaying={voicePreviewPlaying}
								previewProgress={voicePreviewProgress}
								previewCurrentTime={voicePreviewCurrentTime}
								previewDuration={voicePreviewDuration}
								onPreviewSeek={seekVoicePreview}
								onSend={() => stopVoiceRecording(true)}
							/>
						</div>
					) : pendingVoiceDraft?.file ? (
						<div dir="ltr" className="wa-vr-shell is-ready">
							<VoiceRecordingBar
								ready
								sending={false}
								seconds={pendingVoiceDraft.seconds}
								labels={{
									...labels,
									voiceReadyToSend: ar ? 'جاهز للإرسال' : 'Ready to send',
									voiceReadyHint: ar
										? 'فشل الإرسال — اضغط إرسال للمحاولة مرة أخرى'
										: 'Send failed — tap send to try again',
								}}
								onCancel={clearPendingVoiceDraft}
								onSend={() => {
									const draftVoice = pendingVoiceDraft;
									if (!draftVoice?.file) return;
									void sendVoiceFile(draftVoice.file, { seconds: draftVoice.seconds });
								}}
							/>
						</div>
					) : (
						// Same pill as the main chat's composer (.wa-input-pill / .wa-input-field / send / mic),
						// so the shared composer styles draw both alike.
						<div dir="ltr" className="wa-input-pill flex min-h-11 min-w-0 flex-1 items-center gap-1 rounded-[24px] px-1.5 py-1">
							<div className="wa-input-field">
								<textarea
									value={draft}
									onChange={event => setDraft(event.target.value)}
									onKeyDown={event => {
										if (event.key === 'Enter' && !event.shiftKey) {
											event.preventDefault();
											void sendText(event);
										}
									}}
									rows={1}
									dir={messageTextPresentation(draft).dir}
									placeholder={labels.message || (ar ? 'اكتب رسالة' : 'Write a message')}
									aria-label={labels.message || (ar ? 'اكتب رسالة' : 'Write a message')}
									className={`wa-composer-input max-h-28 min-h-9 min-w-0 flex-1 resize-none bg-transparent px-1.5 leading-5 outline-none ${messageTextPresentation(draft).className || ''}`}
								/>
							</div>
							{draft.trim() ? (
								<button
									type="submit"
									className="wa-send-button"
									style={{ background: GRADIENT }}
									aria-label={labels.send || (ar ? 'إرسال' : 'Send')}
								>
									<Send size={17} strokeWidth={2.1} />
								</button>
							) : (
								<div className="wa-composer-end-actions flex shrink-0 items-center gap-0.5">
									<button
										type="button"
										disabled={recordingStarting}
										onClick={() => void startVoiceRecording()}
										className={`wa-mic-button wa-input-action ${recordingStarting ? 'is-active is-armed' : ''}`}
										title={labels.recordVoice || (ar ? 'تسجيل صوت' : 'Record voice')}
										aria-label={labels.recordVoice || (ar ? 'تسجيل صوت' : 'Record voice')}
									>
										<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="wa-composer-mic-icon">
											<path
												fill="currentColor"
												d="M12 14a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v5a3 3 0 0 0 3 3Zm4.89-3a4.89 4.89 0 0 1-9.78 0H5.5a6.5 6.5 0 0 0 5.75 6.21V21h1.5v-3.79A6.5 6.5 0 0 0 18.5 11h-1.61Z"
											/>
										</svg>
									</button>
								</div>
							)}
						</div>
					)}
				</form>
			) : (
				<p className="wa-split__muted wa-split__readonly">
					{ar ? 'لا يمكن الكتابة في هذا الشات' : 'You cannot compose in this chat'}
				</p>
			)}
			{activeImageId ? (
				<ChatImageViewer
					images={chatImages}
					activeId={activeImageId}
					onClose={() => setActiveImageId(null)}
					onChange={setActiveImageId}
				/>
			) : null}
		</section>
	);
}

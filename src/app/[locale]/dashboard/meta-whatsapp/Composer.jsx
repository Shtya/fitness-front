import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FileText, Image as ImageIcon, LayoutTemplate, LoaderCircle, Mic, Paperclip, SendHorizontal, Trash2, Video, X, Zap } from 'lucide-react';
import { formatAudioClock } from './mw-helpers';
import { Btn, IconBtn } from './mw-ui';

/** Meta drops the typing indicator after 25 s, so it is renewed a little earlier while typing goes on. */
const TYPING_SHOWN_MS = 25000;
const TYPING_RENEW_MS = 20000;

const BARS = Array.from({ length: 44 }, (_, i) => i);

/** Files on the clipboard, unless the copy is really text (Word and Excel add a picture of it). */
function pastedFiles(data) {
	const files = [...(data?.files || [])];
	const types = [...(data?.types || [])];
	if (!files.length || (types.includes('text/plain') && types.includes('text/html'))) return [];
	return files;
}

function Attachment({ item, onRemove, disabled, t }) {
	const Icon = item.file.type.startsWith('video/') ? Video : FileText;
	return (
		<div className="mw-attachment">
			{item.url ? (
				// eslint-disable-next-line @next/next/no-img-element
				<img src={item.url} alt={item.file.name} />
			) : (
				<div className="mw-attachment__file">
					<Icon />
					<span className="truncate" dir="auto">{item.file.name}</span>
				</div>
			)}
			<button type="button" className="mw-attachment__x" disabled={disabled} onClick={onRemove} aria-label={t.removeAttachment} title={t.removeAttachment}>
				<X />
			</button>
		</div>
	);
}

function Recording({ seconds, level, onCancel, onSend, t }) {
	return (
		<div className="mw-compose mw-rec">
			<IconBtn label={t.recordingCancel} className="is-danger" onClick={onCancel}>
				<Trash2 />
			</IconBtn>
			<span className="mw-rec__dot" />
			<span className="mw-rec__time" role="timer" aria-label={t.recording}>{formatAudioClock(seconds)}</span>
			<div className="mw-rec__wave" aria-hidden dir="ltr">
				{BARS.map(i => (
					<span key={i} style={{ height: Math.max(4, Math.round((0.18 + Math.abs(Math.sin(i * 0.7 + seconds * 4)) * level) * 30)) }} />
				))}
			</div>
			<button type="button" className="mw-send" onClick={onSend} aria-label={t.recordingSend} title={t.recordingSend}>
				<SendHorizontal className="mw-flip" />
			</button>
		</div>
	);
}

export default function Composer({
	t,
	chatId,
	canWrite,
	draft,
	onDraft,
	onTyping,
	attachments,
	onAttach,
	onRemoveAttachment,
	onSend,
	sending,
	onTemplate,
	onQuickReplies,
	recording,
	recordingSeconds,
	recordingLevel,
	onStartRecording,
	onCancelRecording,
	onStopRecording,
}) {
	const boxRef = useRef(null);
	const imageRef = useRef(null);
	const fileRef = useRef(null);
	const typing = useRef({ sentAt: 0, timer: 0 });
	const [typingShown, setTypingShown] = useState(false);
	const attachRef = useRef(onAttach);
	attachRef.current = onAttach;

	useLayoutEffect(() => {
		const el = boxRef.current;
		if (!el) return;
		el.style.height = 'auto';
		el.style.height = `${el.scrollHeight}px`;
	}, [draft, chatId, canWrite, recording]);

	useEffect(() => {
		if (window.matchMedia('(hover: hover)').matches) boxRef.current?.focus();
	}, [chatId]);

	// A new chat, or a message just sent, starts over.
	const resetTyping = () => {
		clearTimeout(typing.current.timer);
		typing.current = { sentAt: 0, timer: 0 };
		setTypingShown(false);
	};
	useEffect(() => resetTyping, [chatId]);

	function noteTyping(text) {
		const run = typing.current;
		if (!text.trim() || Date.now() - run.sentAt < TYPING_RENEW_MS) return;
		run.sentAt = Date.now();
		onTyping()
			.then(({ shown }) => {
				if (!shown || typing.current !== run) return;
				setTypingShown(true);
				clearTimeout(run.timer);
				run.timer = setTimeout(() => setTypingShown(false), TYPING_SHOWN_MS);
			})
			.catch(() => {});
	}

	function send() {
		resetTyping();
		onSend();
	}

	// Ctrl+V attaches an image wherever the focus is, except in another field or an open dialog.
	useEffect(() => {
		if (!canWrite || recording) return undefined;
		const onPaste = e => {
			const field = e.target?.closest?.('input, textarea, [contenteditable="true"]');
			if (field && field !== boxRef.current) return;
			if (document.querySelector('.mw-veil')) return;
			const files = pastedFiles(e.clipboardData);
			if (!files.length) return;
			e.preventDefault();
			attachRef.current(files);
			boxRef.current?.focus();
		};
		window.addEventListener('paste', onPaste);
		return () => window.removeEventListener('paste', onPaste);
	}, [canWrite, recording]);

	const pick = e => {
		const files = [...(e.target.files || [])];
		e.target.value = '';
		if (files.length) onAttach(files);
	};

	if (!canWrite) {
		return (
			<div className="mw-compose mw-locked">
				<p>{t.windowClosedLong}</p>
				<Btn className="is-primary" icon={LayoutTemplate} onClick={onTemplate} disabled={sending}>
					{t.sendTemplate}
				</Btn>
			</div>
		);
	}

	if (recording) {
		return <Recording seconds={recordingSeconds} level={recordingLevel} onCancel={onCancelRecording} onSend={onStopRecording} t={t} />;
	}

	const hasContent = Boolean(draft.trim() || attachments.length);
	const tools = [
		{ icon: ImageIcon, label: t.attachImage, run: () => imageRef.current?.click() },
		{ icon: Paperclip, label: t.attachFile, run: () => fileRef.current?.click() },
		{ icon: LayoutTemplate, label: t.templates, run: onTemplate },
		{ icon: Zap, label: t.fastReplies, run: onQuickReplies },
	];

	return (
		<form
			className="mw-compose"
			onSubmit={e => {
				e.preventDefault();
				send();
			}}
		>
			<input ref={imageRef} type="file" accept="image/*" multiple className="hidden" onChange={pick} />
			<input ref={fileRef} type="file" accept="image/*,audio/*,video/*,.pdf,.doc,.docx" multiple className="hidden" onChange={pick} />
			{attachments.length ? (
				<div className="mw-attachments mw-scroll">
					{attachments.map(item => (
						<Attachment key={item.id} item={item} disabled={sending} onRemove={() => onRemoveAttachment(item.id)} t={t} />
					))}
				</div>
			) : null}
			<textarea
				ref={boxRef}
				rows={1}
				dir="auto"
				value={draft}
				onChange={e => {
					onDraft(e.target.value);
					noteTyping(e.target.value);
				}}
				onKeyDown={e => {
					if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
					e.preventDefault();
					send();
				}}
				placeholder={attachments.length ? t.addCaption : t.typeMessage}
				aria-label={t.typeMessage}
			/>
			<div className="mw-compose__tools">
				{tools.map(({ icon: Icon, label, run }) => (
					<button key={label} type="button" className="mw-tool" onClick={run} disabled={sending} title={label} aria-label={label}>
						<Icon />
						<span>{label}</span>
					</button>
				))}
				<span className="mw-compose__spacer">{typingShown ? t.typingShown : null}</span>
				{hasContent || sending ? (
					<button type="submit" className="mw-send" disabled={sending} aria-label={t.send} title={t.send}>
						{sending ? <LoaderCircle className="animate-spin" /> : <SendHorizontal className="mw-flip" />}
					</button>
				) : (
					<button type="button" className="mw-send" onClick={onStartRecording} aria-label={t.voiceNote} title={t.voiceNote}>
						<Mic />
					</button>
				)}
			</div>
		</form>
	);
}

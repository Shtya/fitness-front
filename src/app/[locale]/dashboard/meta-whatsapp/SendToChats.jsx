import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CircleAlert, CircleCheck, LoaderCircle, Paperclip, Search, SendHorizontal } from 'lucide-react';
import { metaWhatsAppApi } from './meta-whatsapp-api';
import { careWindowLeftMs, formatWindowLeft, getMessageTranslateText, messageCaption, readApiError, toSendableImage } from './mw-helpers';
import { Avatar, Btn, Dialog, Empty, Spinner } from './mw-ui';
import { plainText, sendToChats } from './send-many';

const nameOf = chat => chat.displayName || chat.businessName || chat.waId;

/** What can be sent again: text, a template's text, or a file. */
export const canResend = m => Boolean(m.hasMedia || getMessageTranslateText(m));

async function toPart(m, templates) {
	if (!m.hasMedia) return { text: getMessageTranslateText(m, templates) };
	const blob = await metaWhatsAppApi.mediaBlob(m.mediaUrl);
	const type = String(m.mediaMimeType || blob.type || '').split(';')[0];
	const name = m.mediaFileName || `${m.messageType}.${type.split('/')[1] || 'bin'}`;
	return {
		file: await toSendableImage(new File([blob], name, { type })),
		caption: messageCaption(m),
		asVoice: m.messageType === 'voice',
	};
}

const sendPart = (conversationId, part) =>
	part.file
		? metaWhatsAppApi.sendMedia({ conversationId, ...part })
		: metaWhatsAppApi.sendText({ conversationId, text: part.text });

function State({ result, t }) {
	if (!result) return null;
	if (result.state === 'sending') return <LoaderCircle className="animate-spin" aria-label={t.ticks.pending} />;
	if (result.state === 'sent') return <CircleCheck className="is-sent" aria-label={t.sentState} />;
	return <CircleAlert className="is-failed" aria-label={t.ticks.failed} />;
}

/**
 * One message to several chats. With `messages`, those are sent again as new messages (no "forwarded" mark)
 * and any chat can be picked; without, a new text is written for the `chats` given.
 */
export default function SendToChats({ chats, messages, templates, skipId, onSent, onClose, t }) {
	const [list, setList] = useState(chats || null);
	const [q, setQ] = useState('');
	const [text, setText] = useState('');
	const [picked, setPicked] = useState(
		() => new Map((chats || []).filter(c => careWindowLeftMs(c.lastInboundAt) > 0).map(c => [c.id, c])),
	);
	const [results, setResults] = useState({});
	const [running, setRunning] = useState(false);
	const [error, setError] = useState('');
	const done = useRef(new Map());
	const parts = useRef(null);
	const stopped = useRef(false);
	const forwarding = Boolean(messages);

	useEffect(() => {
		if (!forwarding) return undefined;
		const abort = new AbortController();
		const timer = setTimeout(
			() =>
				metaWhatsAppApi
					.conversations({ q: q.trim() || undefined, limit: 500 }, abort.signal)
					.then(rows => setList((Array.isArray(rows) ? rows : []).filter(c => c.id !== skipId)))
					.catch(err => !abort.signal.aborted && setError(readApiError(err, t.loadError))),
			q ? 250 : 0,
		);
		return () => {
			clearTimeout(timer);
			abort.abort();
		};
	}, [forwarding, q, skipId, t.loadError]);

	const rows = useMemo(() => {
		const withLeft = (list || []).map(chat => ({ chat, left: careWindowLeftMs(chat.lastInboundAt) }));
		return [...withLeft.filter(r => r.left > 0), ...withLeft.filter(r => !(r.left > 0))];
	}, [list]);
	const closed = rows.filter(r => !(r.left > 0)).length;
	const started = Object.keys(results).length > 0;
	const waiting = [...picked.keys()].filter(id => results[id]?.state !== 'sent');
	const sentCount = Object.values(results).filter(r => r.state === 'sent').length;
	const ready = waiting.length > 0 && (forwarding || text.trim());

	const close = useCallback(() => {
		stopped.current = true;
		onClose();
	}, [onClose]);

	function toggle(chat) {
		setPicked(current => {
			const next = new Map(current);
			if (!next.delete(chat.id)) next.set(chat.id, chat);
			return next;
		});
	}

	async function submit(e) {
		e.preventDefault();
		if (!ready || running) return;
		setRunning(true);
		setError('');
		stopped.current = false;
		try {
			// Kept for a retry, so everyone gets the same thing.
			if (!parts.current) parts.current = forwarding ? await Promise.all(messages.map(m => toPart(m, templates))) : [{ text: text.trim() }];
		} catch (err) {
			setError(readApiError(err, t.mediaUnavailable));
			setRunning(false);
			return;
		}
		let failed = 0;
		await sendToChats({
			chatIds: waiting,
			parts: parts.current,
			send: sendPart,
			done: done.current,
			isStopped: () => stopped.current,
			onState: (id, result) => {
				if (result.state === 'failed') failed += 1;
				setResults(all => ({ ...all, [id]: result }));
			},
		});
		setRunning(false);
		onSent(!failed && !stopped.current);
	}

	return (
		<Dialog
			title={forwarding ? t.sendToChatTitle : t.sendManyTitle}
			hint={forwarding ? t.sendToChatHint : closed ? t.sendManyClosed(closed) : t.sendManyHint}
			closeLabel={t.errorDismiss}
			onClose={close}
			onSubmit={submit}
			footer={
				<>
					{started ? <span className="mw-sendto__count" role="status">{t.sentOf(sentCount, picked.size)}</span> : null}
					<Btn onClick={close}>{running ? t.stopSending : t.cancel}</Btn>
					<Btn type="submit" className="is-primary" icon={SendHorizontal} busy={running} disabled={!ready}>
						{started && !running ? t.retryFailed(waiting.length) : t.sendToCount(waiting.length)}
					</Btn>
				</>
			}
		>
			{forwarding ? (
				<div className="mw-sendto__what">
					{messages.slice(0, 3).map(m => (
						<p key={m.id} dir="auto">
							{m.hasMedia ? <Paperclip /> : null}
							{plainText(getMessageTranslateText(m, templates)) || m.mediaFileName || t.fileMessage}
						</p>
					))}
					{messages.length > 3 ? <p>+{messages.length - 3}</p> : null}
				</div>
			) : (
				<label className="mw-field">
					<span className="mw-field__label">{t.sendManyText}</span>
					<textarea className="mw-input" dir="auto" rows={5} maxLength={4000} autoFocus required readOnly={running || started} value={text} onChange={e => setText(e.target.value)} />
				</label>
			)}
			{error ? <p className="mw-error" role="alert">{error}</p> : null}
			{forwarding ? (
				<label className="mw-search">
					<Search />
					<input className="mw-input" autoFocus value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && e.preventDefault()} placeholder={t.search} aria-label={t.search} />
				</label>
			) : null}
			{!list ? (
				error ? null : <div className="mw-empty"><Spinner /></div>
			) : !rows.length ? (
				<Empty>{t.noConversations}</Empty>
			) : (
				<div className="mw-sendto">
					{rows.map(({ chat, left }) => (
						<label key={chat.id} className={left > 0 ? '' : 'is-closed'}>
							<input
								type="checkbox"
								checked={picked.has(chat.id)}
								disabled={!(left > 0) || running || results[chat.id]?.state === 'sent'}
								onChange={() => toggle(chat)}
							/>
							<Avatar name={nameOf(chat)} size={38} leftMs={left} />
							<span className="min-w-0 flex-1">
								<span className="mw-sendto__name"><bdi>{nameOf(chat)}</bdi></span>
								<small className={results[chat.id]?.state === 'failed' ? 'mw-error' : ''}>
									{results[chat.id]?.state === 'failed'
										? readApiError(results[chat.id].error, t.sendError)
										: left > 0
											? t.timeLeft(formatWindowLeft(left, t))
											: t.closedNeedsTemplate}
								</small>
							</span>
							<State result={results[chat.id]} t={t} />
						</label>
					))}
				</div>
			)}
		</Dialog>
	);
}

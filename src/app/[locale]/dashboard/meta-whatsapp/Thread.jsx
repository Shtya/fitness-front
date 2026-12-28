import { useMemo } from 'react';
import { CircleCheckBig, Languages, LoaderCircle, MessageCircle } from 'lucide-react';
import {
	RichMessageText,
	TemplateActionButtons,
	buildChatRows,
	detectTranslateTarget,
	formatTime,
	getMessageTranslateText,
	isMediaPlaceholderBody,
	messageCaption,
	resolveTemplateMessageParts,
	withDayMarkers,
} from './mw-helpers';
import { canResend } from './SendToChats';
import { ImageGridBubble, MediaBubble, StatusTicks } from './mw-media';

function MessageBody({ m, type, templateParts, unsupported, onPhoneClick, onOpenMedia, t }) {
	const mine = m.direction === 'outbound';
	const caption = messageCaption(m);
	const isButtonReply = type === 'button' || type === 'interactive' || /^\[button\]/i.test(String(m.body || ''));
	const rich = text => <RichMessageText text={text} onPhoneClick={onPhoneClick} />;
	const plain = caption || (type === 'text' && m.body && !isMediaPlaceholderBody(m.body) ? m.body : '');
	return (
		<>
			{m.hasMedia ? <MediaBubble message={m} mine={mine} labels={t} onOpenMedia={onOpenMedia} /> : null}
			{type === 'sticker' && !m.hasMedia ? <div style={{ color: 'var(--mw-ink-3)' }}>{t.stickerUnavailable}</div> : null}
			{unsupported ? <div style={{ color: 'var(--mw-ink-3)' }}>{t.unsupportedMessage}</div> : null}
			{templateParts ? (
				<div className="whitespace-pre-wrap break-words" dir="auto">
					{templateParts.header ? <div className="font-bold">{rich(templateParts.header)}</div> : null}
					{templateParts.body ? <div>{rich(templateParts.body)}</div> : null}
					{templateParts.footer ? <div className="mt-1 text-[13px]" style={{ color: 'var(--mw-ink-3)' }}>{rich(templateParts.footer)}</div> : null}
				</div>
			) : unsupported ? null : isButtonReply ? (
				<div className="flex items-center gap-2 font-semibold" style={{ color: 'var(--mw-link)' }}>
					<MessageCircle className="h-4 w-4 shrink-0" />
					<span className="break-words" dir="auto">{caption || m.body || t.buttonQuickReply}</span>
				</div>
			) : plain ? (
				<div className={`whitespace-pre-wrap break-words ${m.hasMedia ? 'mt-1.5' : ''}`} dir="auto">{rich(plain)}</div>
			) : null}
		</>
	);
}

/** Ctrl+click picks a message; once one is picked, a plain click picks too. */
function pickProps(messages, picked, onPick) {
	const usable = messages.filter(canResend);
	return {
		'data-picked': (usable.length > 0 && usable.every(m => picked.has(m.id))) || undefined,
		onClickCapture: e => {
			if (!usable.length || !(picked.size || e.ctrlKey || e.metaKey)) return;
			e.preventDefault();
			e.stopPropagation();
			onPick(usable);
		},
	};
}

function PickButton({ onPick, t }) {
	return (
		<button type="button" className="mw-icon-btn mw-msg__tool" onClick={onPick} title={t.pickMessage} aria-label={t.pickMessage}>
			<CircleCheckBig />
		</button>
	);
}

function Message({ m, continued, isLastMine, templates, translation, picked, onPick, onTranslate, onPhoneClick, onOpenMedia, locale, t }) {
	const mine = m.direction === 'outbound';
	const type = String(m.messageType || '').toLowerCase();
	const isSticker = type === 'sticker';
	const unsupported = type === 'unsupported' || /^\[unsupported\]$/i.test(String(m.body || '').trim());
	const templateParts = type === 'template' ? resolveTemplateMessageParts(m, templates) : null;
	const translateText = isSticker || unsupported ? '' : getMessageTranslateText(m, templates);
	const translateTitle =
		translation?.open && translation?.text
			? t.translateHide
			: detectTranslateTarget(translateText) === 'en'
				? t.translateToEn
				: t.translateToAr;
	const visualMedia = m.hasMedia && (type === 'image' || type === 'video');

	return (
		<div className={`mw-msg ${mine ? 'is-mine' : ''} ${continued ? 'is-continued' : ''}`} {...pickProps([m], picked, onPick)}>
			<div className="mw-msg__line">
				<div className={`mw-bubble ${isSticker ? 'is-bare' : ''}`}>
					<div className={isSticker ? '' : `mw-bubble__pad ${visualMedia ? 'has-media' : ''}`}>
						<MessageBody m={m} type={type} templateParts={templateParts} unsupported={unsupported} onPhoneClick={onPhoneClick} onOpenMedia={onOpenMedia} t={t} />
						<div className="mw-bubble__meta">
							<span>{formatTime(m.createdAt || m.providerTimestamp, locale)}</span>
							{mine ? <StatusTicks status={m.status} withText={isLastMine} t={t} /> : null}
						</div>
						{m.errorMessage ? <div className="mw-error">{m.errorMessage}</div> : null}
					</div>
					{templateParts ? <TemplateActionButtons buttons={templateParts.buttons} /> : null}
				</div>
				{translateText ? (
					<button
						type="button"
						className={`mw-icon-btn mw-msg__tool ${translation?.open ? 'is-on' : ''}`}
						onClick={() => onTranslate(m)}
						disabled={translation?.loading}
						title={translateTitle}
						aria-label={translateTitle}
					>
						{translation?.loading ? <LoaderCircle className="animate-spin" /> : <Languages />}
					</button>
				) : null}
				{canResend(m) ? <PickButton onPick={() => onPick([m])} t={t} /> : null}
			</div>
			{translation?.open && !translation.loading ? (
				<div className="mw-translation" dir={translation.targetLang === 'ar' ? 'rtl' : 'ltr'}>
					{translation.error ? <span className="mw-error">{translation.error}</span> : <span className="whitespace-pre-wrap break-words">{translation.text}</span>}
				</div>
			) : null}
		</div>
	);
}

export default function Thread({ messages, templates, translations, picked, onPick, onTranslate, onPhoneClick, onOpenMedia, locale, t }) {
	const rows = useMemo(() => withDayMarkers(buildChatRows(messages), locale, t), [messages, locale, t]);
	const lastMineId = useMemo(() => messages.findLast(m => m.direction === 'outbound')?.id, [messages]);
	return rows.map(row => {
		if (row.kind === 'day') return <div key={row.key} className="mw-day"><span>{row.label}</span></div>;
		if (row.kind === 'image_grid') {
			const mine = row.direction === 'outbound';
			return (
				<div key={row.key} className={`mw-msg ${mine ? 'is-mine' : ''} ${row.continued ? 'is-continued' : ''}`} {...pickProps(row.messages, picked, onPick)}>
					<div className="mw-msg__line">
						<ImageGridBubble messages={row.messages} mine={mine} withText={row.messages.some(m => m.id === lastMineId)} t={t} locale={locale} onOpenMedia={onOpenMedia} />
						<PickButton onPick={() => onPick(row.messages.filter(canResend))} t={t} />
					</div>
				</div>
			);
		}
		return (
			<Message
				key={row.key}
				m={row.message}
				continued={row.continued}
				isLastMine={row.message.id === lastMineId}
				templates={templates}
				translation={translations[row.message.id]}
				picked={picked}
				onPick={onPick}
				onTranslate={onTranslate}
				onPhoneClick={onPhoneClick}
				onOpenMedia={onOpenMedia}
				locale={locale}
				t={t}
			/>
		);
	});
}

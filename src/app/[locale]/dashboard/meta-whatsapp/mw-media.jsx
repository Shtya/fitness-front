import { useEffect, useRef, useState } from 'react';
import { Check, CheckCheck, CircleAlert, Clock, FileText, LoaderCircle, Mic, Pause, Play, X } from 'lucide-react';
import { metaWhatsAppApi } from './meta-whatsapp-api';
import { formatAudioClock, formatTime, messageCaption } from './mw-helpers';

const TICKS = { pending: Clock, sent: Check, delivered: CheckCheck, read: CheckCheck, failed: CircleAlert };

/** Where our message got to: clock, one tick, two grey ticks, two blue ticks. `withText` also says it in words. */
export function StatusTicks({ status, withText, t }) {
	const key = status === 'queued' ? 'pending' : status;
	const Icon = TICKS[key];
	if (!Icon) return null;
	const label = t.ticks[key];
	return (
		<span className={`mw-ticks is-${key}`} title={label}>
			{withText ? <span>{label}</span> : <span className="sr-only">{label}</span>}
			<Icon aria-hidden />
		</span>
	);
}

export function VoiceNotePlayer({ src, mine }) {
	const audioRef = useRef(null);
	const [playing, setPlaying] = useState(false);
	const [progress, setProgress] = useState(0);
	const [duration, setDuration] = useState(0);

	useEffect(() => {
		const el = audioRef.current;
		if (!el) return undefined;
		const onTime = () => setProgress(el.currentTime || 0);
		const onMeta = () => setDuration(el.duration || 0);
		const onEnded = () => {
			setPlaying(false);
			setProgress(0);
		};
		el.addEventListener('timeupdate', onTime);
		el.addEventListener('loadedmetadata', onMeta);
		el.addEventListener('ended', onEnded);
		return () => {
			el.removeEventListener('timeupdate', onTime);
			el.removeEventListener('loadedmetadata', onMeta);
			el.removeEventListener('ended', onEnded);
		};
	}, [src]);

	async function toggle() {
		const el = audioRef.current;
		if (!el) return;
		if (playing) {
			el.pause();
			setPlaying(false);
			return;
		}
		try {
			await el.play();
			setPlaying(true);
		} catch {
			setPlaying(false);
		}
	}

	const pct = duration > 0 ? Math.min(100, (progress / duration) * 100) : 0;
	const bars = [4, 10, 6, 14, 8, 12, 5, 16, 9, 11, 7, 13, 6, 15, 8, 10, 5, 12, 7, 14];

	return (
		<div className="flex min-w-[220px] max-w-[280px] items-center gap-2.5 py-0.5">
			<audio ref={audioRef} src={src} preload="metadata" className="hidden" />
			<button
				type="button"
				onClick={() => void toggle()}
				className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white shadow-sm"
				style={{ background: mine ? 'var(--mw-accent)' : 'var(--mw-accent)' }}
			>
				{playing ? <Pause className="h-4 w-4 fill-current" /> : <Play className="ms-0.5 h-4 w-4 fill-current" />}
			</button>
			<div className="min-w-0 flex-1">
				<button
					type="button"
					className="flex w-full items-end gap-[2px]"
					onClick={e => {
						const el = audioRef.current;
						const rect = e.currentTarget.getBoundingClientRect();
						const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
						if (el && duration) {
							el.currentTime = ratio * duration;
							setProgress(el.currentTime);
						}
					}}
				>
					{bars.map((h, idx) => (
						<span
							key={idx}
							className="w-[3px] rounded-full"
							style={{
								height: h,
								background:
									(idx / bars.length) * 100 <= pct
										? mine
											? 'var(--mw-accent)'
											: 'var(--mw-accent)'
										: 'var(--mw-line-strong)',
							}}
						/>
					))}
				</button>
				<div className="mt-1 flex items-center justify-between text-[11px]" style={{ color: 'var(--mw-ink-3)' }}>
					<span>{formatAudioClock(playing || progress ? progress : duration)}</span>
					<Mic className="h-3 w-3 opacity-50" />
				</div>
			</div>
		</div>
	);
}

export function MediaBubble({ message, mine, onOpenMedia, labels }) {
	const [url, setUrl] = useState(null);
	const [failed, setFailed] = useState(false);
	const type = String(message.messageType || '').toLowerCase();

	useEffect(() => {
		let revoked = false;
		let objectUrl = null;
		if (!message.hasMedia || !message.mediaUrl) return undefined;
		metaWhatsAppApi
			.mediaBlobUrl(message.mediaUrl)
			.then(u => {
				if (revoked) {
					URL.revokeObjectURL(u);
					return;
				}
				objectUrl = u;
				setUrl(u);
			})
			.catch(() => setFailed(true));
		return () => {
			revoked = true;
			if (objectUrl) URL.revokeObjectURL(objectUrl);
		};
	}, [message.id, message.mediaUrl, message.hasMedia]);

	if (failed) {
		return (
			<div className="text-[12px] opacity-70">
				{labels?.mediaUnavailable || 'Media unavailable'}
			</div>
		);
	}
	if (!url) {
		return (
			<div className="flex h-24 w-40 items-center justify-center rounded-lg bg-black/5">
				<LoaderCircle className="h-5 w-5 animate-spin opacity-60" />
			</div>
		);
	}

	if (type === 'sticker') {
		return (
			<button type="button" onClick={() => onOpenMedia?.(url, 'sticker')} className="block">
				{/* eslint-disable-next-line @next/next/no-img-element */}
				<img src={url} alt="sticker" className="h-36 w-36 object-contain drop-shadow-sm" />
			</button>
		);
	}

	if (type === 'image') {
		return (
			<button
				type="button"
				onClick={() => onOpenMedia?.(url, 'image')}
				className="block overflow-hidden rounded-lg"
			>
				{/* eslint-disable-next-line @next/next/no-img-element */}
				<img
					src={url}
					alt={messageCaption(message) || 'image'}
					className="max-h-72 max-w-full object-cover transition hover:brightness-95"
				/>
			</button>
		);
	}

	if (type === 'audio' || type === 'voice') {
		return <VoiceNotePlayer src={url} mine={mine} />;
	}

	if (type === 'video') {
		return (
			<video
				controls
				playsInline
				preload="metadata"
				src={url}
				className="max-h-72 w-full max-w-[300px] rounded-lg bg-black"
			/>
		);
	}

	return (
		<a href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 underline">
			<FileText className="h-4 w-4" />
			{message.mediaFileName || 'Document'}
		</a>
	);
}

export function ImageGridBubble({ withText, t, messages, mine, onOpenMedia, locale }) {
	const [urls, setUrls] = useState({});
	const count = messages.length;
	const show = messages.slice(0, 4);
	const extra = Math.max(0, count - 4);

	useEffect(() => {
		let cancelled = false;
		const created = [];
		Promise.all(
			show.map(async m => {
				if (!m.mediaUrl) return [m.id, null];
				try {
					const u = await metaWhatsAppApi.mediaBlobUrl(m.mediaUrl);
					created.push(u);
					return [m.id, u];
				} catch {
					return [m.id, null];
				}
			}),
		).then(entries => {
			if (cancelled) {
				created.forEach(u => URL.revokeObjectURL(u));
				return;
			}
			setUrls(Object.fromEntries(entries));
		});
		return () => {
			cancelled = true;
			created.forEach(u => URL.revokeObjectURL(u));
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [messages.map(m => m.id).join('|')]);

	const last = messages[messages.length - 1];
	const captions = messages.map(messageCaption).filter(Boolean);

	return (
		<div
			className={`relative max-w-[320px] overflow-hidden rounded-2xl p-1 shadow-[0_1px_0_var(--mw-hairline)]`}
			style={{ background: mine ? 'var(--mw-out)' : 'var(--mw-in)' }}
		>
			<div className="grid grid-cols-2 gap-1 overflow-hidden rounded-[13px]">
				{show.map((m, idx) => {
					const url = urls[m.id];
					const tall =
						count === 3 && idx === 0 ? 'row-span-2 min-h-[200px]' : 'min-h-[110px]';
					const isLast = idx === show.length - 1 && extra > 0;
					return (
						<button
							key={m.id}
							type="button"
							onClick={() => url && onOpenMedia?.(url, 'image')}
							className={`relative overflow-hidden bg-black/10 ${tall} ${
								count === 3 && idx === 0 ? 'col-span-1' : ''
							}`}
						>
							{url ? (
								// eslint-disable-next-line @next/next/no-img-element
								<img src={url} alt="" className="h-full w-full object-cover" />
							) : (
								<div className="grid h-full place-items-center">
									<LoaderCircle className="h-5 w-5 animate-spin opacity-50" />
								</div>
							)}
							{isLast ? (
								<div className="absolute inset-0 grid place-items-center bg-black/45 text-2xl font-semibold text-white">
									+{extra}
								</div>
							) : null}
						</button>
					);
				})}
			</div>
			{captions.length ? (
				<div className="whitespace-pre-wrap break-words px-2.5 pt-1.5 text-[14.5px] leading-relaxed" dir="auto">
					{captions.join('\n')}
				</div>
			) : null}
			<div className="flex items-center justify-end gap-1 px-2 py-1 text-[12px] font-medium" style={{ color: 'var(--mw-ink-3)' }}>
				<span>{formatTime(last?.createdAt || last?.providerTimestamp, locale)}</span>
				{mine ? <StatusTicks status={last?.status} withText={withText} t={t} /> : null}
			</div>
		</div>
	);
}

export function MediaLightbox({ url, kind, onClose }) {
	useEffect(() => {
		if (!url) return undefined;
		const onKey = e => {
			if (e.key === 'Escape') onClose?.();
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [url, onClose]);

	if (!url) return null;
	return (
		<div
			className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 p-4"
			onClick={onClose}
		>
			<button
				type="button"
				onClick={onClose}
				className="absolute end-4 top-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20"
			>
				<X className="h-6 w-6" />
			</button>
			{/* eslint-disable-next-line @next/next/no-img-element */}
			<img
				src={url}
				alt=""
				className={`max-h-[92vh] max-w-[96vw] object-contain ${kind === 'sticker' ? 'drop-shadow-2xl' : ''}`}
				onClick={e => e.stopPropagation()}
			/>
		</div>
	);
}

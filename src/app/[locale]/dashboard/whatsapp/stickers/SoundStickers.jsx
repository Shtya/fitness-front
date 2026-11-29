'use client';

/*
 * Sound stickers: the voice notes and audio clips saved to the library, one tap to send.
 * A clip from a group like "Stickers Sounds" gets here with the message menu → "Save to
 * library". Each tile plays a preview; the send arrow sends it into the open chat.
 */

import { useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Play, Send, Volume2 } from 'lucide-react';
import { baseImg } from '@/utils/axios';
import { loadSounds, soundSnapshot, subscribeStickers } from './sticker-cache';

function contentUrl(itemId) {
	const origin = String(baseImg || '').replace(/\/$/, '');
	return `${origin}/api/v1/whatsapp/library/items/${itemId}/content`;
}

function clock(seconds) {
	const s = Math.max(0, Math.round(Number(seconds) || 0));
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function SoundStickers({ ar, onSend, active }) {
	const [snap, setSnap] = useState(soundSnapshot);
	const [playingId, setPlayingId] = useState('');
	const [sendingId, setSendingId] = useState('');
	const audioRef = useRef(null);

	useEffect(() => subscribeStickers(id => id === '__sounds' && setSnap(soundSnapshot())), []);
	useEffect(() => {
		if (active) loadSounds().catch(() => {});
	}, [active]);
	useEffect(() => () => audioRef.current?.pause(), []);

	const toggle = item => {
		const audio = audioRef.current;
		if (!audio) return;
		if (playingId === item.id) {
			audio.pause();
			setPlayingId('');
			return;
		}
		audio.src = contentUrl(item.id);
		void audio.play().catch(() => setPlayingId(''));
		setPlayingId(item.id);
	};

	const send = async item => {
		if (sendingId) return;
		setSendingId(item.id);
		try {
			await onSend?.(item);
		} finally {
			setSendingId('');
		}
	};

	const items = snap.items || [];
	if (!snap.items && snap.loading) {
		return (
			<div className="wa-snd__grid" aria-busy="true">
				{Array.from({ length: 6 }, (_, i) => (
					<span key={i} className="wa-snd__tile is-skeleton" />
				))}
			</div>
		);
	}
	if (!items.length) {
		return (
			<div className="wa-ui-picker__placeholder">
				<Volume2 size={28} strokeWidth={1.6} aria-hidden="true" />
				<p className="wa-ui-picker__placeholder-title">{ar ? 'مفيش أصوات لسه' : 'No sounds yet'}</p>
				<p>
					{ar
						? 'على أي رسالة صوتية: القايمة ← «حفظ في المكتبة»، وهتظهر هنا تبعتها بضغطة.'
						: 'On any voice note or audio: open its menu → “Save to library”, and it shows up here, one tap to send.'}
				</p>
			</div>
		);
	}
	return (
		<>
			<div className="wa-snd__grid">
				{items.map(item => {
					const playing = playingId === item.id;
					return (
						<div key={item.id} className={`wa-snd__tile${playing ? ' is-playing' : ''}`}>
							<button
								type="button"
								className="wa-snd__play"
								onClick={() => toggle(item)}
								aria-label={playing ? (ar ? 'إيقاف' : 'Pause') : ar ? 'تشغيل' : 'Play'}
							>
								{playing ? <Pause size={15} /> : <Play size={15} />}
							</button>
							<span className="wa-snd__text">
								<b dir="auto">{item.title || (ar ? 'صوت' : 'Sound')}</b>
								{item.durationSeconds ? <small>{clock(item.durationSeconds)}</small> : null}
							</span>
							<button
								type="button"
								className="wa-snd__send"
								onClick={() => void send(item)}
								disabled={Boolean(sendingId)}
								aria-label={ar ? 'إرسال' : 'Send'}
								title={ar ? 'إرسال' : 'Send'}
							>
								{sendingId === item.id ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
							</button>
						</div>
					);
				})}
			</div>
			<audio ref={audioRef} preload="none" onEnded={() => setPlayingId('')} onPause={() => setPlayingId('')} hidden />
		</>
	);
}

'use client';

/**
 * Stickers with sound (WhatsApp, Dec 2026): the sticker comes with a short audio clip, muted
 * until tapped. The backend gives the clip as a second, "audio" attachment of the sticker message.
 * This is the speaker button drawn on the sticker; tap to play, tap again to stop.
 */

import { useEffect, useRef, useState } from 'react';
import { Loader2, Volume2, VolumeX } from 'lucide-react';
import { voicePlaybackFormat } from '../whatsapp-media-stream';
import { prepareVoicePlaybackFromBlob, requestAttachmentBlob } from './wa-attachment-blobs';

const AUDIO_TYPES = new Set(['audio', 'ptt', 'voice']);
const typeOf = a => String(a?.type || '').toLowerCase();

/** The sound attachment of a sticker message, or null. */
export function stickerSoundOf(attachments) {
	const list = Array.isArray(attachments) ? attachments : [];
	if (!list.some(a => typeOf(a) === 'sticker')) return null;
	return list.find(a => AUDIO_TYPES.has(typeOf(a))) || null;
}

/** The attachments without a sticker's sound (it is drawn on the sticker, not as a voice note). */
export function withoutStickerSound(attachments) {
	const sound = stickerSoundOf(attachments);
	return sound ? attachments.filter(a => a !== sound) : attachments;
}

/** One sticker sound plays at a time. */
let playing = null;

export function StickerSoundButton({ attachment, locale = 'ar' }) {
	const ar = String(locale).startsWith('ar');
	const [state, setState] = useState('idle'); // idle | loading | playing | failed
	const audioRef = useRef(null);
	const urlRef = useRef('');

	const stop = () => {
		const audio = audioRef.current;
		if (audio) {
			audio.pause();
			audio.currentTime = 0;
		}
		if (playing === audio) playing = null;
		setState('idle');
	};

	useEffect(
		() => () => {
			audioRef.current?.pause();
			if (urlRef.current) URL.revokeObjectURL(urlRef.current);
		},
		[],
	);

	const toggle = async event => {
		event.preventDefault();
		event.stopPropagation();
		if (state === 'playing') return stop();
		if (state === 'loading') return undefined;
		try {
			if (!audioRef.current) {
				setState('loading');
				const format = voicePlaybackFormat();
				const blob = await requestAttachmentBlob(attachment.id, { priority: true, kind: 'audio', format, timeout: 60_000 });
				const { objectUrl } = await prepareVoicePlaybackFromBlob(blob, format === 'm4a' ? 'audio/mp4' : attachment.mimeType || 'audio/ogg', { analyze: false });
				urlRef.current = objectUrl;
				const audio = new Audio(objectUrl);
				audio.onended = () => {
					if (playing === audio) playing = null;
					setState('idle');
				};
				audioRef.current = audio;
			}
			if (playing && playing !== audioRef.current) playing.pause();
			playing = audioRef.current;
			audioRef.current.currentTime = 0;
			await audioRef.current.play();
			setState('playing');
		} catch {
			setState('failed');
		}
		return undefined;
	};

	const label =
		state === 'playing'
			? ar
				? 'إيقاف صوت الملصق'
				: 'Stop the sticker sound'
			: state === 'failed'
				? ar
					? 'تعذّر تشغيل الصوت، اضغط تاني'
					: 'Could not play the sound, tap to retry'
				: ar
					? 'تشغيل صوت الملصق'
					: 'Play the sticker sound';
	return (
		<button type="button" className={`wa-sticker-sound is-${state} absolute top-1.5 end-1.5 z-[6] grid h-8 w-8 place-items-center rounded-full text-white shadow-md backdrop-blur-sm transition active:scale-95 ${state === 'playing' ? 'bg-[#00a884]' : state === 'failed' ? 'bg-rose-600/85' : 'bg-black/55 hover:bg-black/70'}`} onClick={toggle} onPointerDown={e => e.stopPropagation()} aria-label={label} title={label} aria-pressed={state === 'playing'}>
			{state === 'loading' ? <Loader2 size={15} className="animate-spin" /> : state === 'playing' ? <Volume2 size={15} /> : <VolumeX size={15} />}
		</button>
	);
}

/**
 * Chime for incoming Meta WhatsApp messages.
 * The inbox page and the sidebar badge both watch for new messages, possibly in several tabs,
 * so the time of the last chime is shared and a message is announced once.
 */
const MUTED_KEY = 'so7ba.meta-whatsapp.sound-muted';
const PLAYED_KEY = 'so7ba.meta-whatsapp.sound-at';

let ctx = null;

function audioContext() {
	if (typeof window === 'undefined') return null;
	const Ctx = window.AudioContext || window.webkitAudioContext;
	if (!Ctx) return null;
	if (!ctx || ctx.state === 'closed') ctx = new Ctx();
	return ctx;
}

export function isMetaWhatsAppSoundMuted() {
	try {
		return window.localStorage.getItem(MUTED_KEY) === '1';
	} catch {
		return false;
	}
}

export function setMetaWhatsAppSoundMuted(muted) {
	try {
		window.localStorage.setItem(MUTED_KEY, muted ? '1' : '0');
	} catch {
		/* storage disabled: the choice lasts until reload */
	}
}

/** Browsers block audio until the user interacts with the page; unlock it on the first gesture. */
export function unlockMetaWhatsAppSound() {
	if (typeof window === 'undefined') return () => {};
	const events = ['pointerdown', 'keydown'];
	const stop = () => events.forEach(name => window.removeEventListener(name, unlock, true));
	function unlock() {
		stop();
		void audioContext()?.resume?.().catch(() => {});
	}
	events.forEach(name => window.addEventListener(name, unlock, true));
	return stop;
}

function note(audio, freq, at, length, level) {
	// A fundamental plus a quiet, faster-fading overtone reads as a soft bell.
	[[1, level], [2.76, level * 0.22]].forEach(([ratio, peak], i) => {
		const osc = audio.createOscillator();
		const gain = audio.createGain();
		const end = at + (i ? length * 0.4 : length);
		osc.type = 'sine';
		osc.frequency.value = freq * ratio;
		gain.gain.setValueAtTime(0.0001, at);
		gain.gain.exponentialRampToValueAtTime(peak, at + 0.008);
		gain.gain.exponentialRampToValueAtTime(0.0001, end);
		osc.connect(gain).connect(audio.destination);
		osc.start(at);
		osc.stop(end + 0.02);
	});
}

/** Plays the chime regardless of mute (used by the "Play sound" button). */
export async function playMetaWhatsAppChime() {
	const audio = audioContext();
	if (!audio) return false;
	if (audio.state !== 'running') {
		// resume() stays pending while audio is blocked; do not let the chime fire much later.
		await Promise.race([audio.resume().catch(() => {}), new Promise(r => setTimeout(r, 400))]);
		if (audio.state !== 'running') return false;
	}
	const at = audio.currentTime + 0.02;
	note(audio, 783.99, at, 0.5, 0.26);
	note(audio, 1174.66, at + 0.12, 0.85, 0.24);
	return true;
}

/** Call when someone raises the unread count by hand, so the badges do not chime for it. */
export function skipMetaWhatsAppChime() {
	try {
		window.localStorage.setItem(PLAYED_KEY, String(Date.now()));
	} catch {
		/* storage disabled */
	}
}

/**
 * @param {number} since when the caller last looked; a chime played after that already covered
 * whatever the caller has just found.
 */
export async function announceMetaWhatsAppMessage(since) {
	if (isMetaWhatsAppSoundMuted()) return false;
	try {
		if (Number(window.localStorage.getItem(PLAYED_KEY) || 0) >= since) return false;
	} catch {
		/* storage disabled */
	}
	const played = await playMetaWhatsAppChime();
	if (played) {
		try {
			window.localStorage.setItem(PLAYED_KEY, String(Date.now()));
		} catch {
			/* storage disabled */
		}
	}
	return played;
}

/**
 * Small sounds for the Habits chat, made with Web Audio (no files to load):
 *  - playCheck(): a soft two-note "ding" going up, when a habit is checked off;
 *  - playReminder(): a gentle three-note bell, when a reminder arrives while the chat app is
 *    open and focused (the system notification is muted then, so the page plays this one).
 * Browsers only allow sound after the user has interacted with the page; before that these
 * calls do nothing.
 */

let ctx = null;

function audio() {
	if (typeof window === 'undefined') return null;
	const AC = window.AudioContext || window.webkitAudioContext;
	if (!AC) return null;
	if (!ctx) {
		try {
			ctx = new AC();
		} catch {
			return null;
		}
	}
	if (ctx.state === 'suspended') ctx.resume().catch(() => {});
	return ctx;
}

/** One soft bell-like note: a sine plus a quiet octave, quick attack, smooth fade. */
function note(ac, freq, start, { length = 0.42, volume = 0.16 } = {}) {
	const out = ac.createGain();
	out.gain.setValueAtTime(0.0001, start);
	out.gain.exponentialRampToValueAtTime(volume, start + 0.012);
	out.gain.exponentialRampToValueAtTime(0.0001, start + length);
	out.connect(ac.destination);
	[
		[freq, 1],
		[freq * 2, 0.18],
	].forEach(([f, level]) => {
		const osc = ac.createOscillator();
		const g = ac.createGain();
		osc.type = 'sine';
		osc.frequency.setValueAtTime(f, start);
		g.gain.value = level;
		osc.connect(g).connect(out);
		osc.start(start);
		osc.stop(start + length + 0.05);
	});
}

export function playCheck() {
	const ac = audio();
	if (!ac) return;
	const t = ac.currentTime + 0.01;
	note(ac, 784, t, { length: 0.22, volume: 0.13 }); // G5
	note(ac, 1175, t + 0.085, { length: 0.5, volume: 0.15 }); // D6
}

export function playReminder() {
	const ac = audio();
	if (!ac) return;
	const t = ac.currentTime + 0.01;
	note(ac, 880, t, { length: 0.5, volume: 0.14 }); // A5
	note(ac, 1109, t + 0.16, { length: 0.5, volume: 0.13 }); // C#6
	note(ac, 1319, t + 0.32, { length: 0.8, volume: 0.14 }); // E6
}

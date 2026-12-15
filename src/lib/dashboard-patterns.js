/**
 * Patterned dashboard backgrounds. Each one is a single screen-sized SVG (so the shell's
 * `background-size: cover` fits it) laid over a light wash in the brand colors. The marks
 * fade toward the middle, so glass cards and page titles stay readable.
 * Saved as kind "gradient" with the pattern's id, which the API already accepts.
 */

const W = 1600;
const H = 1000;
const INK = '#0f172a';

/** Same drawing on every load. */
function rng(seed) {
	let s = seed >>> 0;
	return () => {
		s = (s + 0x6d2b79f5) >>> 0;
		let t = s;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}
const n = v => Math.round(v * 10) / 10;

/** Edges show the marks, the middle fades them out. */
const FADE = `<radialGradient id='f' cx='50%' cy='45%' r='75%'><stop offset='0.22' stop-color='#000'/><stop offset='0.75' stop-color='#fff'/></radialGradient><mask id='m'><rect width='${W}' height='${H}' fill='url(#f)'/></mask>`;

function svg(defs, body, { fade = true } = {}) {
	const markup = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${W} ${H}' preserveAspectRatio='xMidYMid slice'><defs>${fade ? FADE : ''}${defs}</defs><g${fade ? " mask='url(#m)'" : ''}>${body}</g></svg>`;
	return `url("data:image/svg+xml,${markup.replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E').replace(/\s+/g, ' ')}")`;
}
const tile = (id, w, h, inner, extra = '') => `<pattern id='${id}' width='${w}' height='${h}' patternUnits='userSpaceOnUse'${extra}>${inner}</pattern>`;
const fill = id => `<rect width='${W}' height='${H}' fill='url(%23${id})'/>`.replace('%23', '#');

// ── Line icons (24-unit boxes) for the doodle patterns ──────────────────────
const ICONS = {
	dumbbell: "<path d='M6 12h12M4 8v8M7 6v12M20 8v8M17 6v12'/>",
	kettlebell: "<circle cx='12' cy='14' r='6'/><path d='M8.5 9.5C8 5 16 5 15.5 9.5'/>",
	plate: "<circle cx='12' cy='12' r='8'/><circle cx='12' cy='12' r='4.5'/><circle cx='12' cy='12' r='1.2'/>",
	stopwatch: "<circle cx='12' cy='13' r='7'/><path d='M10 3h4M12 3v3M12 13l3-3'/>",
	heart: "<path d='M12 20C2 13 5 5 12 9.5 19 5 22 13 12 20z'/>",
	bolt: "<path d='M13 2 5 13h6l-1 9 8-12h-6z'/>",
	apple: "<path d='M12 7C3 3 4 21 12 19c8 2 9-16 0-12zM12 7c0-2 1-4 3-5'/>",
	leaf: "<path d='M5 19C5 8 10 5 19 5c0 9-4 14-14 14zM5 19l8-8'/>",
	carrot: "<path d='M4 20 14 9l2 2zM15 9l3-5M15 9l5-2'/>",
	bottle: "<rect x='8' y='7' width='8' height='14' rx='2'/><path d='M10 3h4v4h-4zM8 12h8'/>",
	sneaker: "<path d='M3 16h18v3H3zM3 16l2-8 4 2 3-1 9 7'/>",
};
function doodles(seed, names, gap = 96) {
	const r = rng(seed);
	let out = '';
	for (let row = 0, y = gap / 2; y < H + gap; row++, y += gap * 0.85) {
		for (let x = row % 2 ? gap : gap / 2; x < W + gap; x += gap) {
			const icon = ICONS[names[Math.floor(r() * names.length)]];
			const k = 1.1 + r() * 0.5;
			out += `<g transform='translate(${n(x + (r() - 0.5) * 24)} ${n(y + (r() - 0.5) * 24)}) rotate(${Math.round((r() - 0.5) * 50)}) scale(${n(k)}) translate(-12 -12)'>${icon}</g>`;
		}
	}
	return `<g fill='none' stroke='${INK}' stroke-opacity='0.13' stroke-width='1.4' stroke-linecap='round' stroke-linejoin='round'>${out}</g>`;
}

function contours(seed) {
	const r = rng(seed);
	const centers = [[r() * W, r() * H], [r() * W, r() * H]];
	let out = '';
	centers.forEach(([cx, cy]) => {
		const f = [1 + Math.floor(r() * 2), 2 + Math.floor(r() * 3), 3 + Math.floor(r() * 2)].map(k => [k, r() * 6]);
		for (let k = 1; k < 24; k++) {
			const R = k * 34;
			let d = '';
			for (let t = 0; t <= Math.PI * 2 + 0.05; t += 0.07) {
				const wob = f.reduce((sum, [q, p], i) => sum + Math.sin(t * q + p + k * 0.15) * (8 + i * 4) * (1 + k * 0.05), 0);
				d += `${d ? 'L' : 'M'}${n(cx + Math.cos(t) * (R + wob))} ${n(cy + Math.sin(t) * (R + wob) * 0.8)}`;
			}
			out += `<path d='${d}Z' stroke-opacity='${k % 5 ? 0.09 : 0.18}'/>`;
		}
	});
	return `<g fill='none' stroke='${INK}' stroke-width='1.2'>${out}</g>`;
}

function waves() {
	let out = '';
	for (let k = 0; k < 7; k++) {
		const y0 = 560 + k * 70, amp = 30 + k * 6, len = 520 + k * 60, ph = k * 0.9;
		let d = `M0 ${H}`;
		for (let x = 0; x <= W; x += 20) d += `L${x} ${n(y0 + Math.sin((x / len) * Math.PI * 2 + ph) * amp)}`;
		out += `<path d='${d}L${W} ${H}Z' fill='#fff' fill-opacity='${k % 2 ? 0.22 : 0.32}' stroke='${INK}' stroke-opacity='0.07'/>`;
	}
	return out;
}

function confetti(seed) {
	const r = rng(seed);
	let out = '';
	for (let i = 0; i < 140; i++) {
		const x = n(r() * W), y = n(r() * H), s = 6 + r() * 10, kind = Math.floor(r() * 4), rot = Math.round(r() * 180);
		const g = `transform='translate(${x} ${y}) rotate(${rot})'`;
		if (kind === 0) out += `<circle ${g} r='${n(s / 2)}' fill='none'/>`;
		else if (kind === 1) out += `<path ${g} d='M${-s / 2} 0H${s / 2}M0 ${-s / 2}V${s / 2}'/>`;
		else if (kind === 2) out += `<path ${g} d='M${-s} 0q${s / 2} ${-s / 2} ${s} 0t${s} 0' fill='none'/>`;
		else out += `<rect ${g} x='${-s / 4}' y='${-s / 4}' width='${n(s / 2)}' height='${n(s / 2)}' fill='${INK}' fill-opacity='0.08' stroke='none'/>`;
	}
	return `<g stroke='${INK}' stroke-opacity='0.16' stroke-width='1.6' stroke-linecap='round'>${out}</g>`;
}

function rings() {
	let out = '';
	for (let k = 1; k < 30; k++) out += `<circle cx='${W}' cy='0' r='${k * 46}' stroke-opacity='${k % 4 ? 0.07 : 0.15}'/>`;
	for (let k = 1; k < 16; k++) out += `<circle cx='0' cy='${H}' r='${k * 40}' stroke-opacity='0.06'/>`;
	return `<g fill='none' stroke='${INK}' stroke-width='1.2'>${out}</g>`;
}

const HEX = (() => {
	const R = 28, w = R * Math.sqrt(3), pts = (cx, cy) => Array.from({ length: 6 }, (_, i) => `${n(cx + Math.cos(Math.PI / 6 + (i * Math.PI) / 3) * R)},${n(cy + Math.sin(Math.PI / 6 + (i * Math.PI) / 3) * R)}`).join(' ');
	return { w: n(w), h: R * 3, inner: `<polygon points='${pts(w / 2, R)}'/><polygon points='${pts(0, R * 2.5)}'/><polygon points='${pts(w, R * 2.5)}'/>` };
})();

const CUBE = (() => {
	const s = 30, h = n(s * Math.sqrt(3));
	return { w: h * 2, h: s * 3, inner: `<path d='M${h} 0L${h * 2} ${s / 2}L${h} ${s}L0 ${s / 2}Z' fill='#fff' fill-opacity='0.5'/><path d='M0 ${s / 2}L${h} ${s}V${s * 2}L0 ${s * 1.5}Z' fill='${INK}' fill-opacity='0.04'/><path d='M${h * 2} ${s / 2}L${h} ${s}V${s * 2}L${h * 2} ${s * 1.5}Z' fill='${INK}' fill-opacity='0.08'/><path d='M0 ${s * 1.5}L${h} ${s * 2}V${s * 3}M${h * 2} ${s * 1.5}L${h} ${s * 2}' fill='none' stroke='${INK}' stroke-opacity='0.06'/>` };
})();

const PATTERN_SVGS = {
	dots: svg(tile('p', 26, 26, `<circle cx='3' cy='3' r='1.6' fill='${INK}' fill-opacity='0.2'/>`), fill('p')),
	grid: svg(tile('s', 32, 32, `<path d='M32 0H0V32' fill='none' stroke='${INK}' stroke-opacity='0.06'/>`) + tile('b', 160, 160, `<rect width='160' height='160' fill='url(%23s)'/><path d='M160 0H0V160' fill='none' stroke='${INK}' stroke-opacity='0.12'/>`.replace('%23', '#')), fill('b')),
	diagonal: svg(tile('d', 18, 18, `<path d='M0 18L18 0' stroke='${INK}' stroke-opacity='0.09' stroke-width='1.2'/>`), fill('d')),
	plus: svg(tile('x', 40, 40, `<path d='M20 15v10M15 20h10' stroke='${INK}' stroke-opacity='0.16' stroke-width='1.6' stroke-linecap='round'/>`), fill('x')),
	hexagons: svg(tile('h', HEX.w, HEX.h, `<g fill='none' stroke='${INK}' stroke-opacity='0.1' stroke-width='1.2'>${HEX.inner}</g>`), fill('h')),
	cubes: svg(tile('c', CUBE.w, CUBE.h, CUBE.inner), fill('c')),
	contours: svg('', contours(7)),
	waves: svg('', waves(), { fade: false }),
	rings: svg('', rings(), { fade: false }),
	gym: svg('', doodles(11, ['dumbbell', 'kettlebell', 'plate', 'stopwatch', 'heart', 'bolt', 'sneaker'])),
	food: svg('', doodles(23, ['apple', 'leaf', 'carrot', 'bottle', 'heart'])),
	confetti: svg('', confetti(5)),
};

/** Light washes in the brand colors that sit under the marks. */
const WASH = {
	brand: 'radial-gradient(at 8% 0%, color-mix(in srgb, var(--color-primary-200, #bfdbfe) 70%, transparent) 0, transparent 50%), radial-gradient(at 95% 100%, color-mix(in srgb, var(--color-secondary-200, var(--color-primary-100, #dbeafe)) 70%, transparent) 0, transparent 55%), linear-gradient(180deg, #f8fafc, #eef2f7)',
	sky: 'linear-gradient(135deg, #e0f2fe 0%, #eef2ff 50%, #f5f3ff 100%)',
	mint: 'linear-gradient(135deg, #ecfdf5 0%, #e0f2fe 60%, #f0f9ff 100%)',
	peach: 'linear-gradient(135deg, #fff7ed 0%, #ffe4e6 55%, #fdf2f8 100%)',
	slate: 'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 55%, #f8fafc 100%)',
	brandDeep: 'radial-gradient(at 0% 0%, color-mix(in srgb, var(--color-primary-300, #93c5fd) 75%, transparent) 0, transparent 55%), radial-gradient(at 100% 10%, color-mix(in srgb, var(--color-primary-200, #bfdbfe) 80%, transparent) 0, transparent 50%), linear-gradient(180deg, color-mix(in srgb, var(--color-primary-100, #dbeafe) 60%, #f8fafc), #f1f5f9)',
};

/** [id, pattern, wash, English, Arabic]. Ids never change: they are stored. */
const LIST = [
	['pattern-gym', 'gym', 'brand', 'Gym icons', 'أيقونات رياضية'],
	['pattern-food', 'food', 'mint', 'Healthy food', 'أكل صحي'],
	['pattern-dots', 'dots', 'brand', 'Dots', 'نقاط'],
	['pattern-grid', 'grid', 'sky', 'Grid', 'شبكة'],
	['pattern-contours', 'contours', 'brandDeep', 'Contours', 'خطوط كنتور'],
	['pattern-waves', 'waves', 'brandDeep', 'Waves', 'أمواج'],
	['pattern-hexagons', 'hexagons', 'slate', 'Hexagons', 'خلايا'],
	['pattern-cubes', 'cubes', 'sky', 'Cubes', 'مكعبات'],
	['pattern-rings', 'rings', 'peach', 'Rings', 'حلقات'],
	['pattern-diagonal', 'diagonal', 'brand', 'Diagonal lines', 'خطوط مائلة'],
	['pattern-plus', 'plus', 'mint', 'Plus signs', 'علامات زائد'],
	['pattern-confetti', 'confetti', 'peach', 'Confetti', 'قصاصات'],
];

export const DASHBOARD_BG_PATTERNS = LIST.map(([id, pattern, wash, en, ar]) => ({ id, en, ar, css: `${PATTERN_SVGS[pattern]}, ${WASH[wash]}` }));

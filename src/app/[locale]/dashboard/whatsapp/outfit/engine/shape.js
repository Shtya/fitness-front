/**
 * Garment type from the photo's silhouette (pure; browser and node tests). Used when the AI photo
 * check did not run, so a piece is not filed as a T-shirt just because that is the default.
 *
 * Works on product-style photos (one piece on a plain or checkerboard background):
 *  1. Background = the border's colours (up to 3 clusters, so a baked-in checkerboard counts too).
 *  2. Foreground mask → bounding box and row widths.
 *  3. Rules:
 *     - shoes: much wider than tall;
 *     - trousers: tall, with background between the legs in the lower part;
 *     - shoes: a pair seen from above / the front (two shapes, open between them from the top);
 *     - tops: a hood → hoodie; sleeves reaching the hem → long sleeves (a sweater); otherwise a
 *       T-shirt. Shirts vs sweaters look the same in outline: only the AI photo check tells them
 *       apart. White on white cannot be seen: no answer (stays a top).
 * Returns { category, subcategory, confidence (0–1), features } or null when it cannot tell.
 */
import { rgbToLab } from './color.js';

function labDist2(a, b) {
	const dL = a.L - b.L;
	const da = a.a - b.a;
	const db = a.b - b.b;
	return dL * dL + da * da + db * db;
}

/** Up to 3 border colour clusters (a checkerboard gives two). */
export function borderClusters(data, width, height) {
	const band = Math.max(1, Math.round(Math.min(width, height) * 0.03));
	const samples = [];
	const step = Math.max(1, Math.round((width + height) / 220));
	const push = (x, y) => {
		const i = (y * width + x) * 4;
		if (data[i + 3] < 128) return;
		samples.push(rgbToLab({ r: data[i], g: data[i + 1], b: data[i + 2] }));
	};
	// The two top corners only: in a product photo sleeves, hems, trouser legs and waistbands often
	// touch the edges (a tight crop), but the top corners stay background.
	const patchW = Math.max(band, Math.round(width * 0.1));
	const patchH = Math.max(band, Math.round(height * 0.08));
	const fine = Math.max(1, Math.round(step / 2));
	for (let y = 0; y < patchH; y += fine) {
		for (let x = 0; x < patchW; x += fine) {
			push(x, y);
			push(width - 1 - x, y);
		}
	}
	const clusters = [];
	for (const lab of samples) {
		const hit = clusters.find(c => labDist2(c.lab, lab) < 10 * 10);
		if (hit) hit.n += 1;
		else clusters.push({ lab, n: 1 });
	}
	clusters.sort((a, b) => b.n - a.n);
	// keep clusters that cover a real part of the border (noise and garment edges drop out)
	return clusters.filter(c => c.n >= samples.length * 0.12).slice(0, 3).map(c => c.lab);
}

/** Foreground mask (Uint8Array, 1 = garment). */
export function foregroundMask(data, width, height) {
	const bg = borderClusters(data, width, height);
	const mask = new Uint8Array(width * height);
	const limit = 15 * 15;
	for (let y = 0; y < height; y += 1) {
		for (let x = 0; x < width; x += 1) {
			const i = (y * width + x) * 4;
			if (data[i + 3] < 128) continue;
			const lab = rgbToLab({ r: data[i], g: data[i + 1], b: data[i + 2] });
			let background = false;
			for (const c of bg) {
				if (labDist2(c, lab) < limit) {
					background = true;
					break;
				}
			}
			if (!background) mask[y * width + x] = 1;
		}
	}
	return mask;
}

/** Silhouette measures from a mask. */
export function silhouette(mask, width, height) {
	const rowCount = new Array(height).fill(0);
	const colCount = new Array(width).fill(0);
	for (let y = 0; y < height; y += 1) {
		for (let x = 0; x < width; x += 1) {
			if (mask[y * width + x]) {
				rowCount[y] += 1;
				colCount[x] += 1;
			}
		}
	}
	// bounding box from rows/columns that hold a real share of garment (drops specks)
	const minRow = Math.max(2, width * 0.03);
	const minCol = Math.max(2, height * 0.03);
	let top = rowCount.findIndex(n => n >= minRow);
	let bottom = height - 1 - [...rowCount].reverse().findIndex(n => n >= minRow);
	let left = colCount.findIndex(n => n >= minCol);
	let right = width - 1 - [...colCount].reverse().findIndex(n => n >= minCol);
	if (top < 0 || left < 0 || bottom <= top || right <= left) return null;
	const bw = right - left + 1;
	const bh = bottom - top + 1;
	/** Horizontal extent of the garment on a row (first to last foreground pixel), as a share of the box width. */
	const spanAt = fraction => {
		const y = Math.min(bottom, Math.max(top, Math.round(top + bh * fraction)));
		let first = -1;
		let last = -1;
		for (let x = left; x <= right; x += 1) {
			if (mask[y * width + x]) {
				if (first < 0) first = x;
				last = x;
			}
		}
		return first < 0 ? 0 : (last - first + 1) / bw;
	};
	/** Share of rows in [from, to] whose centre strip is background (the gap between trouser legs). */
	const centreGap = (from, to) => {
		const cx = Math.round((left + right) / 2);
		const half = Math.max(1, Math.round(bw * 0.04));
		let rows = 0;
		let open = 0;
		for (let y = Math.round(top + bh * from); y <= Math.round(top + bh * to); y += 1) {
			rows += 1;
			let filled = 0;
			for (let x = cx - half; x <= cx + half; x += 1) filled += mask[y * width + x] ? 1 : 0;
			if (filled <= half) open += 1;
		}
		return rows ? open / rows : 0;
	};
	let area = 0;
	for (const n of rowCount) area += n;
	return {
		aspect: bh / bw,
		fill: area / (bw * bh),
		boxShare: (bw * bh) / (width * height),
		spanTop: spanAt(0.04),
		spanHood: spanAt(0.12),
		spanShoulder: Math.max(spanAt(0.22), spanAt(0.3)),
		spanLow: spanAt(0.8),
		legGap: centreGap(0.55, 0.95),
		topGap: centreGap(0.02, 0.2),
	};
}

/** Decide the garment type from silhouette measures. */
export function classifySilhouette(f) {
	if (!f || f.boxShare < 0.08) return null;
	// A scattered mask (white on white, a busy background): the outline cannot be trusted.
	if (f.fill > 1 || f.fill < 0.15) return null;
	// Shoes as a pair (from above or the front): two separate shapes, background between them
	// from the top down. Trousers are joined at the waist; tops are one piece.
	if (f.topGap > 0.6 && f.legGap > 0.25 && f.fill > 0.3) // boots stand tall and touch at the soles; a pair from above is two separate long shapes
		return { category: 'shoes', subcategory: f.aspect > 1.35 && f.legGap < 0.6 ? 'boots' : 'sneakers', confidence: 0.7 };
	// One shoe lying sideways: far wider than tall.
	if (f.aspect < 0.72) return { category: 'shoes', subcategory: 'sneakers', confidence: f.aspect < 0.6 ? 0.75 : 0.55 };
	// Trousers: tall and open between the legs, closed at the waist.
	if (f.aspect > 1.15 && f.legGap > 0.45 && f.topGap < 0.3) {
		return { category: 'bottom', subcategory: 'chinos', confidence: f.legGap > 0.7 ? 0.85 : 0.65 };
	}
	if (f.aspect > 1.9 && f.spanLow < 0.75) return { category: 'bottom', subcategory: 'chinos', confidence: 0.5 };
	// Tops. A hood keeps the garment narrow well below the top (hood ~0.26–0.35 of the width at
	// 12% height, shoulders pushed down); collars and necklines are already wide there (≥ 0.38).
	if (f.spanHood < 0.36 && f.spanShoulder < 0.56) return { category: 'top', subcategory: 'hoodie', confidence: 0.65 };
	// Long sleeves hang down to the hem beside the body; short ones stop near the shoulders.
	const longSleeves = f.spanLow > 0.82;
	if (longSleeves) return { category: 'top', subcategory: 'knit', confidence: 0.55 };
	return { category: 'top', subcategory: 'tshirt', confidence: 0.55 };
}

/** jeans vs chinos by colour: denim is a muted to mid blue. */
export function bottomSubFromColor(hex) {
	const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
	if (!m) return 'chinos';
	const n = parseInt(m[1], 16);
	const r = (n >> 16) & 255;
	const g = (n >> 8) & 255;
	const b = n & 255;
	const blueish = b > r + 12 && b >= g;
	return blueish ? 'jeans' : 'chinos';
}

/** Full pipeline for an RGBA buffer. */
export function classifyGarment(data, width, height, { primaryHex } = {}) {
	const mask = foregroundMask(data, width, height);
	const features = silhouette(mask, width, height);
	const result = classifySilhouette(features);
	if (!result) return null;
	if (result.category === 'bottom') result.subcategory = bottomSubFromColor(primaryHex);
	return { ...result, features };
}

/**
 * Background → transparent, for showing a piece "cut out" (the outfit board). Unlike
 * foregroundMask, the background is flooded in from the edges, so white parts inside the
 * garment (shoe soles, a shirt's collar) stay. Returns an alpha array (0 / 255, edges ~160)
 * and the share of the photo the garment covers, or null when nothing can be told apart.
 */
export function cutoutAlpha(data, width, height) {
	const bg = borderClusters(data, width, height);
	if (!bg.length) return null;
	const n = width * height;
	const alpha = new Uint8Array(n).fill(255);
	const near = i => {
		const lab = rgbToLab({ r: data[i * 4], g: data[i * 4 + 1], b: data[i * 4 + 2] });
		for (const c of bg) if (labDist2(c, lab) < 14 * 14) return true;
		return false;
	};
	const queue = new Int32Array(n);
	let head = 0;
	let tail = 0;
	const seed = i => {
		if (alpha[i] === 0) return;
		if (data[i * 4 + 3] < 128 || near(i)) {
			alpha[i] = 0;
			queue[tail++] = i;
		}
	};
	for (let x = 0; x < width; x += 1) {
		seed(x);
		seed((height - 1) * width + x);
	}
	for (let y = 0; y < height; y += 1) {
		seed(y * width);
		seed(y * width + width - 1);
	}
	while (head < tail) {
		const i = queue[head++];
		const x = i % width;
		const y = (i - x) / width;
		if (x > 0) seed(i - 1);
		if (x < width - 1) seed(i + 1);
		if (y > 0) seed(i - width);
		if (y < height - 1) seed(i + width);
	}
	// soften the edge by one pixel so the outline does not look cut with scissors
	let kept = 0;
	for (let i = 0; i < n; i += 1) {
		if (!alpha[i]) continue;
		kept += 1;
		const x = i % width;
		const edge = (x > 0 && !alpha[i - 1]) || (x < width - 1 && !alpha[i + 1]) || (i >= width && !alpha[i - width]) || (i + width < n && !alpha[i + width]);
		if (edge) alpha[i] = 160;
	}
	const share = kept / n;
	// nothing removed (no plain background) or almost everything removed (white on white)
	if (share > 0.97 || share < 0.06) return null;
	return { alpha, share };
}

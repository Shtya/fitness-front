'use client';

/**
 * A piece's photo with its background removed (PNG object URL), for the outfit board. Made once
 * per photo and kept for the visit. null when the background cannot be told apart (then the
 * normal photo is shown).
 */
import { cutoutAlpha } from '../engine/shape.js';
import { getImage } from './db.js';

const EDGE = 560;
const cache = new Map();

async function make(item) {
	const blob = (await getImage(item.id, 'medium')) || (await getImage(item.id, 'thumb'));
	if (!blob) return null;
	const bitmap = await createImageBitmap(blob);
	const scale = Math.min(1, EDGE / Math.max(bitmap.width, bitmap.height));
	const canvas = document.createElement('canvas');
	canvas.width = Math.max(1, Math.round(bitmap.width * scale));
	canvas.height = Math.max(1, Math.round(bitmap.height * scale));
	const ctx = canvas.getContext('2d', { willReadFrequently: true });
	ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
	bitmap.close?.();
	const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
	const cut = cutoutAlpha(image.data, canvas.width, canvas.height);
	if (!cut) return null;
	for (let i = 0; i < cut.alpha.length; i += 1) image.data[i * 4 + 3] = Math.min(image.data[i * 4 + 3], cut.alpha[i]);
	ctx.putImageData(image, 0, 0);
	// trim to the garment so pieces stack tightly
	let top = canvas.height;
	let left = canvas.width;
	let right = -1;
	let bottom = -1;
	for (let y = 0; y < canvas.height; y += 1) {
		for (let x = 0; x < canvas.width; x += 1) {
			if (cut.alpha[y * canvas.width + x] > 0) {
				if (y < top) top = y;
				if (y > bottom) bottom = y;
				if (x < left) left = x;
				if (x > right) right = x;
			}
		}
	}
	if (right < left || bottom < top) return null;
	const out = document.createElement('canvas');
	out.width = right - left + 1;
	out.height = bottom - top + 1;
	out.getContext('2d').drawImage(canvas, left, top, out.width, out.height, 0, 0, out.width, out.height);
	const png = await new Promise(resolve => out.toBlob(resolve, 'image/png'));
	return png ? URL.createObjectURL(png) : null;
}

export function cutoutUrl(item) {
	if (!item?.id || item.noPhoto) return Promise.resolve(null);
	const key = `${item.id}:${item.updatedAt || ''}`;
	if (!cache.has(key)) cache.set(key, make(item).catch(() => null));
	return cache.get(key);
}

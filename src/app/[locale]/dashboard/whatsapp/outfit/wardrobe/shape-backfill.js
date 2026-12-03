'use client';

/**
 * Keep each piece's type right without asking the user to re-file their closet.
 *
 * 1. backfillShapes: pieces whose type was set automatically (the old "T-shirt" default, or an
 *    earlier version of the photo outline check) are checked again from their saved photo with the
 *    current rules. A type the user picked is never touched.
 * 2. recheckWithAi: the AI photo check (when it is set up and allowed) reads details an outline
 *    cannot — shirt vs sweater vs polo — for every piece it has not read yet.
 */
import { SUBCATEGORIES } from '../config/outfit-config.js';
import { classifyGarment } from '../engine/shape.js';
import { analyzePhoto } from './ai-client.js';
import { classifyOnDevice } from './garment-ai.js';
import { getImage, putItem } from './db.js';

/** Bump when the outline rules change, so automatically filed pieces are checked again. */
export const SHAPE_VERSION = 3;
const EDGE = 200;
/** What version 1 could set: a piece still on one of these (with no record) was filed by it. */
const V1_RESULTS = new Set(['top/tshirt', 'top/knit', 'bottom/chinos', 'bottom/jeans', 'shoes/sneakers', 'shoes/boots', 'top/hoodie']);

const typeKey = item => `${item?.category || 'top'}/${item?.subcategory || 'tshirt'}`;

/** The type is still the one the app set (not changed by the user). */
function autoFiled(item) {
	if (item.shapeAuto) return typeKey(item) === item.shapeAuto;
	if (item.shapeChecked) return V1_RESULTS.has(typeKey(item));
	return typeKey(item) === 'top/tshirt';
}

export function needsShapeCheck(item) {
	return Boolean(item && !item.aiTagged && !item.noPhoto && (Number(item.shapeVersion) || 0) < SHAPE_VERSION && autoFiled(item));
}

async function photoPixels(item) {
	const blob = (await getImage(item.id, 'medium')) || (await getImage(item.id, 'thumb'));
	if (!blob) return null;
	const bitmap = await createImageBitmap(blob);
	const scale = EDGE / Math.max(bitmap.width, bitmap.height);
	const canvas = document.createElement('canvas');
	canvas.width = Math.max(1, Math.round(bitmap.width * scale));
	canvas.height = Math.max(1, Math.round(bitmap.height * scale));
	const ctx = canvas.getContext('2d', { willReadFrequently: true });
	ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
	bitmap.close?.();
	return { data: ctx.getImageData(0, 0, canvas.width, canvas.height).data, width: canvas.width, height: canvas.height };
}

/** Fields that record an automatic type, so a later version may update it again. */
export function shapeFields(shape) {
	if (!shape) return { shapeVersion: SHAPE_VERSION };
	return {
		category: shape.category,
		subcategory: shape.subcategory,
		formality: SUBCATEGORIES[shape.subcategory]?.formality,
		shapeVersion: SHAPE_VERSION,
		shapeAuto: `${shape.category}/${shape.subcategory}`,
	};
}

let running = false;

/** Re-check every piece that still needs it. Resolves to how many pieces changed type. */
export async function backfillShapes(items) {
	if (running || typeof window === 'undefined') return 0;
	const todo = (items || []).filter(needsShapeCheck);
	if (!todo.length) return 0;
	running = true;
	let changed = 0;
	try {
		for (const item of todo) {
			let shape = null;
			try {
				// the on-device photo reader first (tells shirts, sweaters, half-zips apart), the outline after
				const blob = (await getImage(item.id, 'medium')) || (await getImage(item.id, 'thumb'));
				const read = await classifyOnDevice(blob);
				if (read && read.confidence >= 0.3) shape = read;
				else {
					const px = await photoPixels(item);
					shape = px ? classifyGarment(px.data, px.width, px.height, { primaryHex: item?.colors?.primary?.hex }) : null;
				}
			} catch {
				shape = null;
			}
			const fields = shapeFields(shape);
			if (shape && typeKey(item) !== fields.shapeAuto) changed += 1;
			await putItem({
				...item,
				...fields,
				formality: fields.formality || item.formality,
				shapeChecked: true,
				...(shape ? { confidence: { ...(item.confidence || {}), category: shape.confidence, subcategory: shape.confidence * 0.7 } } : {}),
			});
		}
	} finally {
		running = false;
	}
	return changed;
}

/**
 * The AI photo check for every piece it has not read (or only the given ids). Updates type,
 * pattern, fabric, fit and formality; colours stay as they are. onProgress(done, total).
 * Resolves { done, changed, error } — error is the first AI error code (stops the run).
 */
export async function recheckWithAi(items, locale, onProgress) {
	const todo = (items || []).filter(item => !item.aiTagged && !item.noPhoto);
	let done = 0;
	let changed = 0;
	for (const item of todo) {
		const medium = (await getImage(item.id, 'medium')) || (await getImage(item.id, 'thumb'));
		if (!medium) {
			done += 1;
			continue;
		}
		let analysis = null;
		try {
			const result = await analyzePhoto(medium, item.sha || `${item.id}:${medium.size}`, locale);
			analysis = result.analysis;
		} catch (error) {
			return { done, changed, total: todo.length, error: error?.code || 'ai_failed' };
		}
		if (analysis && analysis.isClothing !== false && (analysis.category || analysis.subcategory)) {
			const sub = analysis.subcategory || item.subcategory;
			const next = {
				...item,
				category: analysis.category || SUBCATEGORIES[sub]?.category || item.category,
				subcategory: sub,
				pattern: analysis.pattern || item.pattern,
				fabric: analysis.fabric || item.fabric,
				fit: analysis.fit || item.fit,
				sleeveLength: analysis.sleeveLength || item.sleeveLength,
				formality: analysis.formality || SUBCATEGORIES[sub]?.formality || item.formality,
				aiTagged: true,
				shapeAuto: undefined,
			};
			if (typeKey(next) !== typeKey(item)) changed += 1;
			await putItem(next);
		}
		done += 1;
		onProgress?.(done, todo.length);
	}
	return { done, changed, total: todo.length, error: null };
}

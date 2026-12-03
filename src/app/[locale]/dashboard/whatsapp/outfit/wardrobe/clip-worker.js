/*
 * Garment type on the device (no server, no key): the vision half of CLIP turns a photo into a
 * vector, compared with vectors of fixed descriptions ("a button-up shirt with a pointed collar…",
 * "a quarter-zip sweater", "a pair of sneakers"…) computed ahead of time (clip-labels.json).
 * The model (~83 MB) downloads once and stays in the browser cache.
 *
 * Messages in:  { id, blob }       out: { id, result: { category, subcategory, confidence } } | { id, error }
 *               progress:          { progress: 0–1 } while the model downloads
 */
import { AutoProcessor, CLIPVisionModelWithProjection, RawImage, env } from '@huggingface/transformers';
import LABELS from './clip-labels.json';

env.allowLocalModels = false;
env.useBrowserCache = true;

let loading = null;
const files = new Map();

function load() {
	loading ||= Promise.all([
		AutoProcessor.from_pretrained(LABELS.model),
		CLIPVisionModelWithProjection.from_pretrained(LABELS.model, {
			dtype: 'q8',
			progress_callback: info => {
				if (info?.status !== 'progress' || !info.file) return;
				files.set(info.file, { loaded: info.loaded || 0, total: info.total || 0 });
				let loaded = 0;
				let total = 0;
				for (const f of files.values()) {
					loaded += f.loaded;
					total += f.total;
				}
				if (total) self.postMessage({ progress: loaded / total });
			},
		}),
	]).catch(error => {
		loading = null; // try again next time (offline now, online later)
		throw error;
	});
	return loading;
}

function normalize(values) {
	let n = 0;
	for (const v of values) n += v * v;
	n = Math.sqrt(n) || 1;
	return values.map(v => v / n);
}

async function classify(blob) {
	const [processor, vision] = await load();
	const image = await RawImage.fromBlob(blob);
	const { image_embeds } = await vision(await processor(image));
	const v = normalize(Array.from(image_embeds.data));
	// CLIP's own scale (100) turns cosine similarities into a softmax over the labels
	const logits = LABELS.labels.map(label => 100 * label.embed.reduce((sum, x, k) => sum + x * v[k], 0));
	const max = Math.max(...logits);
	const exps = logits.map(x => Math.exp(x - max));
	const total = exps.reduce((a, b) => a + b, 0);
	// several descriptions can point to the same type (two for half-zips): add them up
	const byType = new Map();
	LABELS.labels.forEach((label, i) => {
		const key = `${label.category}/${label.subcategory}`;
		byType.set(key, (byType.get(key) || 0) + exps[i] / total);
	});
	const [key, p] = [...byType.entries()].sort((a, b) => b[1] - a[1])[0];
	const [category, subcategory] = key.split('/');
	return { category, subcategory, confidence: Math.round(p * 100) / 100 };
}

self.onmessage = async event => {
	const { id, blob, warm } = event.data || {};
	try {
		if (warm) {
			await load();
			self.postMessage({ id, ready: true });
			return;
		}
		self.postMessage({ id, result: await classify(blob) });
	} catch (error) {
		self.postMessage({ id, error: String(error?.message || error) });
	}
};

'use client';

/*
 * The 3D model of one closet item (.glb): add, replace, remove, and try it on the 3D person.
 * The file stays on this device with the item's photos (see wardrobe/db.js).
 */

import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { AlertTriangle, Box, Loader2, RefreshCw, Trash2, Upload, Eye } from 'lucide-react';
import { MODEL_MAX_BYTES, putItem, putModel, removeModel } from '../wardrobe/db.js';
import { garmentAreaForItem, inspectGlb } from '../3d/garment-model.js';
import { isArabic } from '../outfit-ui.js';

const COPY = {
	en: {
		title: '3D model',
		hint: 'A .glb of this piece, made on the outfit avatar, is worn by the 3D person in Match.',
		add: 'Add 3D model (.glb)',
		replace: 'Replace',
		remove: 'Remove',
		tryOn: 'Try it on',
		saved: '3D model saved',
		removed: '3D model removed',
		noArea: 'Only tops, jackets, bottoms and shoes can be worn in 3D.',
		tooBig: mb => `The file is too large (max ${mb} MB). Compress it in Blender (Draco off, textures 2K).`,
		bad: {
			'not-glb': 'That is not a .glb (glTF binary) file.',
			'not-gltf2': 'Only glTF 2.0 files are supported.',
			broken: 'The file looks damaged.',
			'no-mesh': 'The file has no 3D mesh in it.',
		},
		static: 'Not rigged to the avatar: it will show, but not follow the pose.',
		partial: 'Some bones are not the avatar’s (Bip01_…): it may not follow the pose.',
		fits: 'Rigged to the avatar: it follows the pose and body sliders.',
	},
	ar: {
		title: 'موديل 3D',
		hint: 'ملف ‎.glb‎ للقطعة دي معمول على موديل التطبيق، والشخص الـ 3D في Match هيلبسه.',
		add: 'ضيف موديل 3D ‏(.glb)',
		replace: 'غيّره',
		remove: 'شيله',
		tryOn: 'جرّبها عليّ',
		saved: 'اتحفظ الموديل الـ 3D',
		removed: 'اتشال الموديل الـ 3D',
		noArea: 'بس التوب والجاكت والبنطلون والجزمة اللي ينفع يتلبسوا 3D.',
		tooBig: mb => `الملف كبير قوي (الحد ${mb} ميجا). صغّره في Blender (تكستشر 2K).`,
		bad: {
			'not-glb': 'ده مش ملف ‎.glb‎ (glTF binary).',
			'not-gltf2': 'مدعوم بس glTF 2.0.',
			broken: 'الملف شكله بايظ.',
			'no-mesh': 'الملف مفيهوش موديل 3D.',
		},
		static: 'مش مربوط بهيكل الموديل: هيظهر، بس مش هيتحرك مع الوقفة.',
		partial: 'فيه عظام مش من هيكل الموديل (Bip01_…): ممكن ما يتحركش صح.',
		fits: 'مربوط بهيكل الموديل: بيتحرك مع الوقفة ومع مقاسات الجسم.',
	},
};

export default function Garment3DField({ item, locale, onTryOn }) {
	const c = COPY[isArabic(locale) ? 'ar' : 'en'];
	const fileRef = useRef(null);
	const [busy, setBusy] = useState(false);
	const area = garmentAreaForItem(item);
	const model = item.model3d || null;

	const pick = async file => {
		if (!file) return;
		if (file.size > MODEL_MAX_BYTES) {
			toast.error(c.tooBig(Math.round(MODEL_MAX_BYTES / 1024 / 1024)));
			return;
		}
		setBusy(true);
		try {
			const buffer = await file.arrayBuffer();
			const info = inspectGlb(buffer);
			if (!info.ok) {
				toast.error(c.bad[info.reason] || c.bad.broken);
				return;
			}
			await putModel(item.id, new Blob([buffer], { type: 'model/gltf-binary' }));
			await putItem({
				...item,
				model3d: {
					name: String(file.name || 'garment.glb').slice(0, 80),
					size: file.size,
					rigged: info.rigged,
					fitsAvatar: info.fitsAvatar,
					addedAt: Date.now(),
				},
			});
			toast.success(c.saved);
		} catch {
			toast.error(c.bad.broken);
		} finally {
			setBusy(false);
		}
	};

	const remove = async () => {
		setBusy(true);
		try {
			await removeModel(item.id);
			const next = { ...item };
			delete next.model3d;
			await putItem(next);
			toast.success(c.removed);
		} finally {
			setBusy(false);
		}
	};

	if (!area) return null;
	const status = !model ? null : model.fitsAvatar ? 'fits' : model.rigged ? 'partial' : 'static';

	return (
		<section className="wa-of-garment3d">
			<div className="wa-of-garment3d__head">
				<span className="wa-of-garment3d__icon" aria-hidden="true">
					<Box size={16} />
				</span>
				<div className="wa-of-garment3d__titles">
					<h3 className="wa-of-subtitle">{c.title}</h3>
					{model ? (
						<p className="wa-of-muted" dir="ltr">
							{model.name} · {(model.size / 1024 / 1024).toFixed(1)} MB
						</p>
					) : (
						<p className="wa-of-muted">{c.hint}</p>
					)}
				</div>
			</div>
			{status ? (
				<p className={`wa-of-garment3d__status is-${status}`}>
					{status === 'fits' ? null : <AlertTriangle size={14} aria-hidden="true" />}
					{c[status]}
				</p>
			) : null}
			<div className="wa-of-row-gap wa-of-wrap">
				{model ? (
					<>
						<button type="button" className="wa-of-btn wa-of-btn-sm wa-of-btn-primary" onClick={() => onTryOn?.(item)} disabled={busy}>
							<Eye size={16} aria-hidden="true" /> {c.tryOn}
						</button>
						<button type="button" className="wa-of-btn wa-of-btn-sm" onClick={() => fileRef.current?.click()} disabled={busy}>
							<RefreshCw size={16} aria-hidden="true" /> {c.replace}
						</button>
						<button type="button" className="wa-of-btn wa-of-btn-sm wa-of-btn-ghost" onClick={() => void remove()} disabled={busy}>
							<Trash2 size={16} aria-hidden="true" /> {c.remove}
						</button>
					</>
				) : (
					<button type="button" className="wa-of-btn wa-of-btn-sm" onClick={() => fileRef.current?.click()} disabled={busy}>
						{busy ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Upload size={16} aria-hidden="true" />} {c.add}
					</button>
				)}
			</div>
			<input
				ref={fileRef}
				type="file"
				accept=".glb,model/gltf-binary"
				hidden
				onChange={event => {
					const file = event.target.files?.[0];
					event.target.value = '';
					void pick(file);
				}}
			/>
		</section>
	);
}

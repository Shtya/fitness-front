/**
 * 3D garments (.glb) worn by the real person in the outfit preview.
 *
 * A garment fits when it was made on the avatar itself: import public/models/outfit/person-tee.glb
 * into Blender, fit the garment to the body, transfer the body's weights to it, parent it to the
 * same armature (bones named `Bip01_…`) and export the garment alone as glTF binary (.glb).
 * The viewer then re-binds the garment's skin to the avatar's bones by name, so it follows the
 * pose and the body sliders. A garment without a skin is still shown, placed in the avatar's
 * space, but it will not follow the arms.
 */

/** Which body area a garment covers, from the outfit slot it fills. */
export const GARMENT_AREA = { shirt: 'top', tshirt: 'top', jacket: 'top', pants: 'pants', shoes: 'shoes' };

/** Area for a closet item, from its category. */
export function garmentAreaForItem(item) {
	switch (item?.category) {
		case 'top':
		case 'outerwear':
		case 'onepiece':
			return 'top';
		case 'bottom':
			return 'pants';
		case 'shoes':
			return 'shoes';
		default:
			return null;
	}
}

/**
 * Read a .glb header and JSON chunk (no three.js needed): is it glTF 2.0 binary, does it have
 * meshes, is it skinned, and how many of its bones are the avatar's (`Bip01_…`)?
 */
export function inspectGlb(buffer) {
	const view = new DataView(buffer);
	if (buffer.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67) return { ok: false, reason: 'not-glb' };
	if (view.getUint32(4, true) !== 2) return { ok: false, reason: 'not-gltf2' };
	const jsonLength = view.getUint32(12, true);
	if (view.getUint32(16, true) !== 0x4e4f534a) return { ok: false, reason: 'not-glb' };
	let json;
	try {
		json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLength)));
	} catch {
		return { ok: false, reason: 'broken' };
	}
	const meshes = Array.isArray(json.meshes) ? json.meshes.length : 0;
	if (!meshes) return { ok: false, reason: 'no-mesh' };
	const skin = Array.isArray(json.skins) ? json.skins[0] : null;
	const boneNames = skin ? skin.joints.map(index => String(json.nodes?.[index]?.name || '')) : [];
	const avatarBones = boneNames.filter(name => name.startsWith('Bip01')).length;
	return {
		ok: true,
		meshes,
		rigged: Boolean(skin),
		bones: boneNames.length,
		avatarBones,
		// skinned, and its skeleton is the avatar's: it will follow the pose
		fitsAvatar: Boolean(skin) && avatarBones > 0 && avatarBones === boneNames.length,
	};
}

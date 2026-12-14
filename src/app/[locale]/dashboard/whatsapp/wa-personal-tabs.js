/** Tabs about the signed-in person's own life, not about the WhatsApp account that is open. */
export const PERSONAL_TABS = new Set(['outfit', 'habits']);

/** True when the open WhatsApp account belongs to another person who gave this one access. */
export function isSomeoneElsesAccount(account, viewerUserId) {
	const owner = String(account?.ownerAdminId || '');
	const viewer = String(viewerUserId || '');
	return Boolean(owner && viewer && owner !== viewer);
}

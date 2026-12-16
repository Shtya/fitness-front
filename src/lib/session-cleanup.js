'use client';

const SESSION_STORAGE_KEYS = ['user', 'accessToken', 'refreshToken', 'impersonated_user'];

/**
 * Clears everything a signed-out user should no longer be able to read on this
 * device. The WhatsApp message cache lives in IndexedDB, so clearing tokens
 * alone would leave real conversations readable by the next person to sign in.
 */
export async function clearClientSession() {
	SESSION_STORAGE_KEYS.forEach(key => {
		try {
			window.localStorage.removeItem(key);
		} catch {
			/* storage disabled or full */
		}
	});
	// Habits copies are per account (wa-habits:v2:<id>, wa-routines:v2:<id>, wa-habits:tz:<id>),
	// and unsent WhatsApp texts are kept per user (so7ba-wa-failed-outbox-v1:<id>).
	try {
		Object.keys(window.localStorage)
			.filter(key => /^wa-(habits|routines):/.test(key) || key.startsWith('so7ba-wa-failed-outbox'))
			.forEach(key => window.localStorage.removeItem(key));
	} catch {
		/* storage disabled */
	}
	try {
		const { clearCachedMessagePages } = await import(
			'@/app/[locale]/dashboard/whatsapp/whatsapp-idb-cache'
		);
		await clearCachedMessagePages();
	} catch {
		/* cache is best-effort; never block sign-out on it */
	}
}

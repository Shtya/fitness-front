import api from '@/utils/axios';

export const webPushSupported = () =>
	typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window && process.env.NODE_ENV === 'production';

async function currentSubscription() {
	const registration = await navigator.serviceWorker.getRegistration();
	return registration ? registration.pushManager.getSubscription() : null;
}

/** 'unsupported' | 'blocked' | 'on' | 'off' for this browser. */
export async function webPushState() {
	if (!webPushSupported()) return 'unsupported';
	if (Notification.permission === 'denied') return 'blocked';
	if (Notification.permission !== 'granted') return 'off';
	return (await currentSubscription()) ? 'on' : 'off';
}

/** Asks for permission (call it from a click) and registers this browser with the server. */
export async function enableWebPush() {
	if (!webPushSupported()) return 'unsupported';
	const permission = await Notification.requestPermission();
	if (permission !== 'granted') return permission === 'denied' ? 'blocked' : 'off';
	await navigator.serviceWorker.register('/sw.js');
	const registration = await navigator.serviceWorker.ready;
	let subscription = await registration.pushManager.getSubscription();
	if (!subscription) {
		const { data } = await api.get('/reminders/push/vapid-key');
		const key = String(data?.publicKey || '');
		if (!key) throw new Error('Missing VAPID public key');
		const binary = window.atob((key + '='.repeat((4 - (key.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
		subscription = await registration.pushManager.subscribe({
			userVisibleOnly: true,
			applicationServerKey: Uint8Array.from(binary, c => c.charCodeAt(0)),
		});
	}
	await api.post('/reminders/push/subscribe', subscription.toJSON());
	return 'on';
}

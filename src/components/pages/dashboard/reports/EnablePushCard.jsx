'use client';

import { useEffect, useState } from 'react';
import { BellRing, Loader2 } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Notification as toast } from '@/config/Notification';
import { enableWebPush, webPushState } from '@/lib/web-push';

/** Offers web push on this device. Renders nothing once it is on, or where the browser cannot do it. */
export default function EnablePushCard({ className = '' }) {
	const t = useTranslations('reportConfig.push');
	const [state, setState] = useState(null);
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		let alive = true;
		webPushState().then(s => alive && setState(s)).catch(() => {});
		return () => { alive = false; };
	}, []);

	if (state !== 'off' && state !== 'blocked') return null;

	const turnOn = async () => {
		setBusy(true);
		try {
			const next = await enableWebPush();
			setState(next);
			if (next === 'on') toast(t('done'), 'success');
		} catch {
			toast(t('failed'), 'error');
		} finally {
			setBusy(false);
		}
	};

	return (
		<div className={`flex flex-wrap items-center gap-3 rounded-2xl border border-[color-mix(in_srgb,var(--color-primary-400)_35%,transparent)] bg-[color-mix(in_srgb,var(--color-primary-100)_45%,transparent)] px-4 py-3 ${className}`}>
			<BellRing className='size-5 shrink-0 text-(--color-primary-600)' aria-hidden />
			<p className='min-w-0 flex-1 basis-40 text-[12.5px] font-semibold leading-relaxed text-(--color-primary-900) dark:text-(--color-primary-100)'>{t(state === 'blocked' ? 'blocked' : 'text')}</p>
			{state === 'off' ? (
				<button type='button' onClick={turnOn} disabled={busy} className='inline-flex h-10 items-center gap-2 rounded-xl bg-(--color-primary-600) px-4 text-[12.5px] font-bold text-white disabled:opacity-60'>
					{busy ? <Loader2 className='size-4 animate-spin' aria-hidden /> : null}
					{t('action')}
				</button>
			) : null}
		</div>
	);
}

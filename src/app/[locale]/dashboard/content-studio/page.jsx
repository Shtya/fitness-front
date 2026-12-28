'use client';

import { useCallback, useEffect, useState } from 'react';
import { OctagonX } from 'lucide-react';
import { useUser } from '@/hooks/useUser';
import { cn } from '@/lib/utils';
import './studio.css';
import { useAct, useCs } from './_lib/api';
import { Btn, Empty, Note } from './_components/ui';
import Side from './_flow/Side';
import Flow from './_flow/Flow';
import Start from './_flow/Start';
import Ideas from './_tabs/Ideas';
import Sources from './_tabs/Sources';
import Calendar from './_tabs/Calendar';
import Media from './_tabs/Media';
import Results from './_tabs/Results';
import Series from './_tabs/Series';
import Bank from './_tabs/Bank';
import Launch from './_tabs/Launch';
import Queue from './_tabs/Queue';
import Settings from './_tabs/Settings';

/** Start, the queue and the settings are in the side panel; the rest open from the settings only. */
const MORE = { new: Start, queue: Queue, ideas: Ideas, sources: Sources, calendar: Calendar, media: Media, results: Results, series: Series, bank: Bank, launch: Launch, settings: Settings };
const MANIFEST = '/content-studio.webmanifest';

/** The studio speaks Arabic only. The server refuses everyone else too; this just says it kindly. */
export default function ContentStudioPage() {
	const user = useUser();
	if (user === undefined) return null;
	if (String(user?.role).toLowerCase() !== 'super_admin') return <div className="cs p-6" dir="rtl"><Empty title="الصفحة دي للأدمن الرئيسي بس" text="لو ده حسابك الصح، سجل خروج وادخل بيه تاني." /></div>;
	return <Studio />;
}

function Studio() {
	const [at, setAt] = useState({ tab: null, idea: null });
	const home = useCs('home', { refetchInterval: 60_000 });
	const act = useAct();

	useEffect(() => {
		const read = () => { const p = new URLSearchParams(window.location.search); setAt({ tab: MORE[p.get('tab')] ? p.get('tab') : null, idea: p.get('idea') }); };
		read();
		window.addEventListener('popstate', read);
		// Installing from here gives an icon that opens the studio itself.
		const link = document.querySelector('link[rel="manifest"]');
		const old = link?.getAttribute('href');
		link?.setAttribute('href', MANIFEST);
		return () => { window.removeEventListener('popstate', read); if (old) link?.setAttribute('href', old); };
	}, []);

	const go = useCallback((tab, idea = null) => {
		const next = { tab: idea || !MORE[tab] ? null : tab, idea };
		setAt(next);
		const url = new URL(window.location.href);
		for (const [k, v] of [['tab', next.tab], ['idea', idea], ['add', null]]) if (v) url.searchParams.set(k, v); else url.searchParams.delete(k);
		window.history.pushState(null, '', url);
		document.getElementById('cs-main')?.scrollTo({ top: 0 });
	}, []);
	const open = useCallback(id => go(null, id), [go]);

	const More = MORE[at.tab];
	return (
		<div dir="rtl" lang="ar" className={cn('cs cs-shell', (at.idea || More) && 'has-main')}>
			<Side at={at} go={go} open={open} />
			<main id="cs-main" className="cs-main">
				<div className={cn('mx-auto space-y-4 px-4 pb-16 pt-5 sm:px-7', More && !['new', 'queue'].includes(at.tab) ? 'max-w-[1080px]' : 'max-w-[940px]')}>
					{home.data?.emergency && at.tab !== 'settings' && <Note tone="danger" action={<Btn small busy={act.isPending} onClick={() => act.mutate({ path: 'emergency', body: { on: false }, ok: 'الشغل رجع' })}>رجّع الشغل</Btn>}><OctagonX className="me-1 inline size-4" aria-hidden />إيقاف الطوارئ شغال: مفيش توليد ولا نشر آلي.</Note>}
					{at.idea ? <Flow key={at.idea} id={at.idea} back={() => go(null)} go={go} /> : More ? <More go={go} open={open} home={home} add={() => go(null)} back={() => go(['settings', 'new', 'queue'].includes(at.tab) ? null : 'settings')} /> : <Start open={open} back={() => go(null)} />}
				</div>
			</main>
		</div>
	);
}

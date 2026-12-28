'use client';

import { useCallback, useEffect, useState } from 'react';
import { OctagonX, Plus } from 'lucide-react';
import { useUser } from '@/hooks/useUser';
import { cn } from '@/lib/utils';
import './studio.css';
import { useAct, useCs } from './_lib/api';
import { TABS } from './_lib/constants';
import { Btn, Empty, Note } from './_components/ui';
import QuickAdd from './_components/QuickAdd';
import IdeaView from './_idea/IdeaView';
import Home from './_tabs/Home';
import Ideas from './_tabs/Ideas';
import Sources from './_tabs/Sources';
import Calendar from './_tabs/Calendar';
import Media from './_tabs/Media';
import Results from './_tabs/Results';
import Series from './_tabs/Series';
import Bank from './_tabs/Bank';
import Launch from './_tabs/Launch';
import Settings from './_tabs/Settings';

const VIEWS = { home: Home, ideas: Ideas, sources: Sources, calendar: Calendar, media: Media, results: Results, series: Series, bank: Bank, launch: Launch, settings: Settings };
const MANIFEST = '/content-studio.webmanifest';

/** The studio speaks Arabic only. The server refuses everyone else too; this just says it kindly. */
export default function ContentStudioPage() {
	const user = useUser();
	if (user === undefined) return null;
	if (String(user?.role).toLowerCase() !== 'super_admin') return <div className="cs p-6" dir="rtl"><Empty title="الصفحة دي للأدمن الرئيسي بس" text="لو ده حسابك الصح، سجل خروج وادخل بيه تاني." /></div>;
	return <Studio />;
}

function Studio() {
	const [at, setAt] = useState({ tab: 'home', idea: null });
	const [adding, setAdding] = useState(false);
	const home = useCs('home', { refetchInterval: q => (q.state.data?.jobs?.some(j => ['queued', 'running'].includes(j.status)) ? 4000 : 60_000) });
	const act = useAct();

	useEffect(() => {
		const read = () => { const p = new URLSearchParams(window.location.search); setAt({ tab: VIEWS[p.get('tab')] ? p.get('tab') : 'home', idea: p.get('idea') }); if (p.get('add') === '1') setAdding(true); };
		read();
		window.addEventListener('popstate', read);
		// Installing from here gives an icon that opens the studio itself.
		const link = document.querySelector('link[rel="manifest"]');
		const old = link?.getAttribute('href');
		link?.setAttribute('href', MANIFEST);
		return () => { window.removeEventListener('popstate', read); if (old) link?.setAttribute('href', old); };
	}, []);

	const go = useCallback((tab, idea = null) => {
		setAt(old => ({ tab: tab || old.tab, idea }));
		const url = new URL(window.location.href);
		if (tab) url.searchParams.set('tab', tab);
		url.searchParams.delete('add');
		if (idea) url.searchParams.set('idea', idea); else url.searchParams.delete('idea');
		window.history.pushState(null, '', url);
		document.getElementById('cs-scroll')?.scrollTo({ top: 0 });
	}, []);
	const open = useCallback(id => go(null, id), [go]);

	const View = VIEWS[at.tab];
	const waiting = home.data?.waiting.length || 0;
	return (
		<div id="cs-scroll" dir="rtl" lang="ar" className="cs h-full min-h-0 overflow-auto text-start">
			<div className="mx-auto max-w-[1280px] px-3 pb-28 pt-3 sm:px-5">
				<header className="mb-3 flex items-center justify-between gap-3">
					<div className="min-w-0"><h1 className="truncate text-xl font-extrabold">استوديو المحتوى</h1><p className="truncate text-[13px] text-[var(--cs-soft)]">{home.data?.hijri || 'من الفكرة للفيديو المنشور'}</p></div>
					<Btn kind="main" icon={Plus} onClick={() => setAdding(true)}>فكرة جديدة</Btn>
				</header>
				<nav aria-label="أقسام الاستوديو" className="cs-scroll sticky top-0 z-20 -mx-3 mb-4 flex gap-1 overflow-x-auto border-b border-[var(--cs-line)] bg-[var(--cs-card)] px-3 py-1.5 sm:mx-0 sm:rounded-xl sm:border">
					{TABS.map(([id, title, Icon]) => {
						const on = at.tab === id && !at.idea;
						return (
							<button key={id} type="button" aria-current={on ? 'page' : undefined} ref={el => { if (on && el) el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }} onClick={() => go(id)} className={cn('inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-lg px-3 text-[13px] font-bold', on ? 'bg-[var(--cs-olive)] text-[var(--cs-on)]' : 'text-[var(--cs-soft)] hover:bg-[var(--cs-tint)]')}>
								<Icon className="size-4" aria-hidden />{title}
								{id === 'home' && waiting > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-[var(--cs-gold)] px-1 text-[11px] text-white" aria-label={`${waiting} مستني موافقتك`}>{waiting}</span>}
							</button>
						);
					})}
				</nav>
				{home.data?.emergency && (at.idea || at.tab !== 'settings') && <Note tone="danger" className="mb-4" action={<Btn small busy={act.isPending} onClick={() => act.mutate({ path: 'emergency', body: { on: false }, ok: 'الشغل رجع' })}>رجّع الشغل</Btn>}><OctagonX className="me-1 inline size-4" aria-hidden />إيقاف الطوارئ شغال: مفيش توليد ولا نشر آلي.</Note>}
				<main className="space-y-4">{at.idea ? <IdeaView key={at.idea} id={at.idea} go={go} back={() => go(at.tab)} /> : <View go={go} open={open} home={home} add={() => setAdding(true)} />}</main>
			</div>
			<QuickAdd open={adding} onClose={() => setAdding(false)} openIdea={id => { setAdding(false); go('ideas', id); }} />
		</div>
	);
}

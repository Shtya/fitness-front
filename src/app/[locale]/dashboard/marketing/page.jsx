'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAct, useMkt } from './_lib/api';
import { useLang } from './_lib/i18n';
import { TAB_IDS } from './_data/tabs';
import { Header, MobileNext, Nav, TabIntro } from './_components/Shell';
import { Btn, Load, Note } from './_components/ui';
import Home from './_tabs/Home';
import Project from './_tabs/Project';
import Plan from './_tabs/Plan';
import Content from './_tabs/Content';
import Campaigns from './_tabs/Campaigns';
import Results from './_tabs/Results';
import Leads from './_tabs/Leads';
import Connect from './_tabs/Connect';
import Learn from './_tabs/Learn';

const VIEWS = { home: Home, project: Project, plan: Plan, content: Content, campaigns: Campaigns, results: Results, leads: Leads, connect: Connect, learn: Learn };
const known = id => TAB_IDS.includes(id);

/** The marketing manager. It speaks the dashboard's language and sits on the dashboard's own background. */
export default function MarketingPage() {
	const { L, lang, ar } = useLang();
	const act = useAct();
	const [tab, setTab] = useState('home');
	const [lesson, setLesson] = useState(null);
	const overview = useMkt('overview', {
		// While a long job runs, its real steps are read every two seconds.
		refetchInterval: q => (q.state.data?.jobs?.some(j => j.status === 'running') ? 2000 : 60_000),
	});

	// A finished job changed something: refresh the open tab.
	const client = useQueryClient();
	const running = overview.data?.jobs?.filter(j => j.status === 'running').length ?? 0;
	const before = useRef(0);
	useEffect(() => {
		if (running < before.current) client.invalidateQueries({ queryKey: ['mkt'] });
		before.current = running;
	}, [running, client]);

	// Text from the server is written in the request's language, so a language switch reloads it.
	const firstLang = useRef(lang);
	useEffect(() => {
		if (firstLang.current !== lang) client.invalidateQueries({ queryKey: ['mkt'] });
		firstLang.current = lang;
	}, [lang, client]);

	useEffect(() => {
		const read = () => {
			const id = new URLSearchParams(window.location.search).get('tab');
			setTab(known(id) ? id : 'home');
		};
		read();
		window.addEventListener('popstate', read);
		return () => window.removeEventListener('popstate', read);
	}, []);

	const go = useCallback((id, lessonId = null) => {
		setTab(id);
		setLesson(lessonId);
		const url = new URL(window.location.href);
		if (url.searchParams.get('tab') !== id) {
			url.searchParams.set('tab', id);
			window.history.pushState(null, '', url);
		}
		document.getElementById('mkt-scroll')?.scrollTo({ top: 0 });
	}, []);

	const View = VIEWS[tab];
	return (
		<div id="mkt-scroll" className="h-full min-h-0 overflow-auto text-start text-foreground">
			<div className="mx-auto max-w-[1440px] px-3 pb-16 pt-4 sm:px-5">
				<Load q={overview}>
					{o => (
						<div className="space-y-4">
							<Header o={o} go={go} />
							{o.project.isDemo && (
								// The practice data is written once, in the language open at the time; offer to rewrite it in this one.
								<Note tone="warn" action={/[\u0600-\u06FF]/.test(o.project.name) !== ar && <Btn small busy={act.isPending} onClick={() => act.mutate({ path: 'projects/reset-demo', success: L('المشروع التجريبي اتعمل بالعربي', 'The practice project is now in English') }, { onSuccess: () => go('home') })}>{L('اعرضه بالعربي', 'Show it in English')}</Btn>}>
									{L('ده مشروع تجريبي للتدريب. كل الأرقام والأسماء هنا مش حقيقية، ومفيش أي فلوس بتتصرف.', 'This is a practice project. Every number and name here is made up, and no money is spent.')}
									{/[\u0600-\u06FF]/.test(o.project.name) !== ar && ' ' + L('بياناته اتكتبت بالإنجليزي. تقدر تعيد عمله بالعربي، وده هيرجعه زي أول مرة.', 'Its data was written in Arabic. You can rebuild it in English, which starts it over.')}
								</Note>
							)}
							<div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-5">
								<Nav o={o} tab={tab} go={go} />
								<main id="mkt-panel" role="tabpanel" aria-labelledby={`mkt-tab-${tab}`} className="min-w-0 space-y-4">
									{tab !== 'home' && <MobileNext o={o} go={go} />}
									<TabIntro tab={tab} o={o} go={go} />
									<View key={o.project.id} o={o} go={go} lesson={lesson} job={kind => o.jobs.find(j => j.kind === kind)} />
								</main>
							</div>
						</div>
					)}
				</Load>
			</div>
		</div>
	);
}

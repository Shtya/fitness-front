'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { GraduationCap } from 'lucide-react';
import { useMkt } from './_lib/api';
import { Header, Journey, TABS, TabBar, TeachPanel } from './_components/Shell';
import { Btn, Load, Modal, Note } from './_components/ui';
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
const known = id => TABS.some(t => t[0] === id);

/** The whole marketing manager. Always Arabic and right to left, whatever language the dashboard is in. */
export default function MarketingPage() {
	const [tab, setTab] = useState('home');
	const [lesson, setLesson] = useState(null);
	const [teach, setTeach] = useState(false);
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
		setTeach(false);
		const url = new URL(window.location.href);
		if (url.searchParams.get('tab') !== id) {
			url.searchParams.set('tab', id);
			window.history.pushState(null, '', url);
		}
		document.getElementById('mkt-scroll')?.scrollTo({ top: 0 });
	}, []);

	const View = VIEWS[tab];
	return (
		<div id="mkt-scroll" dir="rtl" lang="ar" className="h-full min-h-0 overflow-auto bg-background text-start text-foreground">
			<div className="mx-auto max-w-[1400px] px-3 pb-16 pt-4 sm:px-5">
				<h1 className="sr-only">مدير التسويق</h1>
				<Load q={overview}>
					{o => (
						<div className="space-y-4">
							<Header o={o} go={go} />
							<Journey o={o} go={go} />
							<TabBar tab={tab} go={go} />
							{o.project.isDemo && <Note tone="warn">ده مشروع تجريبي للتدريب. كل الأرقام والأسماء هنا مش حقيقية، ومفيش أي فلوس بتتصرف.</Note>}
							<div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_17rem]">
								<main id="mkt-panel" role="tabpanel" aria-labelledby={`mkt-tab-${tab}`} className="min-w-0 space-y-4">
									<View key={o.project.id} o={o} go={go} lesson={lesson} job={kind => o.jobs.find(j => j.kind === kind)} />
								</main>
								<div className="hidden border-s ps-6 xl:block"><div className="sticky top-16"><TeachPanel key={tab} tab={tab} o={o} go={go} /></div></div>
							</div>
							<div className="pointer-events-none sticky bottom-4 z-30 flex justify-end xl:hidden"><Btn kind="main" icon={GraduationCap} onClick={() => setTeach(true)} className="pointer-events-auto shadow-lg">علّمني</Btn></div>
							<Modal open={teach} onClose={() => setTeach(false)} title="علّمني"><TeachPanel tab={tab} o={o} go={go} inDialog /></Modal>
						</div>
					)}
				</Load>
			</div>
		</div>
	);
}

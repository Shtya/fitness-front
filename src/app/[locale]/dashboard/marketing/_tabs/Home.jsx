'use client';

import { CheckSquare, Square } from 'lucide-react';
import { money, num, useAct } from '../_lib/api';
import { TABS } from '../_components/Shell';
import { Btn, Empty, Note, Panel, Term } from '../_components/ui';

const tabName = id => TABS.find(t => t[0] === id)?.[1];

export default function Home({ o, go }) {
	const act = useAct();
	const { week, settings, waiting } = o;
	const c = settings.currency;
	const pending = [
		...waiting.approvals.map(a => ({ key: a.id, text: a.action === 'budget' ? `تغيير ميزانية "${a.payload.name}"` : `تشغيل "${a.payload.name}"`, tab: 'campaigns' })),
		waiting.recommendations > 0 && { key: 'rec', text: `${waiting.recommendations} توصية محتاجة قرارك`, tab: 'results' },
		waiting.content > 0 && { key: 'content', text: `${waiting.content} محتوى مستني مراجعتك`, tab: 'content' },
	].filter(Boolean);
	return (
		<>
			{o.alerts.map(a => <Note key={a.text} tone={a.level} action={<Btn small onClick={() => go(a.tab)}>افتح {tabName(a.tab)}</Btn>}>{a.text}</Note>)}

			<Panel title="آخر 7 أيام">
				{week ? (
					<p className="text-lg leading-9 sm:text-xl sm:leading-10">
						صرفت <strong className="tabular-nums">{money(week.totals.spendMinor, c)}</strong>، وجالك <strong className="tabular-nums">{num(week.totals.leads)}</strong> <Term k="lead">عميل محتمل</Term>
						{week.rates.costPerLeadMinor !== null && <>، الواحد بـ<strong className="tabular-nums">{money(week.rates.costPerLeadMinor, c)}</strong></>}، واتباع <strong className="tabular-nums">{num(week.totals.purchases)}</strong>.
						{week.rates.cpaMinor !== null && week.maxCpaMinor ? (week.rates.cpaMinor <= week.maxCpaMinor ? <span className="mt-1 block text-base text-emerald-700 dark:text-emerald-400">كويس: البيعة بـ{money(week.rates.cpaMinor, c)}، وأقصى رقم عندك {money(week.maxCpaMinor, c)}.</span> : <span className="mt-1 block text-base text-red-700 dark:text-red-400">غالي: البيعة بـ{money(week.rates.cpaMinor, c)}، وأقصى رقم عندك {money(week.maxCpaMinor, c)}.</span>) : null}
					</p>
				) : (
					<Empty title="لسه مفيش بيانات كفاية" text="أول ما حملة تشتغل وأرقامها توصل، هتلاقي هنا صرفت كام وجالك إيه في سطر واحد." action={<Btn onClick={() => go(o.next?.tab || 'project')}>كمّل من خطوتك الجاية</Btn>} />
				)}
			</Panel>

			<div className="grid gap-4 lg:grid-cols-2">
				<Panel title="مهام النهارده" hint={o.tasks.length ? 'تلاتة بالكتير. ابدأ من فوق.' : undefined}>
					{o.tasks.length ? (
						<ul className="divide-y">
							{o.tasks.map(t => (
								<li key={t.id} className="flex items-start gap-2 py-2">
									<button type="button" aria-label={`خلصت: ${t.title}`} disabled={act.isPending} onClick={() => act.mutate({ method: 'patch', path: `tasks/${t.id}`, body: { done: true }, success: 'تمام، خلصت. تقدر ترجعها من الخطة.' })} className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-muted">
										{act.isPending && act.variables?.path === `tasks/${t.id}` ? <CheckSquare className="size-5 text-emerald-600" /> : <Square className="size-5 text-muted-foreground" />}
									</button>
									<div className="min-w-0 flex-1 pt-1.5">
										<p className="font-medium">{t.title}</p>
										{t.detail && <p className="text-sm leading-6 text-muted-foreground">{t.detail}</p>}
									</div>
									<Btn small kind="quiet" onClick={() => go(t.tab)}>افتح</Btn>
								</li>
							))}
						</ul>
					) : (
						<Empty title={o.journey[2].status === 'done' ? 'خلصت مهام النهارده' : 'المهام بتيجي من الخطة'} text={o.journey[2].status === 'done' ? 'ارتاح، أو خد درس صغير.' : 'اعمل الخطة وهتلاقي هنا مهمة صغيرة كل يوم.'} action={<Btn onClick={() => go(o.journey[2].status === 'done' ? 'learn' : 'plan')}>{o.journey[2].status === 'done' ? 'خد درس' : 'افتح الخطة'}</Btn>} />
					)}
				</Panel>
				<Panel title="مستني موافقتك">
					{pending.length ? (
						<ul className="divide-y">{pending.map(p => <li key={p.key} className="flex items-center justify-between gap-3 py-2.5"><span className="min-w-0">{p.text}</span><Btn small onClick={() => go(p.tab)}>راجع</Btn></li>)}</ul>
					) : (
						<Empty title="مفيش حاجة مستنياك" text="أي حملة أو ميزانية جديدة هتقف هنا لحد ما توافق." />
					)}
				</Panel>
			</div>
		</>
	);
}

'use client';

import { CheckSquare, Square } from 'lucide-react';
import { money, num, useAct } from '../_lib/api';
import { L } from '../_lib/i18n';
import { tabName } from '../_data/tabs';
import { Btn, Empty, Note, Panel, Term } from '../_components/ui';

export default function Home({ o, go }) {
	const act = useAct();
	const { week, settings, waiting } = o;
	const c = settings.currency;
	const planDone = o.journey.find(s => s.id === 'strategy')?.status === 'done';
	const pending = [
		...waiting.approvals.map(a => ({ key: a.id, text: a.action === 'budget' ? L(`تغيير ميزانية "${a.payload.name}"`, `Budget change for "${a.payload.name}"`) : L(`تشغيل "${a.payload.name}"`, `Start "${a.payload.name}"`), tab: 'campaigns' })),
		waiting.recommendations > 0 && { key: 'rec', text: L(`${waiting.recommendations} توصية محتاجة قرارك`, `${waiting.recommendations} recommendation(s) need your decision`), tab: 'results' },
		waiting.content > 0 && { key: 'content', text: L(`${waiting.content} محتوى مستني مراجعتك`, `${waiting.content} content item(s) waiting for your review`), tab: 'content' },
	].filter(Boolean);
	const tiles = week
		? [
				{ label: L('الصرف', 'Spent'), value: money(week.totals.spendMinor, c) },
				{ label: <Term k="lead">{L('عملاء محتملين', 'Leads')}</Term>, value: num(week.totals.leads) },
				{ label: <Term k="CPL">{L('تكلفة العميل', 'Cost per lead')}</Term>, value: money(week.rates.costPerLeadMinor, c) },
				{ label: L('مبيعات', 'Sales'), value: num(week.totals.purchases) },
			]
		: null;
	return (
		<>
			{o.alerts.map(a => <Note key={a.text} tone={a.level} action={<Btn small onClick={() => go(a.tab)}>{L('افتح', 'Open')} {tabName(a.tab)}</Btn>}>{a.text}</Note>)}

			<Panel title={L('آخر 7 أيام', 'Last 7 days')}>
				{tiles ? (
					<>
						<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
							{tiles.map((t, i) => <div key={i} className="rounded-xl bg-muted/60 p-3.5"><p className="text-sm text-muted-foreground">{t.label}</p><p className="mt-1 text-2xl font-semibold tabular-nums">{t.value}</p></div>)}
						</div>
						{week.rates.cpaMinor !== null && week.maxCpaMinor ? (
							week.rates.cpaMinor <= week.maxCpaMinor
								? <Note tone="ok" className="mt-3">{L(`كويس: البيعة بـ${money(week.rates.cpaMinor, c)}، وأقصى رقم عندك ${money(week.maxCpaMinor, c)}.`, `Good: a sale costs ${money(week.rates.cpaMinor, c)}, and your limit is ${money(week.maxCpaMinor, c)}.`)}</Note>
								: <Note tone="danger" className="mt-3">{L(`غالي: البيعة بـ${money(week.rates.cpaMinor, c)}، وأقصى رقم عندك ${money(week.maxCpaMinor, c)}.`, `Too expensive: a sale costs ${money(week.rates.cpaMinor, c)}, and your limit is ${money(week.maxCpaMinor, c)}.`)}</Note>
						) : null}
					</>
				) : (
					<Empty title={L('لسه مفيش بيانات كفاية', 'Not enough data yet')} text={L('أول ما حملة تشتغل وأرقامها توصل، هتلاقي هنا صرفت كام وجالك إيه.', 'As soon as a campaign runs and its numbers arrive, you will see here what you spent and what you got.')} action={<Btn onClick={() => go(o.next?.tab || 'project')}>{L('كمّل من خطوتك الجاية', 'Continue with your next step')}</Btn>} />
				)}
			</Panel>

			<div className="grid gap-4 lg:grid-cols-2">
				<Panel title={L('مهام النهارده', 'Today\'s tasks')} hint={o.tasks.length ? L('تلاتة بالكتير. ابدأ من فوق.', 'Three at most. Start from the top.') : undefined}>
					{o.tasks.length ? (
						<ul className="divide-y">
							{o.tasks.map(t => (
								<li key={t.id} className="flex items-start gap-2 py-2">
									<button type="button" aria-label={L(`خلصت: ${t.title}`, `Done: ${t.title}`)} disabled={act.isPending} onClick={() => act.mutate({ method: 'patch', path: `tasks/${t.id}`, body: { done: true }, success: L('تمام، خلصت. تقدر ترجعها من الخطة.', 'Done. You can undo it from the Plan tab.') })} className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-muted">
										{act.isPending && act.variables?.path === `tasks/${t.id}` ? <CheckSquare className="size-5 text-emerald-600" /> : <Square className="size-5 text-muted-foreground" />}
									</button>
									<div className="min-w-0 flex-1 pt-1.5">
										<p className="font-medium">{t.title}</p>
										{t.detail && <p className="text-sm leading-6 text-muted-foreground">{t.detail}</p>}
									</div>
									<Btn small kind="quiet" onClick={() => go(t.tab)}>{L('افتح', 'Open')}</Btn>
								</li>
							))}
						</ul>
					) : (
						<Empty title={planDone ? L('خلصت مهام النهارده', 'Today\'s tasks are done') : L('المهام بتيجي من الخطة', 'Tasks come from the plan')} text={planDone ? L('ارتاح، أو خد درس صغير.', 'Take a break, or a short lesson.') : L('اعمل الخطة وهتلاقي هنا مهمة صغيرة كل يوم.', 'Make the plan and you will find a small task here every day.')} action={<Btn onClick={() => go(planDone ? 'learn' : 'plan')}>{planDone ? L('خد درس', 'Take a lesson') : L('افتح الخطة', 'Open the plan')}</Btn>} />
					)}
				</Panel>
				<Panel title={L('مستني موافقتك', 'Waiting for your approval')}>
					{pending.length ? (
						<ul className="divide-y">{pending.map(p => <li key={p.key} className="flex items-center justify-between gap-3 py-2.5"><span className="min-w-0">{p.text}</span><Btn small onClick={() => go(p.tab)}>{L('راجع', 'Review')}</Btn></li>)}</ul>
					) : (
						<Empty title={L('مفيش حاجة مستنياك', 'Nothing is waiting for you')} text={L('أي حملة أو ميزانية جديدة هتقف هنا لحد ما توافق.', 'Any new campaign or budget waits here until you approve it.')} />
					)}
				</Panel>
			</div>
		</>
	);
}

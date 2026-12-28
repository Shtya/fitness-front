'use client';

import { AlertTriangle, CalendarClock, CheckCheck, Lightbulb, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { useAct, useCs } from '../_lib/api';
import { CATEGORY_COLOR, clock, count, dateTime, PLATFORMS, POST_STATUS, usd } from '../_lib/constants';
import { Bar, Btn, Demo, Empty, Load, Note, Panel, StageTag, Tag } from '../_components/ui';

const Row = ({ onClick, children }) => <button type="button" onClick={onClick} className="flex min-h-12 w-full flex-wrap items-center gap-x-3 gap-y-1 rounded-lg px-2 py-2 text-start text-sm hover:bg-[var(--cs-tint)]">{children}</button>;

export default function Home({ home, open, go, add }) {
	const act = useAct();
	const [pick, setPick] = useState(null);
	const log = useCs('notifications');
	return (
		<Load q={home} lines={4}>
			{h => (
				<>
					{h.unknown.map(u => <Note key={u.id} tone="danger" action={<Btn small onClick={() => open(u.idea_id)}>افتحها وأكد</Btn>}>مش متأكدين إن «{u.title}» نزل على {PLATFORMS[u.platform]}. ماكررناش النشر.</Note>)}
					<div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
						<div className="space-y-4">
							<Panel title="مستني موافقتك" hint={h.waiting.length ? 'ابدأ من هنا.' : undefined}>
								{h.waiting.length ? h.waiting.map(w => <Row key={w.id} onClick={() => open(w.id)}><span className="min-w-0 flex-1 basis-40 font-bold">{w.title}</span><StageTag stage={w.stage} /></Row>)
									: <Empty icon={CheckCheck} title="مفيش حاجة مستنياك" text="اختار فكرة النهارده وابدأ عليها." action={<Btn kind="main" icon={Lightbulb} busy={act.isPending} onClick={() => act.mutateAsync({ method: 'get', path: 'ideas/today' }).then(setPick).catch(() => {})}>فكرة النهارده</Btn>} />}
								{pick && (pick.idea ? <Note tone="ok" className="mt-3" action={<Btn small kind="main" onClick={() => open(pick.idea.id)}>ابدأ عليها</Btn>}><b>{pick.idea.title}</b><br />{pick.reason}</Note> : <Note className="mt-3" action={<Btn small onClick={add}>ضيف فكرة</Btn>}>{pick.reason}</Note>)}
							</Panel>
							<Panel title="هينزل النهارده">
								{h.posts.length ? h.posts.map(p => <Row key={p.id} onClick={() => open(p.idea_id)}><b className="w-20">{clock(p.local)}</b><span className="min-w-0 flex-1 basis-36">{p.title}</span><span className="text-xs text-[var(--cs-soft)]">{PLATFORMS[p.platform]}</span><Tag tone={p.status === 'published' ? 'ok' : p.status === 'failed' ? 'danger' : 'info'}>{POST_STATUS[p.status]}</Tag>{p.demo && <Demo />}</Row>)
									: <Empty icon={CalendarClock} title="مفيش حاجة مجدولة النهارده" action={<Btn onClick={() => go('calendar')}>افتح التقويم</Btn>} />}
							</Panel>
							{h.failed.length > 0 && (
								<Panel title="محتاج حل">
									{h.failed.map(f => (
										<div key={f.id} className="flex flex-wrap items-center gap-3 border-t border-[var(--cs-line)] py-3 first:border-0 first:pt-0">
											<AlertTriangle className="size-5 text-[var(--cs-bad)]" aria-hidden />
											<div className="min-w-0 flex-1 basis-48"><button type="button" onClick={() => open(f.id)} className="text-start text-sm font-bold underline-offset-4 hover:underline">{f.title}</button><p className="text-[13px] leading-6 text-[var(--cs-soft)]">{f.failure.step}: {f.failure.reason}</p></div>
											<Btn small icon={RotateCcw} busy={act.isPending && act.variables?.path === `ideas/${f.id}/retry`} onClick={() => act.mutate({ path: `ideas/${f.id}/retry`, ok: 'بنجرب تاني' })}>جرّب تاني</Btn>
										</div>
									))}
								</Panel>
							)}
						</div>
						<div className="space-y-4">
							<Panel title="المخزون">
								{h.stock.count ? <p className="text-sm leading-7"><b className="text-2xl">{h.stock.count}</b> {h.stock.count === 1 ? 'فيديو جاهز' : 'فيديوهات جاهزة'}، تكفي <b>{count(h.stock.days, 'يوم واحد', 'يومين', 'أيام', 'يوم')}</b>.</p> : <p className="text-sm font-bold leading-7">مفيش فيديوهات جاهزة لسه.</p>}
								{h.stock.low && <Note tone="warn" className="mt-2">أقل من {h.stock.min} أيام. جهّز فيديوهات زيادة.</Note>}
							</Panel>
							<Panel title="توزيع المحتوى" hint="الخط هو خطتك، واللون هو اللي اتعمل فعلًا.">
								<div className="space-y-4">{h.balance.map(b => <div key={b.key}><div className="mb-1.5 flex justify-between gap-2 text-[13px]"><span>{b.title}</span><span><b>{b.actual}%</b> <span className="text-[var(--cs-soft)]">من {b.target}%</span></span></div><Bar value={b.actual} mark={b.target} color={CATEGORY_COLOR[b.key]} label={`${b.title}: ${b.actual}% والخطة ${b.target}%`} /></div>)}</div>
							</Panel>
							<Panel title="المصروف">
								<div className="mb-1.5 flex justify-between text-[13px]"><span>الشهر ده</span><span><b>{usd(h.spending.month)}</b> <span className="text-[var(--cs-soft)]">من {usd(h.spending.monthlyUsd)}</span></span></div>
								<Bar value={h.spending.month} max={h.spending.monthlyUsd} color={h.spending.blocked ? '#a8362b' : undefined} label="مصروف الشهر" />
								<p className="mt-2 text-[13px] text-[var(--cs-soft)]">النهارده {usd(h.spending.today)} من {usd(h.spending.dailyUsd)}</p>
								{h.spending.blocked && <Note tone="danger" className="mt-2">الحد خلص، فالخدمات المدفوعة واقفة.</Note>}
							</Panel>
							{log.data?.length > 0 && (
								<Panel title="آخر التنبيهات" hint={log.data[0].status === 'demo' ? 'تليجرام مش متوصل، فبتتسجل هنا بس.' : undefined}>
									<ul className="max-h-64 space-y-3 overflow-auto text-[13px] leading-6">{log.data.slice(0, 8).map(n => <li key={n.id}><span className="whitespace-pre-line break-words">{n.body}</span><time className="block text-xs text-[var(--cs-soft)]">{dateTime(n.created_at)}</time></li>)}</ul>
								</Panel>
							)}
						</div>
					</div>
				</>
			)}
		</Load>
	);
}

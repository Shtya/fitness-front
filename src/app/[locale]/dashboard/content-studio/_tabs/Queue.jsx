'use client';

import { useEffect, useState } from 'react';
import { ArrowDown, ArrowRight, ArrowUp, Plus } from 'lucide-react';
import { useAct, useCs } from '../_lib/api';
import { addDays, clock, dayName, PLATFORMS } from '../_lib/constants';
import { Btn, Field, IconBtn, Input, Load, Note, Panel, Tag } from '../_components/ui';

const SAY = { sending: ['بينزل دلوقتي', 'info'], remote: ['عند Buffer', 'info'], unknown: ['محتاج تتأكد', 'danger'], failed: ['فشل', 'danger'], published: ['نزل', 'ok'] };

function Item({ i, open, up, down, busy }) {
	return (
		<li className="flex items-center gap-2 py-2.5">
			<button type="button" onClick={() => open(i.ideaId)} className="min-w-0 flex-1 rounded-lg text-start">
				<b dir="auto" className="block truncate text-[15px]">{i.title}</b>
				<span className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-[var(--cs-soft)]">{i.posts.map(p => <span key={p.id} className="inline-flex items-center gap-1.5">{PLATFORMS[p.platform]} <b className="font-semibold tabular-nums text-[var(--cs-ink)]">{clock(p.local)}</b>{SAY[p.status] ? <Tag tone={SAY[p.status][1]}>{SAY[p.status][0]}</Tag> : p.due ? <Tag tone="warn">نزّله دلوقتي</Tag> : p.mode === 'manual' ? 'بإيدك' : ''}</span>)}</span>
			</button>
			{up !== undefined && <span className="flex"><IconBtn label={`قدّم ${i.title}`} icon={ArrowUp} disabled={!up || busy} onClick={up || undefined} /><IconBtn label={`أخّر ${i.title}`} icon={ArrowDown} disabled={!down || busy} onClick={down || undefined} /></span>}
		</li>
	);
}

/** How many a day and at what hour: the queue follows these. */
function Times({ q }) {
	const [v, set] = useState({ perDay: q.perDay, times: q.times });
	const text = JSON.stringify([q.perDay, q.times]);
	useEffect(() => { const [perDay, times] = JSON.parse(text); set({ perDay, times }); }, [text]);
	const act = useAct();
	const dirty = JSON.stringify([Number(v.perDay), v.times]) !== text;
	return (
		<Panel title="مواعيد النشر" hint="اللي هيتضاف بعد كده بيمشي عليها. اللي أخد ميعاد بيفضل زي ما هو.">
			<form className="grid grid-cols-2 gap-3 sm:grid-cols-4" onSubmit={e => { e.preventDefault(); act.mutate({ method: 'put', path: 'settings/plan', body: { perDay: Number(v.perDay), times: v.times }, ok: 'اتحفظت' }); }}>
				<Field label="كام فيديو في اليوم">{id => <Input id={id} type="number" min={0.1} max={5} step={0.1} required value={v.perDay} onChange={e => set({ ...v, perDay: e.target.value })} />}</Field>
				{Object.entries(PLATFORMS).map(([k, t]) => <Field key={k} label={t}>{id => <Input id={id} type="time" required value={v.times[k]} onChange={e => set({ ...v, times: { ...v.times, [k]: e.target.value } })} />}</Field>)}
				{dirty && <div className="col-span-full"><Btn kind="main" type="submit" busy={act.isPending}>احفظ المواعيد</Btn></div>}
			</form>
		</Panel>
	);
}

export default function Queue({ open, go, back }) {
	const q = useCs('queue', { refetchInterval: 30_000 });
	const act = useAct();
	return (
		<Load q={q}>{d => {
			const now = d.items.filter(i => i.posts.some(p => p.due || ['unknown', 'failed'].includes(p.status)));
			const next = d.items.filter(i => !now.includes(i) && i.posts.some(p => p.status !== 'published'));
			const past = d.items.filter(i => !now.includes(i) && !next.includes(i)).reverse();
			const can = next.filter(i => i.movable && i.day >= d.today);
			const swap = (a, b) => { const ids = can.map(i => i.ideaId); [ids[a], ids[b]] = [ids[b], ids[a]]; act.mutate({ path: 'queue/order', body: { ideaIds: ids } }); };
			const last = next.length ? next[next.length - 1].day : d.today;
			const end = [last, addDays(d.today, 6)].sort()[1];
			const days = [];
			for (let x = d.today; x <= end && days.length < 60; x = addDays(x, 1)) days.push(x);
			const ready = d.ready.filter(r => r.stage === 'approved');
			return (
				<>
					<header className="flex items-start gap-1"><IconBtn label="رجوع" icon={ArrowRight} onClick={back} className="-ms-2 lg:hidden" /><div><h2 className="text-2xl font-extrabold leading-snug">دور النشر</h2><p className="mt-1 text-sm leading-7 text-[var(--cs-soft)]">جهّز كام فيديو مرة واحدة، وكل يوم بينزل واحد في ميعاده.</p></div></header>
					{!d.live && <Note tone="gold" action={<Btn small onClick={() => go('settings')}>وصّل حساباتك</Btn>}>مفيش حساب متوصل، فكل بوست هيستنى تنزله بإيدك في ميعاده.</Note>}
					{now.length > 0 && <Panel title="محتاج منك حاجة"><ul className="divide-y divide-[var(--cs-line)]">{now.map(i => <Item key={i.ideaId} i={i} open={open} />)}</ul></Panel>}
					{ready.length > 0 && <Panel title="جاهز ومالوش ميعاد" hint="افتحه واختار «في الدور»."><ul className="divide-y divide-[var(--cs-line)]">{ready.map(r => <li key={r.id} className="flex items-center gap-3 py-2"><b dir="auto" className="min-w-0 flex-1 truncate text-start text-[15px]">{r.title}</b><Btn small onClick={() => open(r.id)}>حدد ميعاده</Btn></li>)}</ul></Panel>}
					<Panel title="الأيام الجاية" actions={<Btn small icon={Plus} onClick={() => go('new')}>محتوى جديد</Btn>}>
						<ol className="cs-days">{days.map(day => {
							const items = next.filter(i => i.day === day);
							return (
								<li key={day}><h3>{day === d.today ? 'النهارده' : day === addDays(d.today, 1) ? 'بكرة' : dayName(day)}</h3>
									{items.length ? <ul className="min-w-0 flex-1">{items.map(i => { const n = can.indexOf(i); return <Item key={i.ideaId} i={i} open={open} busy={act.isPending} up={n > 0 ? () => swap(n, n - 1) : can.length > 1 && n >= 0 ? null : undefined} down={n >= 0 && n < can.length - 1 ? () => swap(n, n + 1) : null} />; })}</ul> : <p className="py-3 text-sm text-[var(--cs-soft)]">فاضي</p>}
								</li>
							);
						})}</ol>
					</Panel>
					<Times q={d} />
					{past.length > 0 && <Panel title="نزل آخر 3 أيام"><ul className="divide-y divide-[var(--cs-line)]">{past.map(i => <Item key={i.ideaId} i={i} open={open} />)}</ul></Panel>}
				</>
			);
		}}</Load>
	);
}

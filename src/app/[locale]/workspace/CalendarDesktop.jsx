'use client';

import { CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, LayoutGrid, Plus, Settings } from 'lucide-react';

import { IntakeHero } from '@/components/pages/dashboard/intake/IntakeChrome';
import { cn } from '@/lib/utils';

const CHIPS = 3;

/** ISO week number of a date. */
function weekNumber(date) {
	const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
	d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7));
	return Math.ceil(((d - Date.UTC(d.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
}

const byTime = (a, b) => (a.startTime || '99').localeCompare(b.startTime || '99');

function DayCell({ c, date }) {
	const ds = c.getDateString(date);
	const items = c.visibleItems(date);
	const isToday = ds === c.todayStr;
	const isSelected = ds === c.getDateString(c.day);
	const weekend = c.settings.highlightWeekend && c.isWeekend(date);
	return (
		<button
			type='button'
			onClick={() => c.setSelectedDate(date)}
			aria-pressed={isSelected}
			aria-current={isToday ? 'date' : undefined}
			aria-label={`${c.dayNames[date.getDay()]} ${date.getDate()} ${c.monthNames[date.getMonth()]}${items.length ? `, ${items.length} ${c.t('events')}` : ''}`}
			className={cn(
				'flex min-h-[104px] min-w-0 flex-col gap-1 border-e border-t border-(--gm-line) p-1.5 text-start align-top transition-colors last:border-e-0',
				isSelected
					? 'bg-[color-mix(in_srgb,var(--color-primary-500)_11%,transparent)] shadow-[inset_0_0_0_1.5px_var(--color-primary-500)]'
					: cn('hover:bg-[color-mix(in_srgb,var(--color-primary-500)_6%,transparent)]', weekend && 'bg-[color-mix(in_srgb,var(--gm-ink)_3%,transparent)]'),
			)}
		>
			<span className={cn('grid size-7 shrink-0 place-items-center rounded-full font-en text-[12.5px] font-bold tabular-nums', isToday ? 'bg-(--color-primary-600) text-white' : weekend ? 'gm-muted' : 'gm-ink')}>{date.getDate()}</span>
			{items.slice(0, CHIPS).map(item => {
				const { hex } = c.typeColor(item);
				const done = c.isDone(item, date);
				return (
					<span key={item.id} className={cn('flex w-full min-w-0 items-center gap-1 rounded-[6px] px-1.5 py-[3px] text-[11px] font-semibold gm-ink', done && 'opacity-55')} style={{ background: `color-mix(in srgb, ${hex} 15%, transparent)` }}>
						{done ? <CheckCircle2 className='size-3 shrink-0' style={{ color: hex }} aria-hidden /> : <span className='size-1.5 shrink-0 rounded-full' style={{ background: hex }} aria-hidden />}
						<span dir='auto' className={cn('min-w-0 flex-1 truncate', done && 'line-through')}>{item.title}</span>
					</span>
				);
			})}
			{items.length > CHIPS ? <span className='px-1.5 text-[11px] font-semibold gm-muted'>+{items.length - CHIPS} {c.t('more')}</span> : null}
		</button>
	);
}

function DayPanel({ c }) {
	const { t, day } = c;
	const items = [...c.visibleItems(day)].sort(byTime);
	const done = items.filter(i => c.isDone(i, day)).length;
	const ds = c.getDateString(day);
	return (
		<section className='gm-panel p-4!' aria-live='polite'>
			<div className='flex items-start justify-between gap-3'>
				<div className='min-w-0'>
					<p className='text-[12px] font-semibold gm-muted'>{c.dayNames[day.getDay()]}{ds === c.todayStr ? ` · ${t('today')}` : ''}</p>
					<h2 className='mt-0.5 text-[18px] font-bold gm-ink'>{day.getDate()} {c.monthNames[day.getMonth()]}</h2>
				</div>
				{items.length ? (
					<p className='shrink-0 rounded-full bg-[color-mix(in_srgb,var(--color-primary-500)_12%,transparent)] px-2.5 py-1 text-[11.5px] font-semibold text-(--color-primary-600)'>
						<bdi dir='ltr' className='font-en tabular-nums'>{done}/{items.length}</bdi> {t('completed')}
					</p>
				) : null}
			</div>
			<button type='button' onClick={() => c.openAddPanel(ds)} className='rs-btn mt-3 w-full justify-center'>
				<Plus className='size-4' aria-hidden />
				{t('addToThisDay')}
			</button>
			{items.length ? (
				<div className='mt-3 flex flex-col gap-2'>{items.map(item => c.renderItem(item, day, ds))}</div>
			) : (
				<div className='px-4 py-10 text-center'>
					<span className='mx-auto grid size-12 place-items-center rounded-[14px] bg-[color-mix(in_srgb,var(--color-primary-500)_12%,transparent)] text-(--color-primary-600)'><CalendarDays className='size-5' /></span>
					<p className='mt-3 text-[13.5px] font-bold gm-ink'>{t('noTasksTitle')}</p>
					<p className='mt-1 text-[12px] gm-muted'>{t('noTasksSubtitle')}</p>
				</div>
			)}
		</section>
	);
}

/** The calendar on a web screen: the month with its events, and the picked day beside it. Data and saving arrive in `c`. */
export default function CalendarDesktop({ c }) {
	const { t, isRTL, currentDate, settings, weeks } = c;
	const Prev = isRTL ? ChevronRight : ChevronLeft;
	const Next = isRTL ? ChevronLeft : ChevronRight;
	const move = n => c.setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + n, 1));

	const perDay = weeks.flat().filter(Boolean).map(d => c.visibleItems(d).length);
	const total = perDay.reduce((a, b) => a + b, 0);
	const cols = settings.showWeekNumbers ? 'grid-cols-[36px_repeat(7,minmax(0,1fr))]' : 'grid-cols-7';

	return (
		<div className='cal-wrap gm-surface rs-scope app-stack pb-10'>
			<IntakeHero
				icon={CalendarDays}
				title={t('appName')}
				subtitle={`${total} ${t('events')} · ${perDay.filter(Boolean).length} ${t('activeDays')}`}
				extra={(
					<div className='flex flex-wrap items-center gap-2'>
						<button type='button' className='rs-btn' onClick={c.openTypes}><LayoutGrid className='size-4' aria-hidden />{t('manageTypes')}</button>
						<button type='button' className='rs-btn' onClick={c.openSettings}><Settings className='size-4' aria-hidden />{t('settings')}</button>
						<button type='button' className='rs-cta h-10!' onClick={() => c.openAddPanel(c.getDateString(c.day))}><Plus className='size-4' aria-hidden />{t('add')}</button>
					</div>
				)}
			/>

			<div className='grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_340px]'>
				<section className='gm-panel overflow-hidden'>
					<div className='flex flex-wrap items-center gap-3 p-4'>
						<div className='flex items-center gap-2'>
							<button type='button' className='rs-btn px-2.5!' onClick={() => move(-1)} aria-label={c.monthNames[(currentDate.getMonth() + 11) % 12]}><Prev className='size-4' /></button>
							<button type='button' className='rs-btn px-2.5!' onClick={() => move(1)} aria-label={c.monthNames[(currentDate.getMonth() + 1) % 12]}><Next className='size-4' /></button>
							<button type='button' className='rs-btn' onClick={() => { c.setCurrentDate(new Date()); c.setSelectedDate(null); }}>{t('today')}</button>
							<h2 className='ms-1 whitespace-nowrap text-[18px] font-bold gm-ink'>{c.monthNames[currentDate.getMonth()]} <bdi className='font-en'>{currentDate.getFullYear()}</bdi></h2>
						</div>
						<div className='rs-seg ms-auto max-w-full overflow-x-auto' role='group' aria-label={t('filter')}>
							{c.eventTypes.map(type => {
								const on = c.selectedType === type.id;
								return (
									<button key={type.id} type='button' aria-pressed={on} onClick={() => c.setSelectedType(type.id)} className={cn('rs-seg__btn shrink-0', on && 'is-on')}>
										{on ? <span className='rs-seg__pill' /> : null}
										{type.id === 'all' ? null : <span className='size-1.5 rounded-full' style={{ background: c.hexOf(type) }} aria-hidden />}
										{c.getTypeLabel(type)}
									</button>
								);
							})}
						</div>
					</div>

					<div className={cn('grid border-t border-(--gm-line)', cols)}>
						{settings.showWeekNumbers ? <span /> : null}
						{c.adjustedDayNames.map(name => <span key={name} className='truncate px-2 py-2.5 text-[12px] font-semibold gm-muted'>{name}</span>)}
					</div>
					{weeks.map((week, wi) => (
						<div key={wi} className={cn('grid', cols)}>
							{settings.showWeekNumbers ? <span className='grid place-items-center border-e border-t border-(--gm-line) font-en text-[11px] font-semibold tabular-nums gm-muted'>{weekNumber(week.filter(Boolean).pop())}</span> : null}
							{week.map((date, di) => (date
								? <DayCell key={di} c={c} date={date} />
								: <span key={di} className='border-e border-t border-(--gm-line) bg-[color-mix(in_srgb,var(--gm-ink)_2%,transparent)] last:border-e-0' />))}
						</div>
					))}
				</section>

				<DayPanel c={c} />
			</div>
		</div>
	);
}

'use client';

import { useTranslations } from 'next-intl';
import { ClipboardList, Dumbbell } from 'lucide-react';
import { Link, usePathname } from '@/i18n/navigation';

/**
 * Shared chrome for /dashboard/workouts and its /plans sub-route: one slim command bar with
 * a switch between the exercise library and the training plans, so both halves of the
 * workout studio are one click apart, plus the page's main action.
 */
export function WorkoutsHeader({ icon: Icon = Dumbbell, title, subtitle, ctaLabel, onCta }) {
	const tw = useTranslations('workouts');
	const tp = useTranslations('workoutPlans');
	const pathname = usePathname() || '';
	const onPlans = /\/dashboard\/workouts\/plans/.test(pathname);
	const views = [
		{ href: '/dashboard/workouts', label: tw('descriptions.exercises'), icon: Dumbbell, on: !onPlans },
		{ href: '/dashboard/workouts/plans', label: tp('plans.header.title'), icon: ClipboardList, on: onPlans },
	];

	return (
		<header className='wk-cmd'>
			<div className='wk-cmd__id'>
				<span className='wk-cmd__mark' aria-hidden>
					<Icon strokeWidth={1.9} />
				</span>
				<div className='min-w-0'>
					<h1 className='wk-cmd__title'>{title}</h1>
					{subtitle ? <p className='wk-cmd__sub'>{subtitle}</p> : null}
				</div>
			</div>
			<nav className='wk-views' aria-label={tw('descriptions.exercises') + ' / ' + tp('plans.header.title')}>
				{views.map(v => {
					const VIcon = v.icon;
					return (
						<Link key={v.href} href={v.href} className='wk-views__item' aria-current={v.on ? 'page' : undefined} data-on={v.on || undefined}>
							<VIcon className='size-4' strokeWidth={2} aria-hidden />
							<span>{v.label}</span>
						</Link>
					);
				})}
			</nav>
			{onCta ? (
				<button type='button' className='wk-cta' onClick={onCta}>
					{ctaLabel}
				</button>
			) : null}
		</header>
	);
}

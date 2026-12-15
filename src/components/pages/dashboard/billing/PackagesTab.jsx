'use client';

import { useState } from 'react';
import { Check, FileText, Package, PencilLine, Plus, Sparkles, Trash2, Users } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { formatMoney, planLength } from './billing-utils';
import PriceListDialog from './PriceListDialog';

function PlanCard({ plan, canManage, onEdit, onDelete, t }) {
	const { unit, count } = planLength(plan);
	const perMonth = unit === 'months' && count > 1 ? Number(plan.price) / count : null;
	const hot = plan.isPopular;
	return (
		<article
			className={`gm-panel relative flex flex-col p-5 ${hot ? 'ring-2 ring-(--color-primary-500)' : ''}`}
		>
			{hot ? (
				<span className='absolute -top-2.5 start-5 inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold text-white' style={{ background: 'linear-gradient(135deg, var(--color-gradient-from), var(--color-gradient-to))' }}>
					<Sparkles className='size-3' aria-hidden />
					{t('packages.popular')}
				</span>
			) : null}
			<div className='flex items-start justify-between gap-2'>
				<div className='min-w-0'>
					<h3 dir='auto' className='truncate text-[15.5px] font-extrabold gm-ink'>{plan.name}</h3>
					{plan.description ? <p dir='auto' className='mt-0.5 line-clamp-2 text-[12px] leading-relaxed gm-muted'>{plan.description}</p> : null}
				</div>
				{canManage ? (
					<div className='flex shrink-0 gap-1'>
						<button type='button' onClick={() => onEdit(plan)} className='grid size-8 place-items-center rounded-[10px] border border-(--gm-line) gm-ink-soft transition-colors hover:border-(--color-primary-400) hover:text-(--color-primary-600)' aria-label={`${t('actions.edit')} ${plan.name}`} title={t('actions.edit')}>
							<PencilLine className='size-3.5' />
						</button>
						<button type='button' onClick={() => onDelete(plan)} className='grid size-8 place-items-center rounded-[10px] border border-(--gm-line) gm-ink-soft transition-colors hover:border-rose-300 hover:text-rose-600' aria-label={`${t('actions.delete')} ${plan.name}`} title={t('actions.delete')}>
							<Trash2 className='size-3.5' />
						</button>
					</div>
				) : null}
			</div>

			<div className='mt-4 flex items-end gap-1.5'>
				<span dir='ltr' className='font-en text-[28px] font-black leading-none tabular-nums text-(--color-primary-700) dark:text-(--color-primary-300)'>{formatMoney(plan.price)}</span>
				<span className='pb-0.5 text-[12px] font-bold gm-muted'>{t('currency')}</span>
			</div>
			<p className='mt-1 text-[12px] font-semibold gm-muted'>
				{t(unit === 'days' ? 'packages.days' : 'packages.months', { count })}
				{perMonth ? <> · <span dir='ltr' className='font-en'>{formatMoney(Math.round(perMonth))}</span> {t('packages.perMonth', { currency: t('currency') })}</> : null}
			</p>

			{plan.features?.length ? (
				<ul className='mt-4 space-y-1.5 border-t border-(--gm-line) pt-3.5'>
					{plan.features.map(f => (
						<li key={f} className='flex items-start gap-2 text-[12.5px] leading-snug gm-ink-soft'>
							<Check className='mt-0.5 size-3.5 shrink-0 text-(--color-primary-600)' strokeWidth={3} aria-hidden />
							<span dir='auto'>{f}</span>
						</li>
					))}
				</ul>
			) : null}

			<p className='mt-auto flex items-center gap-1.5 pt-4 text-[12px] font-semibold gm-muted'>
				<Users className='size-3.5' aria-hidden />
				{t('packages.activeClients', { count: plan.activeClients ?? 0 })}
			</p>
		</article>
	);
}

export default function PackagesTab({ plans, loading, canManage, onAdd, onEdit, onDelete }) {
	const t = useTranslations('billing');
	const [sheetOpen, setSheetOpen] = useState(false);

	return (
		<div className='space-y-4'>
			<div className='flex flex-wrap items-center justify-between gap-3'>
				<p className='max-w-xl text-[12.5px] gm-muted'>{t('packages.hint')}</p>
				<div className='flex flex-wrap gap-2'>
					<button type='button' className='rs-btn' onClick={() => setSheetOpen(true)} disabled={!plans.length}>
						<FileText className='size-4' aria-hidden />
						{t('priceList.open')}
					</button>
					{canManage ? (
						<button type='button' className='rs-cta' onClick={onAdd}>
							<Plus className='size-4' aria-hidden />
							{t('actions.addPackage')}
						</button>
					) : null}
				</div>
			</div>

			{loading && !plans.length ? (
				<div className='grid gap-4 sm:grid-cols-2 xl:grid-cols-4' aria-busy='true'>
					{[0, 1, 2, 3].map(i => <div key={i} className='gm-panel h-64 animate-pulse' />)}
				</div>
			) : plans.length ? (
				<div className='grid gap-4 pt-1 sm:grid-cols-2 xl:grid-cols-4'>
					{plans.map(plan => <PlanCard key={plan.id} plan={plan} canManage={canManage} onEdit={onEdit} onDelete={onDelete} t={t} />)}
				</div>
			) : (
				<div className='gm-panel flex flex-col items-center px-6 py-12 text-center'>
					<span className='grid size-12 place-items-center rounded-2xl bg-[color-mix(in_srgb,var(--color-primary-500)_12%,transparent)] text-(--color-primary-600)'>
						<Package className='size-5' />
					</span>
					<p className='mt-3 text-[14px] font-bold gm-ink'>{t('packages.emptyTitle')}</p>
					<p className='mt-1 max-w-sm text-[12.5px] gm-muted'>{t('packages.emptyStart')}</p>
				</div>
			)}

			<PriceListDialog open={sheetOpen} onClose={() => setSheetOpen(false)} plans={plans} />
		</div>
	);
}

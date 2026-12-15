'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
	BarChart3, Calculator, Check, Dumbbell, Flame, Info, Loader2, Minus, Plus, RotateCcw, Save, Scale, Search, Target, Trash2,
	TrendingUp, User, UtensilsCrossed, X, Zap,
} from 'lucide-react';

import FloatingInput from '@/components/atoms/FloatingInput';
import FloatingSelect from '@/components/atoms/FloatingSelect';
import { GmSection, NUMBER_INPUT } from '@/components/atoms/GmFormParts';
import { IntakeHero } from '@/components/pages/dashboard/intake/IntakeChrome';

const MACRO_COLORS = { protein: 'var(--color-primary-500)', carbs: '#f59e0b', fat: '#ec4899' };
const num = v => new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(Number(v) || 0);

function Stat({ icon: Icon, label, value, unit }) {
	return (
		<div className='gm-answer px-3.5! py-3!'>
			<p className='flex items-center gap-1.5 text-[11.5px] font-semibold gm-muted'>
				<Icon className='size-3.5' aria-hidden />
				{label}
			</p>
			<p className='mt-1.5 flex items-baseline gap-1 font-en text-[19px] font-bold tabular-nums gm-ink'>
				<bdi dir='ltr'>{value}</bdi>
				{unit ? <span className='text-[11.5px] font-semibold gm-muted'>{unit}</span> : null}
			</p>
		</div>
	);
}

/** One macro: how much, its share of the calories and a bar. `goal` turns the bar into progress towards that goal. */
function MacroRow({ label, grams, goal, share, color }) {
	const pct = goal > 0 ? (grams / goal) * 100 : share;
	return (
		<div>
			<div className='flex items-baseline justify-between gap-3'>
				<span className='flex items-center gap-2 text-[12.5px] font-semibold gm-ink-soft'>
					<span className='size-2 rounded-full' style={{ background: color }} aria-hidden />
					{label}
				</span>
				<span dir='ltr' className='font-en text-[13px] font-bold tabular-nums gm-ink'>
					{num(grams)}g
					<span className='ms-1.5 text-[11.5px] font-semibold gm-muted'>{goal > 0 ? `/ ${num(goal)}g` : `${Math.round(share)}%`}</span>
				</span>
			</div>
			<div className='mt-1.5 h-2 overflow-hidden rounded-full' style={{ background: 'color-mix(in srgb, var(--color-primary-200) 45%, transparent)' }}>
				<span className='block h-full rounded-full transition-[width] duration-300' style={{ width: `${Math.min(100, Math.max(0, pct))}%`, background: color }} />
			</div>
		</div>
	);
}

function FoodPicker({ c }) {
	const { t, mergedFoods, displayName, foodSearch, onFoodSearch, onPickFood } = c;
	const boxRef = useRef(null);
	const [open, setOpen] = useState(false);
	const [active, setActive] = useState(0);
	const q = foodSearch.trim().toLowerCase();
	const picked = Boolean(c.selectedFood);

	const results = useMemo(() => (q && !picked
		? mergedFoods.filter(f => `${f.name || ''} ${f.name_en || ''}`.toLowerCase().includes(q)).slice(0, 40)
		: []), [q, picked, mergedFoods]);

	useEffect(() => { setActive(0); }, [q]);
	useEffect(() => {
		if (!open) return undefined;
		const away = e => { if (!boxRef.current?.contains(e.target)) setOpen(false); };
		document.addEventListener('mousedown', away);
		return () => document.removeEventListener('mousedown', away);
	}, [open]);

	const choose = food => { onPickFood(food); setOpen(false); };
	const onKeyDown = e => {
		if (e.key === 'Escape') setOpen(false);
		if (!results.length) return;
		if (e.key === 'ArrowDown') { e.preventDefault(); setActive(i => Math.min(results.length - 1, i + 1)); }
		if (e.key === 'ArrowUp') { e.preventDefault(); setActive(i => Math.max(0, i - 1)); }
		if (e.key === 'Enter') { e.preventDefault(); choose(results[active]); }
	};

	return (
		<div ref={boxRef} className='relative min-w-0 flex-1' onKeyDown={onKeyDown} onFocus={() => setOpen(true)}>
			<FloatingInput
				label={t('labels.searchFood')}
				icon={<Search className='size-4' />}
				value={foodSearch}
				onChange={v => { onFoodSearch(v); setOpen(true); }}
				autoComplete='off'
			/>
			{open && q && !picked ? (
				<div className='gm-float absolute inset-x-0 top-[calc(100%+6px)] z-30 max-h-72 overflow-y-auto p-1.5!'>
					{results.length ? results.map((f, i) => (
						<button
							key={f.id}
							type='button'
							onMouseEnter={() => setActive(i)}
							onClick={() => choose(f)}
							className={`flex w-full items-center justify-between gap-3 rounded-[10px] px-3 py-2 text-start ${i === active ? 'bg-[color-mix(in_srgb,var(--color-primary-100)_60%,transparent)]' : ''}`}
						>
							<span dir='auto' className='min-w-0 truncate text-[13px] font-semibold gm-ink'>{displayName(f)}</span>
							<span dir='ltr' className='shrink-0 font-en text-[11.5px] tabular-nums gm-muted'>{f.per}{f.unit === 'piece' ? ' pc' : f.unit} · {f.kcal} kcal</span>
						</button>
					)) : <p className='px-3 py-4 text-center text-[12.5px] gm-muted'>{t('web.noResults')}</p>}
				</div>
			) : null}
		</div>
	);
}

function MealTable({ c }) {
	const { t, isEn, mealRows, displayName, updateQty, removeItem } = c;
	const head = 'px-3 py-2.5 text-start text-[11.5px] font-semibold gm-muted';
	const cell = 'px-3 py-2.5 font-en text-[13px] tabular-nums gm-ink-soft';
	return (
		<div className='overflow-x-auto rounded-[14px] border border-(--gm-line)'>
			<table className='w-full min-w-[620px] border-collapse'>
				<thead style={{ background: 'color-mix(in srgb, var(--gm-ink) 5%, transparent)' }}>
					<tr>
						<th className={head}>{t('labels.item')}</th>
						<th className={head}>{t('labels.qty')}</th>
						<th className={head}>{t('labels.kcal')}</th>
						<th className={head}>{t('labels.protein')}</th>
						<th className={head}>{t('labels.carbs')}</th>
						<th className={head}>{t('labels.fat')}</th>
						<th className='w-12' />
					</tr>
				</thead>
				<tbody>
					{mealRows.map(({ food, qty, kcal, p, c: carbs, f }) => {
						const step = food.unit === 'piece' ? 1 : 10;
						const unit = food.unit === 'piece' ? (isEn ? 'pcs' : 'قطعة') : food.unit;
						return (
							<tr key={food.id} className='border-t border-(--gm-line)'>
								<td className='px-3 py-2.5'><span dir='auto' className='text-[13px] font-semibold gm-ink'>{displayName(food)}</span></td>
								<td className='px-3 py-2.5'>
									<div className='inline-flex items-center rounded-[10px] border border-(--gm-line)'>
										<button type='button' aria-label={t('web.less')} onClick={() => updateQty(food.id, Math.max(0, qty - step))} className='grid size-8 place-items-center gm-ink-soft hover:text-(--color-primary-600)'><Minus className='size-3.5' /></button>
										<input
											type='number'
											min='0'
											aria-label={t('labels.qty')}
											value={qty}
											onChange={e => updateQty(food.id, e.target.value)}
											className={`h-8 w-14 bg-transparent text-center font-en text-[13px] font-bold tabular-nums gm-ink outline-none ${NUMBER_INPUT}`}
										/>
										<button type='button' aria-label={t('web.more')} onClick={() => updateQty(food.id, qty + step)} className='grid size-8 place-items-center gm-ink-soft hover:text-(--color-primary-600)'><Plus className='size-3.5' /></button>
									</div>
									<span className='ms-2 text-[11.5px] gm-muted'>{unit}</span>
								</td>
								<td className={`${cell} font-bold`}>{num(kcal)}</td>
								<td className={cell}>{num(p)}</td>
								<td className={cell}>{num(carbs)}</td>
								<td className={cell}>{num(f)}</td>
								<td className='pe-2'>
									<button type='button' aria-label={t('actions.remove')} title={t('actions.remove')} onClick={() => removeItem(food.id)} className='grid size-8 place-items-center rounded-[9px] gm-muted hover:bg-[color-mix(in_srgb,var(--gm-danger)_10%,transparent)] hover:text-(--gm-danger)'>
										<Trash2 className='size-4' />
									</button>
								</td>
							</tr>
						);
					})}
				</tbody>
			</table>
		</div>
	);
}

/** The calculator on a web screen. All numbers and saving live in page.jsx and arrive in `c`. */
export default function CalculatorDesktop({ c }) {
	const { t, showSummary, isGenerating, mealRows, mealTotals } = c;

	useEffect(() => {
		document.documentElement.dataset.gmUsers = '1';
		return () => { delete document.documentElement.dataset.gmUsers; };
	}, []);

	const pCal = c.proteinG * 4;
	const cCal = c.carbsG * 4;
	const fCal = c.fatG * 9;
	const allCal = pCal + cCal + fCal || 1;
	const goal = showSummary ? c.targetCalories : 0;
	const left = Math.round(goal - mealTotals.kcal);

	return (
		<div className='gm-surface rs-scope app-stack pb-16'>
			<IntakeHero
				icon={Calculator}
				title={t('header.title')}
				subtitle={t('phone.bodyDataSub')}
				extra={(
					<button type='button' onClick={c.resetAll} className='gm-btn-ghost gm-btn-compact inline-flex shrink-0 items-center gap-1.5'>
						<RotateCcw className='size-4' aria-hidden />
						{t('actions.reset')}
					</button>
				)}
			/>

			<div className='grid items-start gap-4 lg:grid-cols-[minmax(320px,400px)_minmax(0,1fr)]'>
				<form className='contents' onSubmit={e => { e.preventDefault(); c.generateSummary(); }}>
					<GmSection icon={Scale} title={t('phone.bodyData')} className='gm-panel p-4! sm:p-5!'>
						<div className='space-y-4'>
							<div role='radiogroup' aria-label={t('labels.sex')} className='grid grid-cols-2 gap-2'>
								{c.sexOptions.map(o => {
									const on = c.sex === o.id;
									return (
										<button
											key={o.id}
											type='button'
											role='radio'
											aria-checked={on}
											onClick={() => c.setSex(o.id)}
											className={`flex h-11 items-center justify-center gap-2 rounded-[11px] border text-[13px] font-bold transition-colors ${on ? 'border-transparent bg-linear-to-r from-(--color-gradient-from) to-(--color-gradient-to) text-white!' : 'border-(--gm-line) gm-muted hover:border-(--color-primary-300)'}`}
										>
											<User className='size-4' aria-hidden />
											{o.label}
										</button>
									);
								})}
							</div>
							<div className='grid grid-cols-2 gap-3'>
								<FloatingInput type='number' inputMode='decimal' clearable={false} label={t('labels.ageYears')} value={c.age} onChange={c.setAge} />
								<FloatingInput type='number' inputMode='decimal' clearable={false} label={t('labels.heightCm')} value={c.height} onChange={c.setHeight} />
								<FloatingInput type='number' inputMode='decimal' clearable={false} label={t('labels.weightKg')} value={c.weight} onChange={c.setWeight} />
								<FloatingInput type='number' inputMode='decimal' clearable={false} label={t('phone.bodyFat')} value={c.bodyFat} onChange={c.setBodyFat} />
							</div>
							<FloatingSelect label={t('labels.activity')} icon={<Dumbbell className='size-4' />} options={c.activityOptions} value={c.activity} onChange={v => c.setActivity(v || '')} />
							<FloatingSelect label={t('labels.goal')} icon={<Target className='size-4' />} options={c.goalOptions} value={c.goal} onChange={v => c.setGoal(v || '')} />
							{c.validationMsg ? (
								<p role='alert' className='flex items-start gap-2 rounded-[11px] border border-[color-mix(in_srgb,var(--gm-danger)_30%,transparent)] px-3 py-2.5 text-[12.5px] text-(--gm-danger)'>
									<Info className='mt-0.5 size-4 shrink-0' aria-hidden />
									{c.validationMsg}
								</p>
							) : null}
							<button type='submit' disabled={isGenerating} className='gm-btn-primary inline-flex h-11 w-full items-center justify-center gap-2 disabled:opacity-70'>
								{isGenerating ? <Loader2 className='size-4 animate-spin' /> : <Calculator className='size-4' />}
								{t('phone.calculate')}
							</button>
							<p className='text-[12px] leading-relaxed gm-muted'>{t('phone.tip')}</p>
						</div>
					</GmSection>
				</form>

				<GmSection
					icon={Flame}
					title={t('web.results')}
					className='gm-panel h-full p-4! sm:p-5!'
					action={showSummary ? (
						<button type='button' onClick={c.onSave} disabled={!c.targetCalories || c.saving} className='gm-btn-ghost gm-btn-compact inline-flex shrink-0 items-center gap-1.5 disabled:opacity-60'>
							{c.saving ? <Loader2 className='size-4 animate-spin' /> : c.calcSaved ? <Check className='size-4' /> : <Save className='size-4' />}
							{c.calcSaved ? t('web.saved') : t('phone.saveCalc')}
						</button>
					) : null}
				>
					{showSummary ? (
						<div className='space-y-5'>
							<div className='flex flex-wrap items-end justify-between gap-4 rounded-[16px] px-5 py-5 text-white' style={{ background: 'linear-gradient(135deg, var(--color-gradient-from), var(--color-gradient-to))' }}>
								<div>
									<p className='text-[12.5px] font-semibold text-white/80'>{t('phone.dailyTarget')}</p>
									<p dir='ltr' className='mt-1 text-start font-en text-[44px] font-black leading-none tabular-nums'>
										{num(Math.round(c.targetCalories))}
										<span className='ms-2 text-[15px] font-bold text-white/80'>kcal</span>
									</p>
								</div>
								<p className='text-[12.5px] font-semibold text-white/85'>{c.goalOptions.find(o => o.id === c.goal)?.label}</p>
							</div>
							<div className='grid grid-cols-2 gap-3 xl:grid-cols-4'>
								<Stat icon={Flame} label='BMR' value={num(Math.round(c.bmr))} unit='kcal' />
								<Stat icon={Zap} label='TDEE' value={num(Math.round(c.tdee))} unit='kcal' />
								<Stat icon={Scale} label={t('phone.leanMass')} value={c.bodyFatN ? num(c.leanMassKg) : '—'} unit={c.bodyFatN ? 'kg' : ''} />
								<Stat icon={TrendingUp} label={t('labels.monthlyChange')} value={<bdi dir='ltr'>{c.monthlyKg > 0 ? '+' : ''}{c.monthlyKg.toFixed(2)}</bdi>} unit='kg' />
							</div>
							<div>
								<p className='mb-3 flex items-center gap-2 text-[13px] font-bold gm-ink'><BarChart3 className='size-4' aria-hidden />{t('phone.macros')}</p>
								<div className='grid gap-4 sm:grid-cols-3'>
									<MacroRow label={t('labels.protein')} grams={Math.round(c.proteinG)} share={(pCal / allCal) * 100} color={MACRO_COLORS.protein} />
									<MacroRow label={t('labels.carbs')} grams={Math.round(c.carbsG)} share={(cCal / allCal) * 100} color={MACRO_COLORS.carbs} />
									<MacroRow label={t('labels.fat')} grams={Math.round(c.fatG)} share={(fCal / allCal) * 100} color={MACRO_COLORS.fat} />
								</div>
							</div>
						</div>
					) : (
						<div className='grid min-h-[320px] place-items-center text-center'>
							<div className='max-w-xs'>
								<span className='gm-plan__icon mx-auto size-12! rounded-[14px]!'><Flame className='size-5' /></span>
								<p className='mt-3 text-[14px] font-bold gm-ink'>{t('web.emptyTitle')}</p>
								<p className='mt-1 text-[12.5px] leading-relaxed gm-muted'>{t('web.emptyHint')}</p>
							</div>
						</div>
					)}
				</GmSection>
			</div>

			<GmSection
				icon={UtensilsCrossed}
				title={t('sections.foodCalc')}
				className='gm-panel p-4! sm:p-5!'
				action={mealRows.length ? (
					<button type='button' onClick={c.clearMeal} className='gm-btn-ghost gm-btn-compact inline-flex shrink-0 items-center gap-1.5'>
						<X className='size-4' aria-hidden />
						{t('phone.clearAll')}
					</button>
				) : null}
			>
				<form className='flex flex-wrap items-start gap-3' onSubmit={e => { e.preventDefault(); c.addItem(); }}>
					<FoodPicker c={c} />
					<FloatingInput type='number' inputMode='decimal' clearable={false} className='w-36!' label={c.qtyPlaceholder} value={c.qty} onChange={c.setQty} disabled={!c.selectedFood} />
					<button type='submit' disabled={!c.selectedFood || c.qtyN <= 0} className='gm-btn-primary inline-flex h-11 items-center gap-1.5 disabled:opacity-50'>
						<Plus className='size-4' aria-hidden />
						{t('phone.add')}
						{c.selectedFood && c.qtyN > 0 ? <span dir='ltr' className='font-en text-[12px] tabular-nums opacity-85'>({num(c.quickFoodTotals.kcal)} kcal)</span> : null}
					</button>
				</form>

				{mealRows.length ? (
					<div className='mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]'>
						<MealTable c={c} />
						<div className='space-y-4 rounded-[14px] border border-(--gm-line) p-4'>
							<div>
								<p className='text-[12px] font-semibold gm-muted'>{goal ? t('sections.mealVsTarget') : t('labels.total')}</p>
								<p dir='ltr' className='mt-1 text-start font-en text-[26px] font-black leading-none tabular-nums gm-ink'>
									{num(mealTotals.kcal)}
									<span className='ms-1.5 text-[12.5px] font-semibold gm-muted'>{goal ? `/ ${num(Math.round(goal))} kcal` : 'kcal'}</span>
								</p>
								{goal ? <p className='mt-1.5 text-[12px] font-semibold gm-muted'>{left >= 0 ? t('web.left', { n: num(left) }) : t('web.over', { n: num(-left) })}</p> : null}
							</div>
							{(() => {
								const total = mealTotals.p * 4 + mealTotals.c * 4 + mealTotals.f * 9 || 1;
								return [
									['protein', mealTotals.p, c.proteinG, 4],
									['carbs', mealTotals.c, c.carbsG, 4],
									['fat', mealTotals.f, c.fatG, 9],
								].map(([key, grams, target, perG]) => (
									<MacroRow key={key} label={t(`labels.${key}`)} grams={grams} goal={goal ? Math.round(target) : 0} share={(grams * perG / total) * 100} color={MACRO_COLORS[key]} />
								));
							})()}
						</div>
					</div>
				) : (
					<p className='mt-4 rounded-[14px] border border-dashed border-(--gm-line) py-8 text-center text-[12.5px] gm-muted'>{t('phone.noFoodsSub')}</p>
				)}
			</GmSection>
		</div>
	);
}

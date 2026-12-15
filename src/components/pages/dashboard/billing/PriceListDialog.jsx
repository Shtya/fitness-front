'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, FileDown, ImageDown, Loader2, Sparkles } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toJpeg, toPng } from 'html-to-image';

import { Modal } from '@/components/dashboard/ui/UI';
import { Notification } from '@/config/Notification';
import { useTenantTheme } from '@/lib/tenant/TenantThemeProvider';
import { formatMoney, planLength } from './billing-utils';
import { dataUrlToBytes, downloadBlob, jpegToPdf } from './pdf';

const SHEET_W = 760;

/** Months a package covers, or null for day-based ones. */
const monthsOf = plan => {
	const { unit, count } = planLength(plan);
	return unit === 'months' ? count : null;
};

/** Loads an image as a data URL so the export never trips over another origin; null when it cannot. */
async function inlineImage(src) {
	if (!src) return null;
	try {
		const res = await fetch(src, { mode: 'cors' });
		if (!res.ok) return null;
		const blob = await res.blob();
		return await new Promise(resolve => {
			const r = new FileReader();
			r.onload = () => resolve(r.result);
			r.onerror = () => resolve(null);
			r.readAsDataURL(blob);
		});
	} catch {
		return null;
	}
}

/** The printable price list: fixed light colours so the file looks the same from any theme. */
function PriceSheet({ sheetRef, plans, note, brand, logo, t, locale }) {
	const ar = locale === 'ar';
	const today = new Date().toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
	const cols = plans.length === 1 ? 1 : 2;
	return (
		<div
			ref={sheetRef}
			dir={ar ? 'rtl' : 'ltr'}
			style={{ width: SHEET_W, background: '#f6f8fc', color: '#0f172a', fontFamily: 'inherit' }}
			className='overflow-hidden'
		>
			<div className='relative overflow-hidden px-10 pb-12 pt-10 text-white' style={{ background: 'linear-gradient(135deg, var(--color-gradient-from), var(--color-primary-700), var(--color-gradient-via, var(--color-gradient-to)))' }}>
				<div className='pointer-events-none absolute -end-20 -top-24 size-72 rounded-full bg-white/10' />
				<div className='pointer-events-none absolute -bottom-28 start-1/3 size-64 rounded-full bg-white/[0.06]' />
				<div className='relative flex items-center justify-between gap-6'>
					<div className='flex min-w-0 items-center gap-4'>
						<span className='grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white shadow-lg'>
							{logo ? <img src={logo} alt='' className='size-12 object-contain' /> : <span className='text-2xl font-black' style={{ color: 'var(--color-primary-700)' }}>{(brand.name || 'S').slice(0, 1)}</span>}
						</span>
						<div className='min-w-0'>
							<p className='truncate text-[26px] font-black leading-tight'>{brand.name}</p>
							{brand.tagline ? <p className='mt-1 truncate text-[13px] font-medium text-white/80'>{brand.tagline}</p> : null}
						</div>
					</div>
					<div className='shrink-0 text-end'>
						<p className='text-[12px] font-semibold uppercase tracking-wider text-white/70'>{t('priceList.kicker')}</p>
						<p className='mt-1 text-[22px] font-extrabold'>{t('priceList.title')}</p>
						<p className='mt-1 text-[12px] text-white/75'>{today}</p>
					</div>
				</div>
			</div>

			<div className='-mt-6 grid gap-5 px-8' style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
				{plans.map(plan => {
					const months = monthsOf(plan);
					const { unit, count } = planLength(plan);
					const perMonth = months > 1 ? Number(plan.price) / months : null;
					const hot = plan.isPopular;
					return (
						<div
							key={plan.id}
							className='relative flex flex-col rounded-[22px] bg-white p-6'
							style={{
								border: hot ? '2px solid var(--color-primary-500)' : '1px solid #e2e8f0',
								boxShadow: hot ? '0 18px 40px color-mix(in srgb, var(--color-primary-600) 22%, transparent)' : '0 8px 24px rgba(15,23,42,0.06)',
							}}
						>
							{hot ? (
								<span className='absolute -top-3 start-6 inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-bold text-white' style={{ background: 'linear-gradient(135deg, var(--color-gradient-from), var(--color-gradient-to))' }}>
									<Sparkles size={12} />
									{t('packages.popular')}
								</span>
							) : null}
							<p dir='auto' className='text-[18px] font-extrabold'>{plan.name}</p>
							{plan.description ? <p dir='auto' className='mt-1 text-[12.5px] leading-relaxed text-slate-500'>{plan.description}</p> : null}
							<div className='mt-4 flex items-end gap-1.5'>
								<span dir='ltr' className='font-en text-[34px] font-black leading-none tabular-nums' style={{ color: 'var(--color-primary-700)' }}>{formatMoney(plan.price)}</span>
								<span className='pb-1 text-[13px] font-bold text-slate-500'>{t('currency')}</span>
							</div>
							<p className='mt-1.5 text-[12.5px] font-semibold text-slate-500'>
								{t(unit === 'days' ? 'packages.days' : 'packages.months', { count })}
								{perMonth ? <> · <span dir='ltr' className='font-en'>{formatMoney(Math.round(perMonth))}</span> {t('packages.perMonth', { currency: t('currency') })}</> : null}
							</p>
							{plan.features?.length ? (
								<ul className='mt-4 space-y-2 border-t border-slate-100 pt-4'>
									{plan.features.map(f => (
										<li key={f} className='flex items-start gap-2 text-[13px] leading-snug text-slate-700'>
											<span className='mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full' style={{ background: 'color-mix(in srgb, var(--color-primary-500) 14%, #fff)', color: 'var(--color-primary-700)' }}>
												<Check size={11} strokeWidth={3} />
											</span>
											<span dir='auto'>{f}</span>
										</li>
									))}
								</ul>
							) : null}
						</div>
					);
				})}
			</div>

			{note.trim() ? (
				<div dir='auto' className='mx-8 mt-6 whitespace-pre-line rounded-2xl border border-slate-200 bg-white px-5 py-4 text-[13px] leading-relaxed text-slate-600'>{note.trim()}</div>
			) : null}

			<div className='mx-8 mb-8 mt-6 flex items-center justify-between gap-4 border-t border-slate-200 pt-5 text-[12px] text-slate-500'>
				<span className='font-semibold text-slate-700'>{t('priceList.footer')}</span>
				<span dir='ltr' className='font-en'>{brand.contact || brand.name}</span>
			</div>
		</div>
	);
}

/** Preview of the price list, with PDF, picture and WhatsApp-text exports. */
export default function PriceListDialog({ open, onClose, plans }) {
	const t = useTranslations('billing');
	const locale = useLocale();
	const { branding } = useTenantTheme();
	const sheetRef = useRef(null);
	const boxRef = useRef(null);
	const [picked, setPicked] = useState(() => new Set());
	const [note, setNote] = useState('');
	const [logo, setLogo] = useState(null);
	const [busy, setBusy] = useState(null);
	const [scale, setScale] = useState(1);
	const [sheetH, setSheetH] = useState(0);

	const brand = useMemo(() => ({
		name: branding?.appName || branding?.companyName || 'So7baFit',
		tagline: branding?.tagline || '',
		contact: branding?.supportEmail || '',
	}), [branding]);

	useEffect(() => {
		if (!open) return;
		setPicked(new Set(plans.map(p => p.id)));
		let alive = true;
		inlineImage(branding?.logoLightUrl || branding?.iconUrl).then(src => alive && setLogo(src));
		return () => { alive = false; };
	}, [open, plans, branding?.logoLightUrl, branding?.iconUrl]);

	const shown = useMemo(() => plans.filter(p => picked.has(p.id)), [plans, picked]);

	useLayoutEffect(() => {
		if (!open) return undefined;
		const fit = () => {
			if (boxRef.current) setScale(Math.min(1, boxRef.current.clientWidth / SHEET_W));
			if (sheetRef.current) setSheetH(sheetRef.current.offsetHeight);
		};
		fit();
		const ro = new ResizeObserver(fit);
		if (boxRef.current) ro.observe(boxRef.current);
		if (sheetRef.current) ro.observe(sheetRef.current);
		return () => ro.disconnect();
	}, [open, shown.length, note]);

	const toggle = id => setPicked(prev => {
		const next = new Set(prev);
		if (next.has(id)) next.delete(id);
		else next.add(id);
		return next;
	});

	const fileName = ext => `${brand.name.replace(/[\\/:*?"<>|]+/g, '').trim() || 'packages'} - ${t('priceList.title')}.${ext}`;
	const capture = (fn, opts = {}) => fn(sheetRef.current, { pixelRatio: 2, cacheBust: true, backgroundColor: '#f6f8fc', ...opts });

	const run = async (kind, job) => {
		if (!shown.length || busy) return;
		setBusy(kind);
		try {
			await job();
		} catch {
			Notification(t('priceList.failed'), 'error');
		} finally {
			setBusy(null);
		}
	};

	const savePdf = () => run('pdf', async () => {
		const url = await capture(toJpeg, { quality: 0.92 });
		const img = await new Promise((resolve, reject) => {
			const i = new Image();
			i.onload = () => resolve(i);
			i.onerror = reject;
			i.src = url;
		});
		downloadBlob(jpegToPdf(dataUrlToBytes(url), img.naturalWidth, img.naturalHeight), fileName('pdf'));
	});

	const saveImage = () => run('png', async () => {
		const url = await capture(toPng);
		const blob = await (await fetch(url)).blob();
		downloadBlob(blob, fileName('png'));
	});

	const copyText = () => run('text', async () => {
		const lines = [`*${t('priceList.title')} · ${brand.name}*`, ''];
		for (const p of shown) {
			const { unit, count } = planLength(p);
			lines.push(`${p.isPopular ? '⭐ ' : '▫️ '}*${p.name}*: ${formatMoney(p.price)} ${t('currency')} (${t(unit === 'days' ? 'packages.days' : 'packages.months', { count })})`);
			for (const f of p.features || []) lines.push(`   ✓ ${f}`);
			lines.push('');
		}
		if (note.trim()) lines.push(note.trim());
		await navigator.clipboard.writeText(lines.join('\n').trim());
		Notification(t('priceList.copied'), 'success');
	});

	return (
		<Modal cn='gm-modal-root' panelClassName='gm-modal' open={open} onClose={onClose} title={t('priceList.dialogTitle')} maxW='max-w-4xl'>
			<div className='space-y-4'>
				<p className='text-[12.5px] gm-muted'>{t('priceList.hint')}</p>
				<div className='flex flex-wrap gap-1.5'>
					{plans.map(p => {
						const on = picked.has(p.id);
						return (
							<button
								key={p.id}
								type='button'
								aria-pressed={on}
								onClick={() => toggle(p.id)}
								className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold transition-colors ${on ? 'border-(--color-primary-500) bg-[color-mix(in_srgb,var(--color-primary-500)_12%,transparent)] text-(--color-primary-700) dark:text-(--color-primary-300)' : 'border-(--gm-line) gm-muted'}`}
							>
								{on ? <Check className='size-3.5' strokeWidth={3} /> : null}
								<span dir='auto'>{p.name}</span>
							</button>
						);
					})}
				</div>
				<textarea
					dir='auto'
					rows={2}
					value={note}
					onChange={e => setNote(e.target.value)}
					placeholder={t('priceList.notePlaceholder')}
					className='w-full resize-none rounded-[11px] border border-(--gm-line) bg-(--gm-paper) px-3 py-2.5 text-[13px] text-(--gm-ink) outline-none placeholder:text-(--gm-faint) focus:border-(--color-primary-400)'
				/>

				<div ref={boxRef} className='max-h-[52vh] overflow-y-auto overflow-x-hidden rounded-2xl border border-(--gm-line) bg-[#f6f8fc]'>
					<div style={{ height: shown.length ? sheetH * scale : 160 }}>
						{shown.length ? (
							<div dir="ltr" className="mx-auto overflow-hidden" style={{ width: SHEET_W * scale }}>
								<div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: SHEET_W }}>
								<PriceSheet sheetRef={sheetRef} plans={shown} note={note} brand={brand} logo={logo} t={t} locale={locale} />
								</div>
							</div>
						) : (
							<p className='grid h-full place-items-center text-[13px] text-slate-500'>{t('priceList.pickOne')}</p>
						)}
					</div>
				</div>

				<div className='gm-modal-foot flex-wrap'>
					<button type='button' className='rs-btn' onClick={copyText} disabled={!shown.length || Boolean(busy)}>
						{busy === 'text' ? <Loader2 className='size-4 animate-spin' /> : <Copy className='size-4' />}
						{t('priceList.copyText')}
					</button>
					<button type='button' className='rs-btn' onClick={saveImage} disabled={!shown.length || Boolean(busy)}>
						{busy === 'png' ? <Loader2 className='size-4 animate-spin' /> : <ImageDown className='size-4' />}
						{t('priceList.image')}
					</button>
					<button type='button' className='rs-cta' onClick={savePdf} disabled={!shown.length || Boolean(busy)}>
						{busy === 'pdf' ? <Loader2 className='size-4 animate-spin' /> : <FileDown className='size-4' />}
						{t('priceList.pdf')}
					</button>
				</div>
			</div>
		</Modal>
	);
}

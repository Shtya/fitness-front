'use client';

import { useEffect, useId, useState } from 'react';
import { AlertTriangle, CheckCircle2, ChevronDown, Info, Loader2, RefreshCw } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { readError } from '../_lib/api';
import { CATEGORY_COLOR, SHORT, STAGES, STAGE_TONE } from '../_lib/constants';

const KIND = {
	main: 'bg-[var(--cs-olive)] text-[var(--cs-on)] hover:bg-[var(--cs-olive-deep)]',
	plain: 'border border-[var(--cs-line)] bg-[var(--cs-card)] text-[var(--cs-ink)] hover:bg-[var(--cs-tint)]',
	quiet: 'text-[var(--cs-soft)] hover:bg-[var(--cs-tint)] hover:text-[var(--cs-ink)]',
	danger: 'bg-[#a8362b] text-white hover:bg-[#8f2c22]',
	dangerPlain: 'border border-[#d9a79f] text-[#a8362b] hover:bg-[#a8362b14] dark:border-[#7a3d35] dark:text-[#eba196]',
};
export function Btn({ kind = 'plain', busy, icon: Icon, small, className, children, ...props }) {
	return (
		<button type="button" {...props} disabled={props.disabled || busy} aria-busy={busy || undefined}
			className={cn('inline-flex shrink-0 items-center justify-center gap-2 rounded-xl font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50', small ? 'min-h-10 px-3 text-[13px]' : 'min-h-11 px-4 text-sm', KIND[kind], className)}>
			{busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : Icon ? <Icon className="size-4" aria-hidden /> : null}
			{children}
		</button>
	);
}
export const IconBtn = ({ label, icon: Icon, className, ...props }) => <button type="button" aria-label={label} title={label} {...props} className={cn('grid size-10 shrink-0 place-items-center rounded-lg text-[var(--cs-soft)] hover:bg-[var(--cs-tint)] hover:text-[var(--cs-ink)] disabled:opacity-40', className)}><Icon className="size-4.5" aria-hidden /></button>;

export function Panel({ title, hint, actions, children, className, id }) {
	return (
		<section id={id} className={cn('cs-card p-4 sm:p-5', className)}>
			{(title || actions) && (
				<header className="mb-3 flex flex-wrap items-start justify-between gap-2">
					<div className="min-w-0 flex-1 basis-44">
						{title && <h2 className="text-base font-bold">{title}</h2>}
						{hint && <p className="mt-0.5 max-w-prose text-[13px] leading-6 text-[var(--cs-soft)]">{hint}</p>}
					</div>
					{actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
				</header>
			)}
			{children}
		</section>
	);
}
export function Field({ label, hint, children, className }) {
	const id = useId();
	return (
		<div className={className}>
			<label htmlFor={id} className="mb-1 block text-[13px] font-bold">{label}</label>
			{children(id)}
			{hint && <p className="mt-1 text-xs leading-5 text-[var(--cs-soft)]">{hint}</p>}
		</div>
	);
}
export const Input = ({ className, ...p }) => <input dir="auto" {...p} className={cn('cs-input', className)} />;
export const Area = ({ className, ...p }) => <textarea dir="auto" rows={3} {...p} className={cn('cs-input', className)} />;
export const Select = ({ options, className, ...p }) => (
	<span className={cn('relative block', className)}>
		<select {...p} className="cs-input appearance-none pe-9">{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
		<ChevronDown className="pointer-events-none absolute end-3 top-1/2 size-4 -translate-y-1/2 text-[var(--cs-soft)]" aria-hidden />
	</span>
);
export function Segment({ options, value, onChange, label, className }) {
	return (
		<div role="radiogroup" aria-label={label} className={cn('cs-scroll flex max-w-full overflow-x-auto rounded-xl border border-[var(--cs-line)] bg-[var(--cs-tint)] p-1', className)}>
			{options.map(([v, t]) => <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)} className={cn('min-h-9 flex-1 whitespace-nowrap rounded-lg px-3 text-[13px] transition-colors', value === v ? 'bg-[var(--cs-card)] font-bold text-[var(--cs-ink)] shadow-sm' : 'text-[var(--cs-soft)]')}>{t}</button>)}
		</div>
	);
}

const TONE = {
	info: 'border-[var(--cs-line)] bg-[var(--cs-tint)] text-[var(--cs-ink)]',
	gold: 'border-[#d8c28c] bg-[#f8efd6] text-[#6b5116] dark:border-[#6a5727] dark:bg-[#39301a] dark:text-[#ecd59a]',
	ok: 'border-[#bccb95] bg-[#eef3df] text-[#3f5118] dark:border-[#4f5f2c] dark:bg-[#2a331a] dark:text-[#cddca2]',
	warn: 'border-[#e0bb84] bg-[#fcefdb] text-[#75470c] dark:border-[#70501f] dark:bg-[#392a15] dark:text-[#f1cb90]',
	danger: 'border-[#e2aea6] bg-[#fbe9e6] text-[#8c2b20] dark:border-[#75382f] dark:bg-[#3a1d19] dark:text-[#f2b5ab]',
};
export const Tag = ({ tone = 'info', children, className }) => <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-bold', TONE[tone], className)}>{children}</span>;
export const StageTag = ({ stage }) => <Tag tone={STAGE_TONE[stage] || 'info'}>{STAGES[stage] || stage}</Tag>;
export const Demo = () => <Tag tone="gold">تجريبي</Tag>;
export const Cat = ({ value }) => <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-[var(--cs-soft)]"><i className="size-2.5 rounded-full" style={{ background: CATEGORY_COLOR[value] }} aria-hidden />{SHORT[value]}</span>;
export function Note({ tone = 'info', children, action, className }) {
	const Icon = tone === 'ok' ? CheckCircle2 : tone === 'info' ? Info : AlertTriangle;
	return (
		<div role={tone === 'danger' ? 'alert' : undefined} className={cn('flex flex-wrap items-start gap-x-3 gap-y-2 rounded-xl border p-3 text-sm leading-6', TONE[tone], className)}>
			<Icon className="mt-1 size-4 shrink-0" aria-hidden /><div className="min-w-0 flex-1 basis-44 break-words">{children}</div>{action}
		</div>
	);
}
export const Empty = ({ title, text, action, icon: Icon }) => (
	<div className="grid justify-items-center gap-3 px-4 py-9 text-center">
		{Icon && <Icon className="size-8 text-[var(--cs-gold)]" strokeWidth={1.5} aria-hidden />}
		<div><p className="font-bold">{title}</p>{text && <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-[var(--cs-soft)]">{text}</p>}</div>
		{action}
	</div>
);
export function ErrorBox({ error, retry }) {
	const [e, set] = useState(null);
	useEffect(() => { let on = true; readError(error).then(v => on && set(v)); return () => { on = false; }; }, [error]);
	return <Note tone="danger" action={retry && <Btn small icon={RefreshCw} onClick={retry}>جرّب تاني</Btn>}>{e?.message || 'حصلت مشكلة.'}</Note>;
}
export function Load({ q, children, lines = 3 }) {
	if (q.isError && !q.data) return <ErrorBox error={q.error} retry={() => q.refetch()} />;
	if (!q.data) return <div role="status" aria-label="بيحمّل" className="space-y-3">{Array.from({ length: lines }, (_, i) => <div key={i} className="h-20 animate-pulse rounded-2xl bg-[var(--cs-tint)] motion-reduce:animate-none" />)}</div>;
	return children(q.data);
}
export function Modal({ open, onClose, title, hint, children, wide }) {
	return (
		<Dialog open={open} onOpenChange={v => !v && onClose()}>
			<DialogContent dir="rtl" aria-describedby={undefined} onOpenAutoFocus={e => { const f = e.currentTarget.querySelector('[data-first]'); if (f) { e.preventDefault(); f.focus(); } }}
				className={cn('cs cs-dialog block max-h-[90dvh] overflow-y-auto rounded-2xl p-4 text-start sm:p-6', wide ? 'sm:max-w-3xl' : 'sm:max-w-lg')}>
				<DialogTitle className="pe-12 text-lg font-bold">{title}</DialogTitle>
				{hint && <DialogDescription className="mt-1 pe-12 text-sm leading-6 text-[var(--cs-soft)]">{hint}</DialogDescription>}
				<div className="mt-5">{children}</div>
			</DialogContent>
		</Dialog>
	);
}
/** Asks once before something that cannot be undone. */
export function Confirm({ ask, onClose }) {
	return (
		<Modal open={Boolean(ask)} onClose={onClose} title={ask?.title || ''} hint={ask?.text}>
			<div className="flex justify-end gap-2"><Btn onClick={onClose}>رجوع</Btn><Btn kind={ask?.kind || 'danger'} data-first="" onClick={() => { ask.run(); onClose(); }}>{ask?.yes || 'امسح'}</Btn></div>
		</Modal>
	);
}
export const Bar = ({ value, max = 100, color = 'var(--cs-olive)', mark, label }) => (
	<div role="img" aria-label={label} className="relative h-2.5 rounded-full bg-[var(--cs-tint)]">
		<div className="h-full rounded-full" style={{ width: `${Math.min(100, max ? (value / max) * 100 : 0)}%`, background: color }} />
		{mark !== undefined && <span className="absolute -inset-y-1 w-0.5 rounded bg-[var(--cs-ink)]" style={{ insetInlineStart: `${mark}%` }} />}
	</div>
);
export const Progress = ({ job, onCancel }) => (
	<div className="space-y-2" role="status">
		<div className="flex items-center justify-between gap-3 text-sm"><span className="inline-flex items-center gap-2"><Loader2 className="size-4 animate-spin text-[var(--cs-olive)]" aria-hidden />{job.message || 'مستنية دورها'}</span><b>{job.progress}%</b></div>
		<Bar value={job.progress} />
		{onCancel && <Btn small kind="quiet" onClick={onCancel}>وقّفها</Btn>}
	</div>
);

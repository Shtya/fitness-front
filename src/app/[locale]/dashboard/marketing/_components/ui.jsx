'use client';

import { useId, useState } from 'react';
import * as SelectPrimitive from '@radix-ui/react-select';
import { AlertTriangle, Check, CheckCircle2, ChevronDown, Circle, ExternalLink, HelpCircle, Inbox, Info, Loader2, PlugZap, RefreshCw } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { GLOSSARY } from '../_data/glossary';
import { readError } from '../_lib/api';
import { L, isAr, pick } from '../_lib/i18n';

const dir = () => (isAr() ? 'rtl' : 'ltr');

/** One look for the whole page: one main colour (the workspace's own), quiet borders, no shadows. */
const KIND = {
	main: 'bg-[var(--color-primary-600)] text-white hover:bg-[var(--color-primary-700)]',
	plain: 'border border-border/80 bg-card text-foreground hover:bg-muted',
	quiet: 'text-muted-foreground hover:bg-muted hover:text-foreground',
	danger: 'bg-red-600 text-white hover:bg-red-700',
	dangerPlain: 'border border-red-300 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/40',
};
export function Btn({ kind = 'plain', busy, icon: Icon, className, children, small, ...props }) {
	return (
		<button
			type="button"
			{...props}
			disabled={props.disabled || busy}
			className={cn(
				'inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary-600)] disabled:cursor-not-allowed disabled:opacity-50',
				small ? 'min-h-9 px-3 text-sm' : 'min-h-11 px-4 text-sm',
				KIND[kind],
				className,
			)}
		>
			{busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : Icon ? <Icon className="size-4" aria-hidden /> : null}
			{children}
		</button>
	);
}

export function Panel({ title, hint, actions, children, className, id, icon: Icon }) {
	return (
		<section id={id} className={cn('rounded-2xl border border-border/70 bg-card p-4 sm:p-5', className)}>
			{(title || actions) && (
				<header className="mb-4 flex flex-wrap items-start justify-between gap-3">
					<div className="flex min-w-0 items-start gap-3">
						{Icon && <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[color-mix(in_srgb,var(--color-primary-600)_12%,transparent)] text-[var(--color-primary-700)] dark:text-[var(--color-primary-300)]"><Icon className="size-4.5" aria-hidden /></span>}
						<div className="min-w-0">
							{title && <h2 className="text-base font-semibold text-foreground">{title}</h2>}
							{hint && <p className="mt-1 max-w-prose text-sm leading-6 text-muted-foreground">{hint}</p>}
						</div>
					</div>
					{actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
				</header>
			)}
			{children}
		</section>
	);
}

/** An underlined term. Pressing it explains the word in two lines. */
export function Term({ k, children }) {
	const entry = GLOSSARY[k];
	if (!entry) return children || k;
	const [title, text] = pick(entry);
	return (
		<Popover>
			<PopoverTrigger asChild>
				<button type="button" className="inline cursor-help rounded underline decoration-dotted decoration-1 underline-offset-4 focus-visible:outline-2 focus-visible:outline-[var(--color-primary-600)]">
					{children || title}
				</button>
			</PopoverTrigger>
			<PopoverContent dir={dir()} className="text-sm leading-6">
				<strong className="mb-1 block">{title}</strong>
				<span className="text-muted-foreground">{text}</span>
			</PopoverContent>
		</Popover>
	);
}

/** A small (i) that explains something in a popover. */
export function InfoTip({ label, children }) {
	return (
		<Popover>
			<PopoverTrigger asChild>
				<button type="button" aria-label={label} className="grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground">
					<Info className="size-4" aria-hidden />
				</button>
			</PopoverTrigger>
			<PopoverContent dir={dir()} className="space-y-2 text-sm leading-6">{children}</PopoverContent>
		</Popover>
	);
}

/** Every box answers three questions: what is it, why do we need it, where do I get it. */
export function Field({ label, what, why, where, link, error, hint, children, required }) {
	const id = useId();
	return (
		<div>
			<div className="mb-1.5 flex items-center gap-1.5">
				<label htmlFor={id} className="text-sm font-medium">
					{label}
					{required && <span className="text-red-600"> *</span>}
				</label>
				{(what || why || where) && (
					<Popover>
						<PopoverTrigger asChild>
							<button type="button" aria-label={L(`شرح ${label}`, `About ${label}`)} className="grid size-7 place-items-center rounded-full text-muted-foreground hover:bg-muted">
								<HelpCircle className="size-4" />
							</button>
						</PopoverTrigger>
						<PopoverContent dir={dir()} className="space-y-2 text-sm leading-6">
							{[[L('يعني إيه؟', 'What is it?'), what], [L('ليه محتاجينها؟', 'Why we need it'), why], [L('أجيبها منين؟', 'Where to find it'), where]].map(([q, a]) => a && <p key={q}><strong className="block">{q}</strong><span className="text-muted-foreground">{a}</span></p>)}
							{link && <Out href={link}>{L('الصفحة الرسمية', 'Official page')}</Out>}
						</PopoverContent>
					</Popover>
				)}
			</div>
			{children(id)}
			{hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
			{error && <p className="mt-1 text-sm text-red-700 dark:text-red-300">{error}</p>}
		</div>
	);
}
export const inputClass = 'w-full rounded-lg border border-input bg-background px-3 py-2.5 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-[var(--color-primary-600)] disabled:opacity-60 sm:text-sm';
export const Input = ({ className, ...props }) => <input {...props} className={cn(inputClass, 'min-h-11', className)} />;
export const Area = ({ className, ...props }) => <textarea rows={4} {...props} className={cn(inputClass, 'leading-7', className)} />;

/**
 * The page's own dropdown (not the browser's): a button that opens a list.
 * `onChange` gets the chosen value. Arrow keys, typing a letter and Escape work as usual.
 */
export function Pick({ id, value, onChange, options, className, disabled, small, placeholder, ...aria }) {
	return (
		<SelectPrimitive.Root value={value == null ? undefined : String(value)} onValueChange={onChange} disabled={disabled} dir={dir()}>
			<SelectPrimitive.Trigger
				id={id}
				{...aria}
				className={cn(
					'group inline-flex w-full items-center justify-between gap-2 rounded-lg border border-input bg-background px-3 text-start text-sm text-foreground transition-colors hover:border-[var(--color-primary-600)]/50 focus-visible:outline-2 focus-visible:outline-[var(--color-primary-600)] disabled:cursor-not-allowed disabled:opacity-60 data-[state=open]:border-[var(--color-primary-600)]',
					small ? 'min-h-9' : 'min-h-11',
					className,
				)}
			>
				<span className="min-w-0 truncate"><SelectPrimitive.Value placeholder={placeholder} /></span>
				<SelectPrimitive.Icon asChild><ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" aria-hidden /></SelectPrimitive.Icon>
			</SelectPrimitive.Trigger>
			<SelectPrimitive.Portal>
				<SelectPrimitive.Content
					dir={dir()}
					position="popper"
					sideOffset={6}
					collisionPadding={12}
					className="z-[1000] max-h-[min(22rem,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl border border-border/80 bg-popover text-popover-foreground shadow-lg"
				>
					<SelectPrimitive.Viewport className="p-1.5">
						{options.map(([v, label]) => (
							<SelectPrimitive.Item
								key={v}
								value={String(v)}
								className="relative flex min-h-10 cursor-pointer select-none items-center gap-2 rounded-lg py-2 pe-9 ps-3 text-sm outline-none data-[highlighted]:bg-muted data-[state=checked]:font-semibold data-[disabled]:opacity-50"
							>
								<SelectPrimitive.ItemText>{label}</SelectPrimitive.ItemText>
								<SelectPrimitive.ItemIndicator className="absolute end-3 inline-flex"><Check className="size-4 text-[var(--color-primary-600)]" aria-hidden /></SelectPrimitive.ItemIndicator>
							</SelectPrimitive.Item>
						))}
					</SelectPrimitive.Viewport>
				</SelectPrimitive.Content>
			</SelectPrimitive.Portal>
		</SelectPrimitive.Root>
	);
}

/** Choice buttons. State is written for screen readers, not only coloured. */
export function Choices({ options, value, onChange, label, multi }) {
	const on = v => (multi ? value.includes(v) : value === v);
	return (
		<div role={multi ? 'group' : 'radiogroup'} aria-label={label} className="flex flex-wrap gap-2">
			{options.map(([v, text]) => (
				<button
					key={v}
					type="button"
					role={multi ? 'checkbox' : 'radio'}
					aria-checked={on(v)}
					onClick={() => onChange(multi ? (on(v) ? value.filter(x => x !== v) : [...value, v]) : v)}
					className={cn('inline-flex min-h-11 items-center gap-2 rounded-lg border px-3.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-primary-600)]', on(v) ? 'border-[var(--color-primary-600)] bg-[color-mix(in_srgb,var(--color-primary-600)_12%,transparent)] font-medium' : 'border-border/80 hover:bg-muted')}
				>
					{on(v) ? <CheckCircle2 className="size-4 text-[var(--color-primary-600)]" aria-hidden /> : <Circle className="size-4 text-muted-foreground" aria-hidden />}
					{text}
				</button>
			))}
		</div>
	);
}

/** A segmented switch for two or three views. */
export function Segment({ options, value, onChange, label }) {
	return (
		<div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border border-border/80 bg-muted/60 p-1">
			{options.map(([v, text]) => (
				<button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)} className={cn('min-h-9 rounded-md px-3.5 text-sm transition-colors', value === v ? 'bg-card font-semibold text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
					{text}
				</button>
			))}
		</div>
	);
}

export function Out({ href, children, className }) {
	return (
		<a href={href} target="_blank" rel="noreferrer" className={cn('inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-primary-700)] underline underline-offset-4 dark:text-[var(--color-primary-300)]', className)}>
			{children}
			<ExternalLink className="size-3.5 shrink-0" aria-hidden />
		</a>
	);
}

const TONE = {
	ok: 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200',
	warn: 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200',
	danger: 'border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200',
	info: 'border-border/70 bg-muted/60 text-foreground',
};
export function Note({ tone = 'info', children, className, action }) {
	const Icon = tone === 'ok' ? CheckCircle2 : tone === 'info' ? HelpCircle : AlertTriangle;
	return (
		<div role={tone === 'danger' ? 'alert' : undefined} className={cn('flex flex-wrap items-start gap-x-3 gap-y-2 rounded-xl border p-3 text-sm leading-6', TONE[tone], className)}>
			<Icon className="mt-1 size-4 shrink-0" aria-hidden />
			<div className="min-w-0 flex-1 basis-48 break-words">{children}</div>
			{action}
		</div>
	);
}
export const Tag = ({ tone = 'info', children }) => <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium', TONE[tone])}>{children}</span>;

export function Empty({ title, text, action, unlinked }) {
	const Icon = unlinked ? PlugZap : Inbox;
	return (
		<div className="grid justify-items-center gap-3 px-4 py-10 text-center">
			<span className="grid size-12 place-items-center rounded-2xl bg-muted"><Icon className="size-6 text-muted-foreground" aria-hidden /></span>
			<div>
				<p className="font-medium">{title}</p>
				{text && <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted-foreground">{text}</p>}
			</div>
			{action}
		</div>
	);
}

/** Loading, error and content for one request. */
export function Load({ q, children, lines = 3 }) {
	if (q.isPending)
		return (
			<div role="status" aria-label={L('بيحمّل', 'Loading')} className="space-y-3">
				{Array.from({ length: lines }, (_, i) => <div key={i} className="h-24 animate-pulse rounded-2xl bg-muted motion-reduce:animate-none" />)}
			</div>
		);
	if (q.isError && !q.data) {
		const e = readError(q.error);
		return <Note tone="danger" action={<Btn small icon={RefreshCw} onClick={() => q.refetch()} busy={q.isFetching}>{L('جرّب تاني', 'Try again')}</Btn>}>{e.message} {e.detail}</Note>;
	}
	return children(q.data);
}

/** Real steps of a long job. It keeps running on the server when the page closes. */
export function JobSteps({ job }) {
	if (!job) return null;
	if (job.status === 'failed') return <Note tone="danger">{job.error?.message}</Note>;
	if (job.status !== 'running') return null;
	return (
		<div role="status" className="rounded-xl border bg-muted/50 p-4">
			<ol className="space-y-2">
				{job.steps.map(s => (
					<li key={s.name} className="flex items-center gap-2.5 text-sm">
						{s.status === 'done' ? <CheckCircle2 className="size-4 text-emerald-600" aria-hidden /> : s.status === 'running' ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Circle className="size-4 text-muted-foreground" aria-hidden />}
						<span className={s.status === 'waiting' ? 'text-muted-foreground' : 'font-medium'}>{s.name}</span>
						<span className="sr-only">{s.status === 'done' ? L('خلصت', 'done') : s.status === 'running' ? L('شغالة', 'running') : L('مستنية', 'waiting')}</span>
					</li>
				))}
			</ol>
			<p className="mt-3 text-xs text-muted-foreground">{L('تقدر تقفل الصفحة. الشغل بيكمل على السيرفر.', 'You can close the page. The work goes on on the server.')}</p>
		</div>
	);
}

export function Modal({ open, onClose, title, description, children, wide }) {
	return (
		<Dialog open={open} onOpenChange={v => !v && onClose()}>
			<DialogContent dir={dir()} className={cn('max-h-[92dvh] overflow-y-auto p-5 text-start', wide && 'sm:max-w-3xl')}>
				<div className="pe-12">
					<DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
					<DialogDescription className={cn('mt-1 text-sm leading-6 text-muted-foreground', !description && 'sr-only')}>{description || title}</DialogDescription>
				</div>
				{children}
			</DialogContent>
		</Dialog>
	);
}

export function Fold({ title, children, open: initial = false }) {
	const [open, setOpen] = useState(initial);
	return (
		<div className="rounded-xl border border-border/70 bg-card">
			<button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-11 w-full items-center justify-between gap-2 px-4 text-start text-sm font-medium">
				{title}
				<ChevronDown className={cn('size-4 shrink-0 transition-transform', open && 'rotate-180')} aria-hidden />
			</button>
			{open && <div className="border-t p-4">{children}</div>}
		</div>
	);
}

/** Yes/no before anything that cannot be undone. */
export function Confirm({ ask, onClose, busy }) {
	return (
		<Modal open={Boolean(ask)} onClose={onClose} title={ask?.title || ''} description={ask?.text}>
			<div className="flex flex-wrap justify-end gap-2">
				<Btn onClick={onClose}>{L('رجوع', 'Back')}</Btn>
				<Btn kind={ask?.kind || 'danger'} busy={busy} onClick={ask?.onYes}>{ask?.yes || L('أيوه', 'Yes')}</Btn>
			</div>
		</Modal>
	);
}

/** Next/back arrows that point the right way in both directions. */
export const fwd = 'rtl:-scale-x-100';

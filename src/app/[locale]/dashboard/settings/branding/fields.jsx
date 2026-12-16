'use client';

import React, { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, Image as ImageIcon, LayoutGrid, Loader2, Lock, Trash2, UploadCloud, Wand2 } from 'lucide-react';
import { isHex } from '@/lib/tenant/brandTheme.mjs';
import { ACCEPTED_IMAGES } from './branding-options.mjs';
import ImageLibraryDialog from './ImageLibraryDialog';

export function Panel({ title, subtitle, children }) {
  return (
    <section className="gm-panel p-5 md:p-6 space-y-5">
      <div>
        <h2 className="text-[15px] font-bold leading-tight text-[var(--gm-ink)]">{title}</h2>
        {subtitle && <p className="text-xs text-[var(--gm-muted)] mt-1">{subtitle}</p>}
      </div>
      {children}
    </section>
  );
}

export function TextField({ label, value, placeholder, maxLength, type = 'text', multiline, dir, error, onChange, onFocus }) {
  const Tag = multiline ? 'textarea' : 'input';
  return (
    <label className="block">
      <span className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--gm-ink-soft)]">
        {label}
        {maxLength <= 160 && value.length > maxLength * 0.7 ? <span className="font-mono text-[11px] text-[var(--gm-muted)]">{value.length}/{maxLength}</span> : null}
      </span>
      <Tag
        {...(multiline ? { rows: 2 } : { type })}
        dir={dir}
        maxLength={maxLength}
        value={value}
        placeholder={placeholder}
        aria-invalid={!!error}
        onFocus={onFocus}
        onChange={e => onChange(e.target.value)}
        className={`mt-1.5 w-full rounded-xl border bg-[var(--gm-paper)] px-3 text-sm text-[var(--gm-ink)] outline-none transition-colors placeholder:text-[var(--gm-faint)] ${multiline ? 'py-2 resize-none' : 'h-10'} ${error ? 'border-red-400 focus:border-red-500' : 'border-[var(--gm-line)] focus:border-[var(--color-primary-400)]'}`}
      />
      {error ? <span className="mt-1 block text-xs text-red-600">{error}</span> : null}
    </label>
  );
}

/** `auto` is the color shown while the value is null; with it, the field offers "automatic". */
export function ColorField({ label, value, auto, isAr, onChange }) {
  const automatic = value === null;
  const shown = automatic ? auto : value;
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-[var(--gm-line)] bg-[color-mix(in_srgb,var(--gm-ink)_3%,transparent)] p-2.5 transition-colors hover:border-[color-mix(in_srgb,var(--gm-ink)_22%,transparent)] hover:bg-[var(--gm-paper)]">
      <label className="relative h-9 w-9 shrink-0 cursor-pointer rounded-full border border-black/10 shadow-sm ring-4 ring-[var(--gm-paper)] focus-within:ring-[var(--color-primary-300)]" style={{ background: isHex(shown) ? shown : 'transparent' }}>
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(shown) ? shown : '#000000'} onChange={e => onChange(e.target.value)} aria-label={label} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </label>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-semibold leading-snug text-[var(--gm-ink)]">{label}</div>
        {automatic ? (
          <div className="text-[11px] text-[var(--gm-muted)]">{isAr ? 'تلقائي' : 'Automatic'}</div>
        ) : (
          <input
            value={value}
            dir="ltr"
            maxLength={7}
            aria-label={`${label} HEX`}
            aria-invalid={!isHex(value)}
            onChange={e => onChange(e.target.value.trim())}
            className={`w-full bg-transparent text-[11px] font-mono uppercase outline-none rtl:text-right ${isHex(value) ? 'text-[var(--gm-muted)]' : 'text-red-600'}`}
          />
        )}
      </div>
      {auto !== undefined && !automatic ? (
        <button type="button" onClick={() => onChange(null)} title={isAr ? 'رجوع للتلقائي' : 'Back to automatic'} aria-label={`${label}: ${isAr ? 'رجوع للتلقائي' : 'back to automatic'}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-[var(--gm-muted)] hover:bg-[color-mix(in_srgb,var(--gm-ink)_7%,transparent)] hover:text-[var(--gm-ink)]">
          <Wand2 size={14} />
        </button>
      ) : null}
    </div>
  );
}

export function RadiusSlider({ label, value, min, max, color, onChange }) {
  return (
    <label className="block">
      <span className="mb-2 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--gm-ink-soft)]">{label}</span>
        <span className="text-[11px] font-mono text-[var(--gm-muted)]">{value}px</span>
      </span>
      <input type="range" min={min} max={max} value={Math.min(value, max)} onChange={e => onChange(Number(e.target.value))} className="w-full cursor-pointer" style={{ accentColor: color }} />
    </label>
  );
}

/** options: [value, label][] */
export function Segmented({ label, value, options, onChange, small }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1 rounded-xl bg-[color-mix(in_srgb,var(--gm-ink)_7%,transparent)] p-1">
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={`flex-1 whitespace-nowrap rounded-lg font-semibold transition-colors ${small ? 'px-2 py-1 text-[11px]' : 'px-3 py-2 text-xs'} ${value === key ? 'bg-[var(--gm-paper)] text-[var(--color-primary-700)] shadow-sm dark:text-[var(--color-primary-300)]' : 'text-[var(--gm-ink-soft)] hover:text-[var(--gm-ink)]'}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

/** `library`: { assetType, brandColors, appName } opens ready-made pictures beside the upload. */
export function AssetField({ title, hint, url, background, isAr, onUpload, onRemove, library }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const run = async job => {
    setBusy(true);
    try {
      await job();
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  return (
    <div className="flex items-center gap-4 rounded-2xl border-2 border-dashed border-[var(--gm-line)] p-3">
      <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-2xl border border-[var(--gm-line)]" style={{ background }}>
        {busy ? <Loader2 size={18} className="animate-spin text-[var(--gm-faint)]" /> : url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt={title} className="h-full w-full object-contain" />
        ) : <ImageIcon size={18} className="text-[var(--gm-faint)]" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold text-[var(--gm-ink)]">{title}</div>
        <div className="mt-0.5 text-xs text-[var(--gm-muted)]">{hint}</div>
        <div className="mt-2 flex gap-2">
          <button type="button" disabled={busy} onClick={() => input.current?.click()} className="flex h-8 items-center gap-1.5 rounded-lg border border-[var(--gm-line)] px-2.5 text-xs font-semibold text-[var(--gm-ink-soft)] hover:bg-[color-mix(in_srgb,var(--gm-ink)_4%,transparent)] disabled:opacity-50">
            <UploadCloud size={13} /> {url ? (isAr ? 'تغيير' : 'Replace') : isAr ? 'رفع' : 'Upload'}
          </button>
          {library ? (
            <button type="button" disabled={busy} onClick={() => setLibraryOpen(true)} className="flex h-8 items-center gap-1.5 rounded-lg border border-[color-mix(in_srgb,var(--color-primary-500)_35%,transparent)] bg-[color-mix(in_srgb,var(--color-primary-500)_8%,transparent)] px-2.5 text-xs font-semibold text-[var(--color-primary-700)] hover:bg-[color-mix(in_srgb,var(--color-primary-500)_14%,transparent)] disabled:opacity-50 dark:text-[var(--color-primary-300)]">
              <LayoutGrid size={13} /> {isAr ? 'المكتبة' : 'Library'}
            </button>
          ) : null}
          {url ? (
            <button type="button" disabled={busy} onClick={() => run(onRemove)} aria-label={`${isAr ? 'إزالة' : 'Remove'} ${title}`} className="flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-semibold text-red-600 hover:bg-red-500/10 disabled:opacity-50">
              <Trash2 size={13} /> {isAr ? 'إزالة' : 'Remove'}
            </button>
          ) : null}
        </div>
      </div>
      {library ? (
        <ImageLibraryDialog
          open={libraryOpen}
          onClose={() => setLibraryOpen(false)}
          title={title}
          background={background}
          isAr={isAr}
          {...library}
          onUse={file => run(() => onUpload(file))}
          onUpload={() => input.current?.click()}
        />
      ) : null}
      <input ref={input} type="file" accept={ACCEPTED_IMAGES.join(',')} aria-label={title} className="hidden" onChange={e => e.target.files?.[0] && run(() => onUpload(e.target.files[0]))} />
    </div>
  );
}

/** rows: [{ key, label, visible, locked }] where `locked` is the reason it cannot be hidden. */
export function OrderList({ rows, isAr, onMove, onToggle }) {
  const arrow = 'grid h-8 w-8 place-items-center rounded-lg text-[var(--gm-muted)] hover:bg-[color-mix(in_srgb,var(--gm-ink)_7%,transparent)] disabled:opacity-30 disabled:hover:bg-transparent';
  return (
    <ul className="space-y-2">
      {rows.map(({ key, label, visible, locked }, i) => (
        <li key={key} className={`flex items-center gap-1 rounded-xl border border-[var(--gm-line)] py-1.5 pe-1.5 ps-3 ${visible ? 'bg-[var(--gm-paper)]' : 'bg-[color-mix(in_srgb,var(--gm-ink)_4%,transparent)]'}`}>
          <span className="w-5 text-[11px] font-mono text-[var(--gm-muted)]">{i + 1}</span>
          <span className={`flex-1 text-sm font-semibold ${visible ? 'text-[var(--gm-ink)]' : 'text-[var(--gm-muted)] line-through'}`}>{label}</span>
          <button type="button" disabled={i === 0} onClick={() => onMove(i, -1)} aria-label={`${isAr ? 'تحريك لأعلى' : 'Move up'}: ${label}`} className={arrow}><ArrowUp size={14} /></button>
          <button type="button" disabled={i === rows.length - 1} onClick={() => onMove(i, 1)} aria-label={`${isAr ? 'تحريك لأسفل' : 'Move down'}: ${label}`} className={arrow}><ArrowDown size={14} /></button>
          <button type="button" disabled={!!locked} title={locked || undefined} aria-pressed={visible} onClick={() => onToggle(key)} aria-label={`${isAr ? 'إظهار' : 'Show'}: ${label}`} className={arrow}>
            {locked ? <Lock size={13} /> : visible ? <Eye size={15} /> : <EyeOff size={15} />}
          </button>
        </li>
      ))}
    </ul>
  );
}

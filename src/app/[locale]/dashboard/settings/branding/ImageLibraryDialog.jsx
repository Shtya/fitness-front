'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Loader2, Shuffle, UploadCloud } from 'lucide-react';
import { Modal } from '@/components/dashboard/ui/UI';
import { LIBRARY_KIND, PALETTES, drawItem, libraryItems, renderFile } from './image-library';

const PREVIEW_W = { logo: 132, background: 230, soft: 170 };

function Tile({ item, opts, selected, onPick, background, label }) {
  const ref = useRef(null);
  const { w, h } = opts;
  const pw = PREVIEW_W[opts.kind];
  const ph = Math.round(pw * h / w);
  useEffect(() => {
    // twice the shown size, so it is sharp on retina screens
    if (ref.current) drawItem(ref.current, { ...opts, id: item.id, w: pw * 2, h: ph * 2 });
  }, [opts, item.id, pw, ph]);
  return (
    <button
      type="button"
      onClick={() => onPick(item.id)}
      aria-pressed={selected}
      className={`group relative overflow-hidden rounded-2xl border text-start transition-all ${selected ? 'border-[var(--color-primary-500)] ring-2 ring-[color-mix(in_srgb,var(--color-primary-500)_28%,transparent)]' : 'border-[var(--gm-line)] hover:-translate-y-0.5 hover:shadow-md'}`}
    >
      <div
        className="grid place-items-center"
        style={{
          aspectRatio: `${w} / ${h}`,
          background: opts.kind === 'logo' ? background : undefined,
          backgroundImage: opts.kind === 'logo' && background === 'checker' ? 'repeating-conic-gradient(#e2e8f0 0 25%, #fff 0 50%)' : undefined,
          backgroundSize: '16px 16px',
        }}
      >
        <canvas ref={ref} className={opts.kind === 'logo' ? 'h-[62%] w-[62%]' : 'h-full w-full'} aria-hidden />
      </div>
      <div className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs font-semibold text-[var(--gm-ink-soft)]">
        <span className="truncate">{label}</span>
        {selected ? <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--color-primary-600)] text-white"><Check size={12} strokeWidth={3} /></span> : null}
      </div>
    </button>
  );
}

/**
 * Ready-made pictures for one branding image, in the organization's colors or a palette the
 * admin picks. "Use" hands back an image file, the same as uploading one.
 */
export default function ImageLibraryDialog({ open, onClose, assetType, title, background, brandColors, appName, isAr, onUse, onUpload }) {
  const t = (en, ar) => (isAr ? ar : en);
  const spec = LIBRARY_KIND[assetType];
  const items = useMemo(() => (spec ? libraryItems(spec.kind) : []), [spec]);
  const [palette, setPalette] = useState('brand');
  const [seed, setSeed] = useState(1);
  const [picked, setPicked] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) setPicked(null);
  }, [open]);

  const colorKey = (palette === 'brand' ? brandColors : PALETTES.find(p => p[0] === palette)[3]).join(',');
  // keyed on the color values, so the previews redraw only when a color really changes
  const opts = useMemo(() => ({ ...spec, colors: colorKey.split(','), seed, name: appName }), [spec, colorKey, seed, appName]);
  // The fields sit in glass panels whose backdrop filter would trap a fixed window inside them,
  // so the window goes to the dashboard root, where the page's color variables still apply.
  if (!spec || !open || typeof document === 'undefined') return null;
  const host = document.querySelector('.dashboard-icy') || document.body;

  const use = async () => {
    setBusy(true);
    try {
      const file = await renderFile({ ...opts, id: picked }, `${assetType}-${picked}`);
      onUse(file);
      onClose();
    } finally {
      setBusy(false);
    }
  };
  const swatch = cols => <span className="flex -space-x-1 rtl:space-x-reverse">{cols.map(c => <span key={c} className="h-3.5 w-3.5 rounded-full border border-white/80 shadow-sm" style={{ background: c }} />)}</span>;
  const chip = on => `flex h-8 items-center gap-2 whitespace-nowrap rounded-full border px-3 text-xs font-semibold transition-colors ${on ? 'border-[var(--color-primary-500)] bg-[color-mix(in_srgb,var(--color-primary-500)_10%,transparent)] text-[var(--color-primary-700)] dark:text-[var(--color-primary-300)]' : 'border-[var(--gm-line)] text-[var(--gm-ink-soft)] hover:bg-[color-mix(in_srgb,var(--gm-ink)_5%,transparent)]'}`;
  const logoBg = background === '#ffffff' ? 'checker' : background;

  return createPortal(
    <Modal cn="gm-modal-root" panelClassName="gm-modal" open={open} onClose={onClose} title={`${t('Library', 'المكتبة')} · ${title}`} maxW="max-w-4xl">
      <div className="space-y-4">
        <p className="text-sm text-[var(--gm-muted)]">
          {spec.kind === 'logo'
            ? t('Marks made from your name and colors. Pick one, or upload your own logo.', 'شعارات من اسمك وألوانك. اختر واحدًا أو ارفع شعارك.')
            : t('Designs drawn in your colors. Shuffle for new variations, or upload your own picture.', 'تصميمات مرسومة بألوانك. اضغط "تبديل" لأشكال جديدة، أو ارفع صورتك.')}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setPalette('brand')} className={chip(palette === 'brand')}>{swatch(brandColors)}{t('Your colors', 'ألوانك')}</button>
          {PALETTES.map(([id, en, ar, cols]) => (
            <button key={id} type="button" onClick={() => setPalette(id)} className={chip(palette === id)}>{swatch(cols)}{t(en, ar)}</button>
          ))}
          {spec.kind !== 'logo' ? (
            <button type="button" onClick={() => setSeed(s => s + 1)} className="rs-btn ms-auto">
              <Shuffle className="size-4" aria-hidden /> {t('Shuffle', 'تبديل')}
            </button>
          ) : null}
        </div>

        <div className={`grid max-h-[40vh] gap-3 sm:max-h-[54vh] overflow-y-auto p-0.5 ${spec.kind === 'logo' ? 'grid-cols-2 sm:grid-cols-4' : spec.kind === 'soft' ? 'grid-cols-2 sm:grid-cols-4' : spec.w > spec.h ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
          {items.map(item => (
            <Tile key={item.id} item={item} opts={opts} selected={picked === item.id} onPick={setPicked} background={logoBg} label={t(item.en, item.ar)} />
          ))}
        </div>
      </div>

      <div className="gm-modal-foot flex-wrap">
        <button type="button" onClick={() => { onClose(); onUpload(); }} className="rs-btn me-auto">
          <UploadCloud className="size-4" aria-hidden /> {t('Upload your own', 'ارفع صورتك')}
        </button>
        <button type="button" onClick={onClose} className="rs-btn">{t('Cancel', 'إلغاء')}</button>
        <button type="button" onClick={use} disabled={!picked || busy} className="rs-cta disabled:cursor-not-allowed disabled:opacity-50">
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />} {t('Use this', 'استخدم هذا')}
        </button>
      </div>
    </Modal>,
    host,
  );
}

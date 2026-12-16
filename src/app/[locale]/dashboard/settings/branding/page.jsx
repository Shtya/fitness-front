'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { AlertTriangle, AtSign, CheckCircle2, Image as ImageIcon, LayoutList, Loader2, MessageSquareText, Moon, Palette, RefreshCw, RotateCcw, Save, Shapes, Sparkles, Sun, Wand2 } from 'lucide-react';
import api, { baseImg } from '@/utils/axios';
import { buildTheme } from '@/lib/tenant/brandTheme.mjs';
import { useTenantTheme } from '@/lib/tenant/TenantThemeProvider';
import { useUser } from '@/hooks/useUser';
import { ConfirmDialog } from '@/components/dashboard/ui/UI';
import { motion } from 'framer-motion';
import { IntakeHero } from '@/components/pages/dashboard/intake/IntakeChrome';
import PhoneMockup, { PREVIEW_SCREENS } from './PhoneMockup';
import { AssetField, ColorField, OrderList, Panel, RadiusSlider, Segmented, TextField } from './fields';
import { previewFont } from './preview-fonts';
import {
  ACCEPTED_IMAGES, ARABIC_FONTS, AUTO_GROUPS, COLOR_GROUPS, CONTACT_FIELDS, IDENTITY_FIELDS, IMAGE_ASSETS, LATIN_FONTS, LOGO_ASSETS, MAX_UPLOAD_MB, NAV_LABELS, PRESETS,
  RADIUS_FIELDS, SOCIAL_FIELDS, STYLE_FIELDS, TEXT_FIELDS, THEME_MODES, applyPreset, assetsFromPayload, brandingFromForm, contrastIssues, formErrors, formFromPayload,
  lockedReason, moveEntry, payloadFromForm,
} from './branding-options.mjs';

/** [id, English, Arabic, icon, screen the preview opens on] */
const SECTIONS = [
  ['presets', 'Presets', 'قوالب جاهزة', Wand2, 'home'],
  ['identity', 'Identity', 'الهوية', Sparkles, 'password'],
  ['colors', 'Colors', 'الألوان', Palette, 'home'],
  ['style', 'Fonts and shape', 'الخط والشكل', Shapes, 'workout'],
  ['images', 'Images', 'الصور', ImageIcon, 'password'],
  ['texts', 'Texts', 'النصوص', MessageSquareText, 'password'],
  ['contact', 'Contact', 'التواصل', AtSign, 'profile'],
  ['navigation', 'App sections', 'أقسام التطبيق', LayoutList, 'menu'],
];
const ASSET_PREVIEW = { logoLight: 'profile', logoDark: 'password', splashLogo: 'loading', loginBackground: 'password', headerImage: 'home', placeholderImage: 'recipes' };
const ALL_ASSETS = [...LOGO_ASSETS, ...IMAGE_ASSETS];

const errorText = (e, fallback) => {
  const message = e?.response?.data?.message;
  return (Array.isArray(message) ? message[0] : message) || fallback;
};

export default function BrandingSettingsPage() {
  useEffect(() => {
    document.documentElement.dataset.gmUsers = '1';
    return () => { delete document.documentElement.dataset.gmUsers; };
  }, []);
  const isAr = useLocale() === 'ar';
  const t = useCallback((en, ar) => (isAr ? ar : en), [isAr]);
  const router = useRouter();
  // useUser() returns the user object directly (undefined while hydrating, null if logged out)
  const user = useUser();
  const { setTenantBranding } = useTenantTheme();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(null);
  const [savedForm, setSavedForm] = useState('');
  const [savedAssets, setSavedAssets] = useState({});
  /** Images picked but not saved yet: { assetType: { file, url } }, or null to remove one. */
  const [pending, setPending] = useState({});
  const [section, setSection] = useState('presets');
  const [screen, setScreen] = useState('home');
  const [mode, setMode] = useState('light');
  const [previewLang, setPreviewLang] = useState(isAr ? 'ar' : 'en');
  const [empty, setEmpty] = useState(false);
  const [textLang, setTextLang] = useState(isAr ? 'ar' : 'en');
  const [dialog, setDialog] = useState(null);

  const hydrating = user === undefined;
  const allowed = useMemo(() => ['admin', 'super_admin'].includes(String(user?.role || '').toLowerCase()), [user]);

  /** Takes over what the server now holds. */
  const adopt = useCallback(
    data => {
      const next = formFromPayload(data);
      setForm(next);
      setSavedForm(JSON.stringify(next));
      setSavedAssets(assetsFromPayload(data));
      setPending({});
      setMode(next.themeMode === 'dark' ? 'dark' : 'light');
      setTenantBranding(data);
    },
    [setTenantBranding],
  );

  // The provider hands out a new callback whenever it applies a brand; loading must not depend on it.
  const adoptRef = useRef(adopt);
  adoptRef.current = adopt;
  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      adoptRef.current((await api.get('/tenant/branding')).data);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!hydrating && allowed) load();
  }, [hydrating, allowed, load]);

  // ── Derived ────────────────────────────────────────────────────────────────
  const dirty = !!form && (JSON.stringify(form) !== savedForm || Object.keys(pending).length > 0);
  const branding = useMemo(() => {
    if (!form) return null;
    const out = brandingFromForm(form, savedAssets, baseImg);
    for (const [type, key] of ALL_ASSETS) if (type in pending) out[key] = pending[type]?.url || null;
    return out;
  }, [form, savedAssets, pending]);
  const errors = useMemo(() => (form ? formErrors(form) : []), [form]);
  const issues = useMemo(() => (branding ? contrastIssues(branding) : []), [branding]);
  const themes = useMemo(() => (branding ? { light: buildTheme(branding, 'light'), dark: buildTheme(branding, 'dark') } : null), [branding]);

  // ── Leaving with unsaved changes ───────────────────────────────────────────
  const askToLeave = useCallback(
    proceed =>
      setDialog({
        title: t('Leave without saving?', 'الخروج دون حفظ؟'),
        desc: t('Your branding changes will be lost.', 'ستفقد تغييرات الهوية التي لم تحفظها.'),
        confirmText: t('Discard changes', 'تجاهل التغييرات'),
        onConfirm: proceed,
      }),
    [t],
  );
  useEffect(() => {
    if (!dirty) return undefined;
    const onUnload = e => e.preventDefault();
    const onClick = e => {
      const link = e.target.closest?.('a[href]');
      if (!link || link.target === '_blank' || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const url = new URL(link.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      askToLeave(() => router.push(url.pathname + url.search + url.hash));
    };
    window.addEventListener('beforeunload', onUnload);
    document.addEventListener('click', onClick, true);
    return () => {
      window.removeEventListener('beforeunload', onUnload);
      document.removeEventListener('click', onClick, true);
    };
  }, [dirty, askToLeave, router]);

  // ── Editing ────────────────────────────────────────────────────────────────
  const setField = (key, value) => setForm(p => ({ ...p, [key]: value }));
  const setSetting = (group, key, value) => setForm(p => ({ ...p, settings: { ...p.settings, [group]: { ...p.settings[group], [key]: value } } }));
  const setText = (key, value) => setSetting('texts', textLang, { ...form.settings.texts[textLang], [key]: value });

  const openSection = id => {
    setSection(id);
    setScreen(SECTIONS.find(s => s[0] === id)[4]);
    setEmpty(false);
  };
  const pickImage = (type, file) => {
    if (!ACCEPTED_IMAGES.includes(file.type)) return toast.error(t('Use a PNG, JPG, WEBP or GIF image', 'استخدم صورة PNG أو JPG أو WEBP أو GIF'));
    if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return toast.error(t(`The image must be under ${MAX_UPLOAD_MB} MB`, `يجب ألا تتجاوز الصورة ${MAX_UPLOAD_MB} ميجابايت`));
    setPending(p => ({ ...p, [type]: { file, url: URL.createObjectURL(file) } }));
    setScreen(ASSET_PREVIEW[type]);
    setEmpty(false);
    return undefined;
  };
  const removeImage = (type, key) =>
    setPending(p => {
      const next = { ...p };
      if (savedAssets[key]) next[type] = null;
      else delete next[type];
      return next;
    });

  const save = async () => {
    if (errors.length) {
      openSection(errors[0].section);
      toast.error(t('Fix the fields marked in red first', 'صحّح الحقول المعلّمة بالأحمر أولًا'));
      return;
    }
    setSaving(true);
    try {
      for (const [type, image] of Object.entries(pending)) {
        if (image) {
          const body = new FormData();
          body.append('file', image.file);
          body.append('assetType', type);
          const { data } = await api.post('/tenant/branding/assets', body, { headers: { 'Content-Type': 'multipart/form-data' } });
          setSavedAssets(assetsFromPayload(data));
        } else {
          const { data } = await api.delete(`/tenant/branding/assets/${type}`);
          setSavedAssets(assetsFromPayload(data));
        }
        setPending(({ [type]: _done, ...rest }) => rest);
      }
      adopt((await api.patch('/tenant/branding', payloadFromForm(form))).data);
      toast.success(t('Saved. Clients see it the next time they open the app', 'تم الحفظ. سيراه عملاؤك عند فتح التطبيق'));
    } catch (e) {
      toast.error(errorText(e, t('Could not save', 'تعذّر الحفظ')));
    } finally {
      setSaving(false);
    }
  };

  const reset = async () => {
    setSaving(true);
    try {
      adopt((await api.post('/tenant/branding/reset')).data);
      toast.success(t('Back to the default look', 'رجع الشكل الافتراضي'));
    } catch (e) {
      toast.error(errorText(e, t('Could not reset', 'تعذّرت إعادة التعيين')));
    } finally {
      setSaving(false);
    }
  };
  const askToReset = () =>
    setDialog({
      title: t('Reset branding?', 'إعادة الهوية للافتراضي؟'),
      desc: t(
        'Your name, logos, images, colors, texts and app sections all return to the defaults, for all your clients. This cannot be undone.',
        'سيعود الاسم والشعارات والصور والألوان والنصوص وأقسام التطبيق إلى الافتراضي عند كل عملائك. لا يمكن التراجع عن ذلك.',
      ),
      confirmText: t('Reset', 'إعادة تعيين'),
      onConfirm: reset,
    });

  // ── States before the editor ───────────────────────────────────────────────
  if (!hydrating && !allowed) return <div className="p-8 text-center text-[var(--gm-muted)]">{t('Admins only', 'هذه الصفحة متاحة للمسؤول فقط')}</div>;
  if (loadError && !form) {
    return (
      <div className="grid place-items-center gap-3 p-16 text-center text-[var(--gm-ink-soft)]">
        {t('Could not load your branding.', 'تعذّر تحميل الهوية.')}
        <button onClick={load} className="h-10 rounded-xl border border-[var(--gm-line)] px-4 text-sm font-semibold hover:bg-[color-mix(in_srgb,var(--gm-ink)_4%,transparent)]">{t('Try again', 'إعادة المحاولة')}</button>
      </div>
    );
  }
  if (!form) return <div className="grid place-items-center p-16 text-[var(--gm-faint)]"><Loader2 className="animate-spin" /></div>;

  const invalid = Object.fromEntries(errors.map(e => [e.key, e.key === 'appName' ? t('Required', 'مطلوب') : t('Not valid', 'غير صحيح')]));
  const hasEmpty = PREVIEW_SCREENS.find(s => s[0] === screen)[3];

  const brandColors = [branding.colors.primary, branding.colors.secondary, branding.colors.accent || branding.colors.secondary];
  const assetFields = list =>
    list.map(([type, key, en, ar, hintEn, hintAr, background]) => (
      <AssetField key={type} title={t(en, ar)} hint={t(hintEn, hintAr)} url={branding[key]} background={background} isAr={isAr} onUpload={file => pickImage(type, file)} onRemove={() => removeImage(type, key)} library={{ assetType: type, brandColors, appName: branding.appName }} />
    ));
  const colorGroups = which => [
    ...COLOR_GROUPS[which].map(group => (
      <ColorGroup key={group.id} title={t(group.en, group.ar)}>
        {group.fields.map(([key, , en, ar]) => <ColorField key={key} label={t(en, ar)} value={form[key]} isAr={isAr} onChange={v => setField(key, v)} />)}
      </ColorGroup>
    )),
    ...AUTO_GROUPS[which].map(group => (
      <ColorGroup key={group.id} title={t(group.en, group.ar)} hint={t('Automatic follows your primary color', 'التلقائي يتبع لونك الأساسي')}>
        {group.fields.map(([key, en, ar, auto]) => (
          <ColorField key={key} label={t(en, ar)} value={form.settings.colors[key]} auto={auto(themes[which])} isAr={isAr} onChange={v => setSetting('colors', key, v)} />
        ))}
      </ColorGroup>
    )),
  ];
  const navRows = list =>
    form.settings.navigation[list].map(({ key, visible }) => {
      const reason = lockedReason(list, form.settings.navigation[list], key);
      return {
        key, visible, label: t(...NAV_LABELS[key]),
        locked: reason && (reason === 'min' ? t('At least two tabs must stay visible', 'يجب أن يبقى تبويبان على الأقل') : t('Profile always stays: it holds account settings', 'الملف الشخصي يبقى دائمًا لأن به إعدادات الحساب')),
      };
    });
  const navList = list => (
    <OrderList
      rows={navRows(list)}
      isAr={isAr}
      onMove={(i, step) => setSetting('navigation', list, moveEntry(form.settings.navigation[list], i, step))}
      onToggle={key => setSetting('navigation', list, form.settings.navigation[list].map(e => (e.key === key ? { ...e, visible: !e.visible } : e)))}
    />
  );

  const panels = {
    presets: () => (
      <Panel title={t('Ready-made themes', 'ثيمات جاهزة')} subtitle={t('Sets colors, fonts and shapes. Your name, logos and texts stay. Adjust anything after.', 'يضبط الألوان والخطوط والأشكال فقط. اسمك وشعارك ونصوصك كما هي، وتقدر تعدّل بعدها.')}>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-3">
          {PRESETS.map(p => {
            const selected = JSON.stringify(applyPreset(form, p)) === JSON.stringify(form);
            const dark = p.flat.themeMode === 'dark';
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setForm(f => applyPreset(f, p));
                  setMode(dark ? 'dark' : 'light');
                }}
                className={`overflow-hidden rounded-2xl border text-start transition-shadow hover:shadow-md ${selected ? 'border-[var(--color-primary-500)] ring-2 ring-[color-mix(in_srgb,var(--color-primary-500)_22%,transparent)]' : 'border-[var(--gm-line)]'}`}
              >
                <div className="h-14 p-2.5" style={{ background: `linear-gradient(135deg, ${dark ? p.flat.darkPrimaryColor : p.flat.primaryColor}, ${p.flat.secondaryColor})` }} />
                <div className="flex items-center gap-1.5 p-2.5" style={{ background: dark ? p.flat.darkBackgroundColor : p.flat.backgroundColor }}>
                  <span className="flex-1 text-xs font-bold" style={{ color: dark ? p.flat.darkTextPrimaryColor : p.flat.textPrimaryColor }}>{t(p.en, p.ar)}</span>
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: p.flat.accentColor }} />
                </div>
              </button>
            );
          })}
        </div>
      </Panel>
    ),
    identity: () => (
      <>
        <Panel title={t('Names', 'الأسماء')} subtitle={t('Shown on the password screen, headers, menu and the About card', 'تظهر في شاشة كلمة المرور والشريط العلوي والقائمة وبطاقة "عن التطبيق"')}>
          <div className="grid gap-4 md:grid-cols-2">
            {IDENTITY_FIELDS.map(([key, en, ar, max]) => (
              <TextField key={key} label={t(en, ar)} value={form[key]} maxLength={max} error={invalid[key]} onFocus={() => setScreen(key === 'shortName' ? 'home' : key === 'companyName' ? 'profile' : 'password')} onChange={v => setField(key, v)} />
            ))}
          </div>
        </Panel>
        <Panel title={t('Logos', 'الشعارات')} subtitle={t(`PNG, JPG, WEBP or GIF, up to ${MAX_UPLOAD_MB} MB. Applied when you save.`, `‏PNG أو JPG أو WEBP أو GIF، حتى ${MAX_UPLOAD_MB} ميجابايت. تُطبّق عند الحفظ.`)}>
          <div className="space-y-3">{assetFields(LOGO_ASSETS)}</div>
          <div onFocusCapture={() => setScreen('loading')} onClick={() => setScreen('loading')}>
            <ColorField label={t('Loading screen background', 'خلفية شاشة التحميل')} value={form.settings.colors.loadingBackground} auto={themes.light.loadingBackground} isAr={isAr} onChange={v => setSetting('colors', 'loadingBackground', v)} />
          </div>
        </Panel>
      </>
    ),
    colors: () => (
      <Panel title={t('Colors', 'الألوان')} subtitle={t('Press a circle to pick, or type the code', 'اضغط على الدائرة لاختيار لون أو اكتب الكود')}>
        <div className="space-y-2">
          <div className="text-xs font-semibold text-[var(--gm-ink-soft)]">{t('Clients see', 'الوضع عند العملاء')}</div>
          <Segmented
            label={t('Clients see', 'الوضع عند العملاء')}
            value={form.themeMode}
            options={THEME_MODES.map(([k, en, ar]) => [k, t(en, ar)])}
            onChange={v => {
              setField('themeMode', v);
              if (v !== 'system') setMode(v);
            }}
          />
        </div>
        <div className="space-y-2">
          <div className="text-xs font-semibold text-[var(--gm-ink-soft)]">{t('Palette to edit', 'الألوان التي تعدّلها')}</div>
          <Segmented label={t('Palette to edit', 'الألوان التي تعدّلها')} value={mode} options={[['light', t('Light colors', 'ألوان الفاتح')], ['dark', t('Dark colors', 'ألوان الداكن')]]} onChange={setMode} />
          {form.themeMode !== 'system' && form.themeMode !== mode ? (
            <p className="text-xs text-amber-700 dark:text-amber-300">{t('Clients will not see this palette with the current choice above.', 'لن يرى عملاؤك هذه الألوان مع الاختيار الحالي بالأعلى.')}</p>
          ) : null}
        </div>
        {colorGroups(mode)}
      </Panel>
    ),
    style: () => (
      <>
        <Panel title={t('Fonts', 'الخطوط')}>
          {[['arabicFontFamily', 'Arabic font', 'الخط العربي', ARABIC_FONTS, 'تدريبك يبدأ اليوم 123', 'ar'], ['fontFamily', 'English font', 'الخط الإنجليزي', LATIN_FONTS, 'Your training starts today 123', 'en']].map(([key, en, ar, fonts, sample, lang]) => (
            <div key={key}>
              <div className="mb-2 text-xs font-semibold text-[var(--gm-ink-soft)]">{t(en, ar)}</div>
              <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label={t(en, ar)}>
                {fonts.map(font => (
                  <button
                    key={font}
                    type="button"
                    aria-pressed={form[key] === font}
                    onClick={() => {
                      setField(key, font);
                      setPreviewLang(lang);
                    }}
                    className={`rounded-xl border p-3 text-start ${form[key] === font ? 'border-[var(--color-primary-500)] ring-2 ring-[color-mix(in_srgb,var(--color-primary-500)_18%,transparent)]' : 'border-[var(--gm-line)] hover:bg-[color-mix(in_srgb,var(--gm-ink)_4%,transparent)]'}`}
                  >
                    <div className="text-[11px] text-[var(--gm-muted)]">{font}</div>
                    <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="text-base text-[var(--gm-ink)]" style={{ fontFamily: previewFont(font) }}>{sample}</div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </Panel>
        <Panel title={t('Shape', 'الشكل')}>
          {STYLE_FIELDS.map(([key, en, ar, options]) => (
            <div key={key}>
              <div className="mb-2 text-xs font-semibold text-[var(--gm-ink-soft)]">{t(en, ar)}</div>
              <Segmented label={t(en, ar)} value={form.settings.style[key]} options={options.map(([k, e, a]) => [k, t(e, a)])} onChange={v => setSetting('style', key, v)} />
            </div>
          ))}
          <div>
            <div className="mb-3 text-xs font-semibold text-[var(--gm-ink-soft)]">{t('Corner roundness', 'استدارة الحواف')}</div>
            <div className="grid gap-5 sm:grid-cols-3">
              {RADIUS_FIELDS.map(([key, en, ar, min, max]) => <RadiusSlider key={key} label={t(en, ar)} value={form[key]} min={min} max={max} color={branding.colors.primary} onChange={v => setField(key, v)} />)}
            </div>
          </div>
        </Panel>
      </>
    ),
    images: () => (
      <Panel title={t('Images', 'الصور')} subtitle={t(`Up to ${MAX_UPLOAD_MB} MB each. Photos are tinted with your header color so text stays readable.`, `حتى ${MAX_UPLOAD_MB} ميجابايت للصورة. تُغطّى الصور بلون الشريط العلوي ليبقى النص واضحًا.`)}>
        <div className="space-y-3">{assetFields(IMAGE_ASSETS)}</div>
      </Panel>
    ),
    texts: () => (
      <Panel title={t('Texts in the app', 'نصوص التطبيق')} subtitle={t("Leave a field empty to keep the app's own wording", 'اترك الحقل فارغًا ليبقى نص التطبيق كما هو')}>
        <Segmented
          label={t('Language', 'اللغة')}
          value={textLang}
          options={[['ar', 'العربية'], ['en', 'English']]}
          onChange={v => {
            setTextLang(v);
            setPreviewLang(v);
          }}
        />
        <div className="grid gap-4 md:grid-cols-2">
          {TEXT_FIELDS.map(([key, max, en, ar, target, defaultEn, defaultAr]) => (
            <TextField
              key={key}
              label={t(en, ar)}
              value={form.settings.texts[textLang][key]}
              placeholder={textLang === 'ar' ? defaultAr : defaultEn}
              maxLength={max}
              multiline={max > 80}
              dir={textLang === 'ar' ? 'rtl' : 'ltr'}
              onFocus={() => {
                setScreen(target);
                setEmpty(key.startsWith('empty'));
                setPreviewLang(textLang);
              }}
              onChange={v => setText(key, v)}
            />
          ))}
        </div>
      </Panel>
    ),
    contact: () => (
      <Panel title={t('How clients reach you', 'كيف يتواصل معك العملاء')} subtitle={t('Shown on the password screen and the profile. Empty ones are hidden.', 'تظهر في شاشة كلمة المرور والملف الشخصي. الفارغ منها لا يظهر.')}>
        <div className="grid gap-4 md:grid-cols-2">
          {CONTACT_FIELDS.map(([key, en, ar, max, type]) => (
            <TextField key={key} label={t(en, ar)} value={form[key]} type={type === 'url' ? 'text' : type} dir="ltr" maxLength={max} error={invalid[key]} onChange={v => setField(key, v)} />
          ))}
          {SOCIAL_FIELDS.map(([key, en, ar, example]) => (
            <TextField key={key} label={t(en, ar)} value={form.settings.contact[key]} placeholder={example} dir="ltr" maxLength={300} error={invalid[key]} onChange={v => setSetting('contact', key, v)} />
          ))}
        </div>
      </Panel>
    ),
    navigation: () => (
      <>
        <Panel title={t('Bottom tabs', 'التبويبات السفلية')} subtitle={t('The first visible tab is the screen the app opens on', 'أول تبويب ظاهر هو الشاشة التي يفتح عليها التطبيق')}>{navList('tabs')}</Panel>
        <Panel title={t('Menu', 'القائمة')} subtitle={t('Opens from the middle button. Hidden sections cannot be opened by clients.', 'تفتح من الزر الأوسط. الأقسام المخفية لا يستطيع العملاء فتحها.')}>{navList('menu')}</Panel>
      </>
    ),
  };

  return (
    <div className="gm-surface rs-scope app-stack relative pb-8">
      <IntakeHero
        icon={Palette}
        title={t('Theme & Branding', 'الهوية والمظهر')}
        subtitle={t('What you save here appears in the mobile app for your clients only', 'ما تحفظه هنا يظهر في تطبيق الموبايل لعملائك أنت فقط')}
        extra={(
          <div className="flex flex-wrap items-center gap-2 max-sm:w-full max-sm:[&>.rs-cta]:ms-auto">
            {dirty && (
              <span role="status" className="flex items-center gap-1.5 rounded-full border border-amber-300/60 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />
                {t('Unsaved changes', 'تغييرات غير محفوظة')}
              </span>
            )}
            <button type="button" onClick={() => (dirty ? askToLeave(load) : load())} disabled={loading || saving} className="rs-btn disabled:opacity-50" aria-label={t('Refresh', 'تحديث')}>
              <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} aria-hidden /> <span className="max-sm:hidden">{t('Refresh', 'تحديث')}</span>
            </button>
            <button type="button" onClick={askToReset} disabled={saving} className="rs-btn disabled:opacity-50" aria-label={t('Reset', 'افتراضي')}>
              <RotateCcw className="size-4" aria-hidden /> <span className="max-sm:hidden">{t('Reset', 'افتراضي')}</span>
            </button>
            <button type="button" onClick={save} disabled={saving || !dirty} className="rs-cta disabled:cursor-not-allowed disabled:opacity-50">
              {saving ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />} <span>{t('Save', 'حفظ')}</span>
            </button>
          </div>
        )}
      />

      <div role="tablist" aria-label={t('Branding sections', 'أقسام الهوية')} className="rs-seg" style={{ flexWrap: 'wrap', height: 'auto', width: 'fit-content', maxWidth: '100%' }}>
        {SECTIONS.map(([id, en, ar, Icon]) => {
          const on = section === id;
          const bad = errors.some(e => e.section === id);
          return (
            <button key={id} type="button" role="tab" aria-selected={on} onClick={() => openSection(id)} className={`rs-seg__btn${on ? ' is-on' : ''}`}>
              {on && <motion.span layoutId="branding-tab-pill" className="rs-seg__pill" transition={{ type: 'spring', stiffness: 520, damping: 38 }} />}
              <Icon className="size-3.5" aria-hidden />
              <span>{t(en, ar)}</span>
              {bad ? <span className="h-1.5 w-1.5 rounded-full bg-red-500" aria-label={t('Has errors', 'به أخطاء')} /> : null}
            </button>
          );
        })}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-5">{panels[section]()}</div>

        <aside className="space-y-4 lg:sticky lg:top-6">
          <section className="gm-panel space-y-4 p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-[15px] font-bold text-[var(--gm-ink)]">
                <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" /></span>
                {t('Live preview', 'معاينة حية')}
              </h2>
              <div className="flex gap-1">
                <button type="button" onClick={() => setPreviewLang(l => (l === 'ar' ? 'en' : 'ar'))} className="h-8 rounded-lg border border-[var(--gm-line)] px-2.5 text-xs font-bold text-[var(--gm-ink-soft)] hover:bg-[color-mix(in_srgb,var(--gm-ink)_7%,transparent)]" aria-label={t('Preview language', 'لغة المعاينة')}>
                  {previewLang === 'ar' ? 'EN' : 'عربي'}
                </button>
                <button type="button" aria-pressed={mode === 'dark'} onClick={() => setMode(m => (m === 'dark' ? 'light' : 'dark'))} className="grid h-8 w-8 place-items-center rounded-lg border border-[var(--gm-line)] text-[var(--gm-ink-soft)] hover:bg-[color-mix(in_srgb,var(--gm-ink)_7%,transparent)]" aria-label={t('Dark preview', 'معاينة الوضع الداكن')}>
                  {mode === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1" role="group" aria-label={t('Screen', 'الشاشة')}>
              {PREVIEW_SCREENS.map(([id, en, ar]) => (
                <button key={id} type="button" aria-pressed={screen === id} onClick={() => setScreen(id)} className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors ${screen === id ? 'bg-[var(--color-primary-600)] text-white shadow-sm' : 'bg-[color-mix(in_srgb,var(--gm-ink)_6%,transparent)] text-[var(--gm-ink-soft)] hover:bg-[color-mix(in_srgb,var(--gm-ink)_12%,transparent)]'}`}>{t(en, ar)}</button>
              ))}
            </div>
            {hasEmpty ? (
              <label className="flex items-center gap-2 text-xs text-[var(--gm-ink-soft)]">
                <input type="checkbox" checked={empty} onChange={e => setEmpty(e.target.checked)} /> {t('Show it empty', 'اعرضها فارغة')}
              </label>
            ) : null}
            {screen === 'email' ? <p className="text-xs text-[var(--gm-muted)]">{t('On a phone that never signed in, this screen has the neutral look until the email is entered.', 'على هاتف لم يسجّل الدخول من قبل، تظهر هذه الشاشة بالشكل العام إلى أن يُكتب البريد.')}</p> : null}
            <PhoneMockup branding={branding} mode={mode} screen={screen} lang={previewLang} empty={empty && !!hasEmpty} />
          </section>

          <section className={`rounded-2xl border p-4 text-xs ${issues.length ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-200' : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-400/25 dark:bg-emerald-400/10 dark:text-emerald-200'}`}>
            <div className="flex items-center gap-2 font-bold">
              {issues.length ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
              {issues.length ? t('Hard to read', 'قراءة صعبة') : t('Text is readable everywhere', 'النصوص واضحة في كل مكان')}
            </div>
            {issues.length ? (
              <ul className="mt-2 space-y-1">
                {issues.map(i => (
                  <li key={i.mode + i.id} className="flex justify-between gap-3">
                    <span>{t(i.en, i.ar)}{form.themeMode === 'system' ? ` (${i.mode === 'dark' ? t('dark', 'داكن') : t('light', 'فاتح')})` : ''}</span>
                    <span dir="ltr" className="shrink-0 font-mono">{i.ratio.toFixed(1)} / {i.min}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        </aside>
      </div>

      <ConfirmDialog open={!!dialog} cancelText={t('Cancel', 'إلغاء')} {...dialog} onClose={() => setDialog(null)} />
    </div>
  );
}

function ColorGroup({ title, hint, children }) {
  return (
    <div>
      <div className="mb-2.5 flex flex-wrap items-baseline gap-x-2">
        <h3 className="text-xs font-bold text-[var(--gm-ink-soft)]">{title}</h3>
        {hint ? <span className="text-xs text-[var(--gm-muted)]">{hint}</span> : null}
      </div>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(185px,1fr))] gap-2.5">{children}</div>
    </div>
  );
}

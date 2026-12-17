'use client';

import React, { createContext, useContext, useMemo } from 'react';
import {
  Apple, ArrowLeft, ArrowRight, BarChart2, Bell, BookOpen, CalendarDays, Calculator, Check, ChefHat, ClipboardList, Dumbbell, Facebook, Globe,
  Headphones, Instagram, Lock, Mail, Menu, MessageCircle, Phone, Send, Settings, Sparkles, StickyNote, UserCircle, Users, UtensilsCrossed, X, Youtube, Music2, Loader2, Wallet,
} from 'lucide-react';
import { BRAND_LOGO_SRC } from '@/lib/brand';
import { DEFAULT_APP_NAME, buildTheme, contrastRatio, withAlpha } from '@/lib/tenant/brandTheme.mjs';
import { NAV_LABELS, TEXT_FIELDS } from './branding-options.mjs';
import { previewFont } from './preview-fonts';

/** [id, English, Arabic, has an empty state] */
export const PREVIEW_SCREENS = [
  ['email', 'Email', 'البريد'],
  ['password', 'Password', 'كلمة المرور'],
  ['loading', 'Loading', 'التحميل'],
  ['home', 'Home', 'الرئيسية'],
  ['workout', 'Workout', 'التمرين', true],
  ['meals', 'Meals', 'الوجبات', true],
  ['recipes', 'Recipes', 'الوصفات', true],
  ['reminders', 'Reminders', 'التذكيرات', true],
  ['chat', 'Chat', 'الدردشة', true],
  ['notifications', 'Inbox', 'الوارد', true],
  ['profile', 'Profile', 'الملف الشخصي'],
  ['menu', 'Menu', 'القائمة'],
];

const NAV_ICONS = {
  MyWorkouts: Dumbbell, Chat: MessageCircle, Workspace: CalendarDays, MyNutrition: UtensilsCrossed,
  notifications: Mail, ChatSettings: Settings, calculator: Calculator, MyProfile: UserCircle, MyStats: BarChart2, WeeklyReport: ClipboardList, MyRecipes: ChefHat, MyReminders: Bell, MyWallet: Wallet,
};
const TAB_OF_SCREEN = { home: 'MyWorkouts', workout: 'MyWorkouts', meals: 'MyNutrition', chat: 'Chat' };
const SAMPLE_EMAIL = 'client@email.com';

const Ctx = createContext(null);
const useApp = () => useContext(Ctx);

const gradient = colors => `linear-gradient(135deg, ${colors.join(', ')})`;
const photo = (url, tint) => `${tint}, url("${String(url).replace(/["\\]/g, encodeURIComponent)}") center / cover`;
const softOn = (theme, color) => `color-mix(in srgb, ${color} 12%, ${theme.card})`;

/** The same three card looks the app draws. */
function cardLook(theme) {
  const { card } = theme.style;
  const dark = theme.isDark ? '#000000' : '#64748b';
  return {
    background: theme.card,
    borderRadius: theme.radius.card,
    border: `1px solid ${card === 'raised' ? (theme.isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.9)') : card === 'outlined' ? theme.border : 'transparent'}`,
    boxShadow: card === 'raised' && theme.shadow ? `3px 5px 12px ${withAlpha(dark, 0.22 * theme.shadow)}` : 'none',
  };
}

// ── Shared pieces ────────────────────────────────────────────────────────────
function Logo({ on, size, uri, radius = Math.round(size * 0.22) }) {
  const { b, theme } = useApp();
  const light = b.logoLightUrl || b.logoDarkUrl;
  const dark = b.logoDarkUrl || b.logoLightUrl;
  const src = uri || (contrastRatio(on || theme.card, '#ffffff') > 2.2 ? dark : light) || (b.appName === DEFAULT_APP_NAME ? BRAND_LOGO_SRC : null);
  const box = { width: size, height: size, borderRadius: radius, flexShrink: 0 };
  // eslint-disable-next-line @next/next/no-img-element
  if (src) return <img src={src} alt={b.appName} style={{ ...box, objectFit: 'contain' }} />;
  return (
    <div style={{ ...box, display: 'grid', placeItems: 'center', background: theme.primaryScale[50], color: theme.primaryScale.ink, fontSize: size * 0.36, fontWeight: 700 }}>
      {b.appName.split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase()}
    </div>
  );
}

function Card({ children, style }) {
  const { theme } = useApp();
  return <div style={{ ...cardLook(theme), padding: 12, ...style }}>{children}</div>;
}

function Button({ children, arrow }) {
  const { theme, rtl } = useApp();
  const { button } = theme;
  const Arrow = rtl ? ArrowLeft : ArrowRight;
  return (
    <div
      style={{
        height: 38, borderRadius: theme.radius.button, background: gradient(button.colors), color: button.text, fontSize: 12, fontWeight: 700,
        border: button.borderWidth ? `${button.borderWidth}px solid ${button.borderColor}` : 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, flexShrink: 0,
      }}
    >
      {children}
      {arrow ? <Arrow size={13} strokeWidth={2.5} /> : null}
    </div>
  );
}

function Field({ Icon, label, value }) {
  const { theme } = useApp();
  return (
    <div style={{ marginTop: 12 }}>
      <div style={{ fontSize: 9.5, fontWeight: 600, color: theme.textSub, marginBottom: 5 }}>{label}</div>
      <div style={{ height: 36, borderRadius: theme.radius.card, border: `1px solid ${theme.border}`, background: theme.card, display: 'flex', alignItems: 'center', gap: 8, padding: '0 10px', color: theme.text, fontSize: 11.5 }}>
        <Icon size={13} color={theme.textMuted} />
        {value}
      </div>
    </div>
  );
}

function Badge({ children, tone = 'accent' }) {
  const { theme } = useApp();
  const secondary = tone === 'secondary';
  return (
    <span style={{ background: secondary ? theme.secondary : theme.accent, color: secondary ? theme.onSecondary : theme.onAccent, fontSize: 8, fontWeight: 700, borderRadius: 99, padding: '1.5px 5px', lineHeight: '12px' }}>
      {children}
    </span>
  );
}

function Empty({ Icon, title, hint }) {
  const { theme } = useApp();
  return (
    <Card style={{ padding: '26px 18px', textAlign: 'center' }}>
      <div style={{ width: 46, height: 46, borderRadius: theme.radius.card, margin: '0 auto 10px', display: 'grid', placeItems: 'center', background: theme.primaryScale[50] }}>
        <Icon size={20} color={theme.primaryScale[300]} />
      </div>
      <div style={{ fontSize: 13, fontWeight: 700, color: theme.text }}>{title}</div>
      {hint ? <div style={{ fontSize: 10, color: theme.textMuted, marginTop: 5, lineHeight: 1.6 }}>{hint}</div> : null}
    </Card>
  );
}

/** A missing photo: the organization's default picture, or the app's own icon. */
function Picture({ Icon, size = 18, style }) {
  const { b, theme } = useApp();
  return (
    <div
      style={{
        display: 'grid', placeItems: 'center', flexShrink: 0, overflow: 'hidden', borderRadius: theme.radius.border,
        background: b.placeholderImageUrl ? `url("${b.placeholderImageUrl}") center / cover` : theme.primaryScale[50], ...style,
      }}
    >
      {b.placeholderImageUrl ? null : <Icon size={size} color={theme.primaryScale[300]} />}
    </div>
  );
}

/** iPhone-style status bar: the time, then signal, Wi-Fi and battery, around the Dynamic Island. */
function StatusBar({ color }) {
  return (
    <div dir="ltr" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 22px 0 28px', height: 38, fontSize: 11.5, fontWeight: 700, color, flexShrink: 0, fontFamily: '-apple-system, "SF Pro Text", "Inter", system-ui, sans-serif', letterSpacing: '-0.01em' }}>
      <span>9:41</span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <svg width="15" height="10" viewBox="0 0 17 11" fill={color} aria-hidden>
          <rect x="0" y="7" width="3" height="4" rx="1" />
          <rect x="4.5" y="5" width="3" height="6" rx="1" />
          <rect x="9" y="2.5" width="3" height="8.5" rx="1" />
          <rect x="13.5" y="0" width="3" height="11" rx="1" />
        </svg>
        <svg width="14" height="10" viewBox="0 0 16 11" fill={color} aria-hidden>
          <path d="M8 2.4c2.1 0 4 .8 5.5 2.1l1.1-1.1A9.3 9.3 0 0 0 8 .8 9.3 9.3 0 0 0 1.4 3.4l1.1 1.1A7.8 7.8 0 0 1 8 2.4Z" />
          <path d="M8 5.5c1.3 0 2.4.5 3.3 1.2l1.1-1.1A6.3 6.3 0 0 0 8 3.9c-1.7 0-3.2.6-4.4 1.7l1.1 1.1c.9-.7 2-1.2 3.3-1.2Z" />
          <path d="M8 8.4c.5 0 1 .2 1.3.5L8 10.2 6.7 8.9c.3-.3.8-.5 1.3-.5Z" />
        </svg>
        <svg width="24" height="11" viewBox="0 0 27 12" fill="none" aria-hidden>
          <rect x="0.5" y="0.5" width="22" height="11" rx="3.2" stroke={color} strokeOpacity="0.4" />
          <rect x="2" y="2" width="16" height="8" rx="1.8" fill={color} />
          <path d="M24.5 4v4c.8-.3 1.3-1.1 1.3-2s-.5-1.7-1.3-2Z" fill={color} fillOpacity="0.45" />
        </svg>
      </span>
    </div>
  );
}

function Header({ Icon, title, subtitle, logo, tabs, children }) {
  const { b, theme } = useApp();
  const { colors, text } = theme.header;
  const [from, middle, to] = colors;
  const background = b.headerImageUrl
    ? photo(b.headerImageUrl, `linear-gradient(135deg, ${withAlpha(from, 0.82)}, ${withAlpha(middle, 0.68)}, ${withAlpha(to, 0.82)})`)
    : gradient(colors);
  // Same build as the app's ScreenHeader, at phone-preview scale: a floating card with a light rim.
  const glass = {
    background: withAlpha(text, 0.16), border: `1px solid ${withAlpha(text, 0.45)}`, display: 'grid', placeItems: 'center', flexShrink: 0,
    boxShadow: `1.5px 2px 4px ${withAlpha(theme.primaryScale[900] || '#0f172a', 0.3 * (theme.shadow ?? 1))}`,
  };
  const radius = Math.max(14, theme.radius.card * 1.1);
  return (
    <div style={{ margin: '0 4px', borderRadius: radius, boxShadow: `3px 5px 10px ${withAlpha(theme.primaryScale[900] || '#0f172a', 0.4 * (theme.shadow ?? 1))}`, flexShrink: 0 }}>
    <div style={{ position: 'relative', overflow: 'hidden', background, color: text, borderRadius: radius, border: `1px solid ${withAlpha(text, 0.38)}`, paddingBottom: tabs || children ? 9 : 0 }}>
      <div style={{ position: 'absolute', width: 190, height: 190, borderRadius: 999, top: -28, insetInlineStart: -54, background: withAlpha(text, 0.06), pointerEvents: 'none' }} />
      <div style={{ position: 'absolute', width: 130, height: 130, borderRadius: 999, bottom: -28, insetInlineEnd: -40, background: withAlpha(text, 0.04), pointerEvents: 'none' }} />
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 8, padding: '9px 11px' }}>
        <div style={{ ...glass, width: 32, height: 32, borderRadius: 11 }}>{logo ? <Logo on={from} size={26} radius={8} /> : <Icon size={14} strokeWidth={2} />}</div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 13.5, fontWeight: 900, lineHeight: 1.45, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</div>
          <div style={{ fontSize: 7.5, fontWeight: 500, color: withAlpha(text, 0.8), overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{subtitle}</div>
        </div>
        {logo ? [Headphones, StickyNote].map((I, i) => (
          <div key={i} style={{ ...glass, width: 32, height: 32, borderRadius: 11 }}><I size={13} /></div>
        )) : null}
      </div>
      {tabs || children ? <div style={{ position: 'relative', height: 1, margin: '0 11px 8px', background: withAlpha(text, 0.18) }} /> : null}
      {tabs ? (
        <div style={{ position: 'relative', display: 'flex', gap: 5, padding: '0 11px' }}>
          {tabs.map(([label, count], i) => (
            <div
              key={label}
              style={{
                display: 'flex', alignItems: 'center', gap: 4, fontSize: 9, fontWeight: 700, padding: '5px 9px', borderRadius: theme.radius.card,
                background: i ? withAlpha(text, 0.1) : theme.card, color: i ? withAlpha(text, 0.7) : theme.primaryScale[700], border: `1px solid ${withAlpha(text, 0.28)}`,
              }}
            >
              {label}
              {count ? (i ? <span style={{ opacity: 0.7 }}>{count}</span> : <Badge>{count}</Badge>) : null}
            </div>
          ))}
        </div>
      ) : null}
      {children}
    </div>
    </div>
  );
}

// ── Sign-in and loading ──────────────────────────────────────────────────────
function SignIn({ step }) {
  const { b, theme, tr, text, lang } = useApp();
  const { colors, text: ink } = theme.header;
  const [from, middle, to] = colors;
  const background = b.loginBackgroundUrl
    ? photo(b.loginBackgroundUrl, `linear-gradient(160deg, ${withAlpha(from, 0.78)}, ${withAlpha(middle, 0.6)}, ${withAlpha(to, 0.86)})`)
    : `radial-gradient(circle at 10% 0%, ${withAlpha(theme.secondary, 0.35)} 0 90px, transparent 91px), ${gradient(colors)}`;
  const password = step === 'password';
  const Back = lang === 'ar' ? ArrowRight : ArrowLeft;
  const contacts = [
    [b.supportEmail, Mail], [b.supportPhone, Phone], [b.contact.whatsapp, MessageCircle], [b.websiteUrl, Globe], [b.contact.facebook, Facebook], [b.contact.instagram, Instagram],
    [b.contact.x, X], [b.contact.tiktok, Music2], [b.contact.youtube, Youtube], [b.contact.telegram, Send],
  ].filter(([value]) => value);

  return (
    <>
      <div style={{ background, color: ink, flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', paddingBottom: 28, overflow: 'hidden' }}>
        <StatusBar color={ink} />
        <div style={{ padding: '6px 16px 0', display: 'flex', alignItems: 'center', gap: 9 }}>
          <div style={{ padding: 3, borderRadius: theme.radius.card, border: `1px solid ${withAlpha(ink, 0.4)}`, background: withAlpha(ink, 0.16) }}>
            <Logo on={from} size={32} radius={theme.radius.border} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 12, fontWeight: 700 }}>{b.appName}</div>
            <div style={{ fontSize: 8.5, opacity: 0.8 }}>{b.tagline}</div>
          </div>
        </div>
        <div style={{ textAlign: 'center', padding: '14px 20px 0' }}>
          <div style={{ fontSize: 20, fontWeight: 800, lineHeight: 1.35 }}>{b.texts[lang].welcomeTitle || tr('Achieve your goals faster.', 'حقّق أهدافك بسرعة أكبر.')}</div>
          <div style={{ width: 30, height: 2, borderRadius: 2, background: withAlpha(ink, 0.6), margin: '8px auto' }} />
          <div style={{ fontSize: 10, opacity: 0.88, lineHeight: 1.6 }}>{text('welcomeSubtitle')}</div>
        </div>
        <div style={{ display: 'flex', gap: 7, padding: '12px 16px 0', marginTop: 'auto' }}>
          {[[Dumbbell, tr('Personal plans', 'خطط مخصصة')], [Apple, tr('Tracking', 'تتبع')], [Users, tr('Coaching', 'متابعة')]].map(([I, label]) => (
            <div key={label} style={{ flex: 1, textAlign: 'center', fontSize: 8.5, fontWeight: 700, padding: '8px 3px', borderRadius: theme.radius.card, border: `1px solid ${withAlpha(ink, 0.22)}`, background: withAlpha(ink, 0.16) }}>
              <I size={12} style={{ margin: '0 auto 4px', opacity: 0.8 }} />
              {label}
            </div>
          ))}
        </div>
      </div>
      <div style={{ background: theme.background, marginTop: -14, borderRadius: `${theme.radius.card * 1.75}px ${theme.radius.card * 1.75}px 0 0`, padding: '16px 18px 18px' }}>
        <div style={{ fontSize: 15, fontWeight: 800, color: theme.text }}>{password ? text('loginTitle') : tr('Enter your email', 'أدخل بريدك الإلكتروني')}</div>
        {password ? (
          <>
            <div style={{ marginTop: 10, height: 32, borderRadius: theme.radius.card, border: `1px solid ${theme.primaryScale[200]}`, background: theme.primaryScale[50], display: 'flex', alignItems: 'center', gap: 7, padding: '0 10px', fontSize: 10, color: theme.text }}>
              <Back size={12} color={theme.primaryScale.ink} />
              <span style={{ flex: 1 }}>{SAMPLE_EMAIL}</span>
              <b style={{ color: theme.primaryScale.ink }}>{tr('Change', 'تغيير')}</b>
            </div>
            <Field Icon={Lock} label={tr('Password', 'كلمة المرور')} value="••••••••" />
            <div style={{ fontSize: 9.5, fontWeight: 600, color: theme.primaryScale.ink, margin: '8px 0 10px' }}>{tr('Forgot password?', 'نسيت كلمة المرور؟')}</div>
            <Button arrow>{text('loginButton')}</Button>
            <div style={{ fontSize: 9, color: theme.textMuted, textAlign: 'center', marginTop: 10 }}>{text('loginHelp')}</div>
            {contacts.length ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 6, marginTop: 9 }}>
                {contacts.map(([value, I]) => (
                  <div key={value} style={{ width: 24, height: 24, borderRadius: 99, display: 'grid', placeItems: 'center', background: theme.primaryScale[50] }}><I size={11} color={theme.primaryScale.ink} /></div>
                ))}
              </div>
            ) : null}
          </>
        ) : (
          <>
            <Field Icon={Mail} label={tr('Email', 'البريد الإلكتروني')} value={SAMPLE_EMAIL} />
            <div style={{ height: 14 }} />
            <Button arrow>{tr('Next', 'التالي')}</Button>
            <div style={{ fontSize: 9.5, fontWeight: 600, color: theme.primaryScale.ink, textAlign: 'center', marginTop: 12 }}>{tr('Have a license key?', 'لديك مفتاح ترخيص؟')}</div>
          </>
        )}
      </div>
    </>
  );
}

function Loading() {
  const { b, theme } = useApp();
  const background = theme.loadingBackground;
  const ink = contrastRatio(background, '#ffffff') >= 3 ? '#ffffff' : '#0f172a';
  return (
    <div style={{ flex: 1, background, color: ink, display: 'flex', flexDirection: 'column' }}>
      <StatusBar color={ink} />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 13, paddingBottom: 40 }}>
        <Logo on={background} uri={b.splashLogoUrl} size={88} radius={16} />
        <div style={{ fontSize: 15, fontWeight: 700 }}>{b.appName}</div>
        <Loader2 size={24} className="animate-spin" color={contrastRatio(background, theme.primary) >= 2 ? theme.primary : ink} />
      </div>
    </div>
  );
}

// ── Screens after sign-in ────────────────────────────────────────────────────
function WorkoutHeader() {
  const { b, theme, tr, text } = useApp();
  const ink = theme.header.text;
  return (
    <Header logo title={tr('My Workouts', 'تماريني')} subtitle={`${b.shortName} · ${text('homeWelcome')}`}>
      <div style={{ position: 'relative', display: 'flex', gap: 5, padding: '0 11px' }}>
        {tr(['SAT', 'SUN', 'MON', 'TUE', 'WED'], ['سبت', 'أحد', 'إثنين', 'ثلاثاء', 'أربعاء']).map((day, i) => (
          <div
            key={day}
            style={{
              flex: 1, textAlign: 'center', padding: '6px 0', borderRadius: theme.radius.card, fontSize: 8, fontWeight: 700,
              background: i === 2 ? theme.card : withAlpha(ink, 0.1), color: i === 2 ? theme.primaryScale[700] : withAlpha(ink, 0.7), border: `1px solid ${withAlpha(ink, 0.22)}`,
            }}
          >
            {day}
            <div style={{ fontSize: 13 }}>{12 + i}</div>
          </div>
        ))}
      </div>
    </Header>
  );
}

function Home() {
  const { theme, tr } = useApp();
  const items = tr(['Bench press', 'Shoulder press', 'Cable row'], ['ضغط البنش', 'ضغط الكتف', 'سحب الكابل']);
  return (
    <>
      <Card style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 12.5, fontWeight: 700, color: theme.text }}>{tr('Push day', 'يوم الدفع')}</div>
          <div style={{ fontSize: 9.5, color: theme.textSub }}>{tr('3 exercises · 45 min', '3 تمارين · 45 دقيقة')}</div>
          <div style={{ height: 5, borderRadius: 9, background: theme.soft, marginTop: 8, overflow: 'hidden' }}>
            <div style={{ width: '40%', height: '100%', background: gradient([theme.primary, theme.secondary]) }} />
          </div>
        </div>
        <div style={{ fontSize: 15, fontWeight: 800, color: theme.primaryScale.ink }}>40%</div>
      </Card>
      {items.map((name, i) => (
        <Card key={name} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 9, ...(i === 0 ? { border: `1px solid ${theme.primaryScale[300]}` } : null) }}>
          <Picture Icon={Dumbbell} style={{ width: 42, height: 42 }} />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: theme.text }}>{name}</div>
            <div style={{ fontSize: 9, color: theme.textMuted }}>{tr('4 sets × 10 reps', '4 مجموعات × 10 تكرار')}</div>
          </div>
          {i === 0 ? <div style={{ width: 20, height: 20, borderRadius: 99, background: theme.success.base, display: 'grid', placeItems: 'center' }}><Check size={12} color="#fff" strokeWidth={3} /></div> : null}
        </Card>
      ))}
    </>
  );
}

function Workout() {
  const { theme, tr, text, empty } = useApp();
  if (empty) return <Empty Icon={Dumbbell} title={text('emptyWorkouts')} hint={text('emptyWorkoutsHint')} />;
  const line = { display: 'grid', gridTemplateColumns: '24px 1fr 1fr 28px', alignItems: 'center', textAlign: 'center', padding: '7px 0', fontSize: 10.5 };
  return (
    <>
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <Picture Icon={Dumbbell} size={34} style={{ height: 92, borderRadius: 0 }} />
        <div style={{ padding: 12 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: theme.text }}>{tr('Bench press', 'ضغط البنش')}</div>
          <div style={{ fontSize: 9.5, color: theme.textSub, marginBottom: 6 }}>{tr('Chest · rest 90 sec', 'صدر · راحة 90 ثانية')}</div>
          <div style={{ ...line, fontSize: 8.5, fontWeight: 700, color: theme.textMuted }}>
            <span>#</span><span>{tr('Weight', 'الوزن')}</span><span>{tr('Reps', 'التكرار')}</span><span />
          </div>
          {[60, 65, 70].map((kg, i) => (
            <div key={kg} style={{ ...line, borderTop: `1px solid ${theme.divider}`, color: theme.text, fontWeight: 700 }}>
              <span style={{ color: theme.textMuted }}>{i + 1}</span>
              <span>{kg} {tr('kg', 'كجم')}</span>
              <span>10</span>
              <span style={{ width: 18, height: 18, margin: '0 auto', borderRadius: 6, display: 'grid', placeItems: 'center', background: i < 2 ? theme.success.base : 'transparent', border: i < 2 ? 'none' : `1.5px solid ${theme.border}` }}>
                {i < 2 ? <Check size={11} color="#fff" strokeWidth={3} /> : null}
              </span>
            </div>
          ))}
        </div>
      </Card>
      <Button>{tr('Save set', 'حفظ المجموعة')}</Button>
    </>
  );
}

function Meals() {
  const { theme, tr, text, empty } = useApp();
  if (empty) return <Empty Icon={UtensilsCrossed} title={text('emptyMeals')} />;
  return (
    <>
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, fontWeight: 700, color: theme.text }}>
          <span>{tr('Today', 'اليوم')}</span><span style={{ color: theme.primaryScale.ink }}>1,240 / 2,100</span>
        </div>
        <div style={{ height: 6, borderRadius: 9, background: theme.soft, marginTop: 8, overflow: 'hidden' }}>
          <div style={{ width: '59%', height: '100%', background: gradient([theme.primary, theme.accent, theme.secondary]) }} />
        </div>
      </Card>
      {[[tr('Breakfast', 'الفطور'), tr('Oats, eggs', 'شوفان وبيض'), 420, true], [tr('Lunch', 'الغداء'), tr('Chicken, rice', 'دجاج وأرز'), 820, true], [tr('Dinner', 'العشاء'), tr('Tuna salad', 'سلطة تونة'), 460, false]].map(([name, food, kcal, done]) => (
        <Card key={name} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 10 }}>
          <div style={{ width: 32, height: 32, borderRadius: theme.radius.border, background: theme.primaryScale[50], display: 'grid', placeItems: 'center' }}><UtensilsCrossed size={14} color={theme.primaryScale.ink} /></div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: theme.text }}>{name}</div>
            <div style={{ fontSize: 9, color: theme.textMuted }}>{food}</div>
          </div>
          <span style={{ fontSize: 9, fontWeight: 700, padding: '3px 7px', borderRadius: 99, color: done ? theme.success.ink : theme.warning.ink, background: done ? theme.success.soft : theme.warning.soft }}>{kcal} {tr('kcal', 'سعر')}</span>
        </Card>
      ))}
    </>
  );
}

function Recipes() {
  const { theme, tr, text, empty } = useApp();
  if (empty) return <Empty Icon={BookOpen} title={text('emptyRecipes')} />;
  return tr(['Chicken bowl', 'Protein pancakes', 'Salmon salad'], ['طبق دجاج', 'بان كيك بروتين', 'سلطة سلمون']).map(name => (
    <Card key={name} style={{ display: 'flex', gap: 10, padding: 0, overflow: 'hidden' }}>
      <Picture Icon={BookOpen} style={{ width: 64, height: 60, borderRadius: 0 }} />
      <div style={{ padding: '10px 0' }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: theme.text }}>{name}</div>
        <div style={{ fontSize: 9, color: theme.textMuted }}>{tr('25 min · 480 kcal', '25 دقيقة · 480 سعر')}</div>
      </div>
    </Card>
  ));
}

function List({ rows }) {
  const { theme } = useApp();
  return rows.map(([Icon, title, sub, color, end]) => (
    <Card key={title} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 10 }}>
      <div style={{ width: 32, height: 32, borderRadius: theme.radius.border, background: softOn(theme, color), display: 'grid', placeItems: 'center', flexShrink: 0 }}><Icon size={14} color={color} /></div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: theme.text }}>{title}</div>
        <div style={{ fontSize: 9, color: theme.textSub }}>{sub}</div>
      </div>
      {end}
    </Card>
  ));
}

function Reminders() {
  const { theme, tr, text, empty } = useApp();
  if (empty) return <Empty Icon={Bell} title={text('emptyReminders')} />;
  return <List rows={[[Bell, tr('Drink water', 'اشرب ماء'), tr('Every 2 hours', 'كل ساعتين'), theme.primary], [Bell, tr('Evening walk', 'مشي المساء'), '7:30', theme.warning.base]]} />;
}

function Chat() {
  const { theme, tr, text, empty } = useApp();
  if (empty) return <Empty Icon={MessageCircle} title={text('emptyChat')} />;
  return <List rows={[[UserCircle, tr('Coach', 'المدرب'), tr('Great work today!', 'شغل ممتاز النهاردة!'), theme.primary, <Badge key="n" tone="secondary">2</Badge>], [UserCircle, tr('Support', 'الدعم'), tr('How can we help?', 'كيف نساعدك؟'), theme.secondary]]} />;
}

function Notifications() {
  const { theme, tr, text, empty } = useApp();
  if (empty) return <Empty Icon={Bell} title={text('emptyNotifications')} />;
  return (
    <List
      rows={[
        [Sparkles, tr('New plan ready', 'خطتك الجديدة جاهزة'), tr('System', 'النظام'), theme.accent],
        [Sparkles, tr('Plan updated', 'تم تحديث الخطة'), tr('Info', 'معلومة'), theme.info.base],
        [Sparkles, tr('Subscription ends soon', 'اشتراكك قارب على الانتهاء'), tr('Warning', 'تحذير'), theme.warning.base],
        [Sparkles, tr('Missed workout', 'تمرين فائت'), tr('Alert', 'تنبيه'), theme.danger.base],
      ]}
    />
  );
}

function Profile() {
  const { b, theme, tr } = useApp();
  const rows = [[Mail, tr('Email', 'البريد'), b.supportEmail], [Phone, tr('Phone', 'الهاتف'), b.supportPhone], [MessageCircle, tr('WhatsApp', 'واتساب'), b.contact.whatsapp], [Globe, tr('Website', 'الموقع'), b.websiteUrl]].filter(r => r[2]);
  const social = [['facebook', Facebook], ['instagram', Instagram], ['x', X], ['tiktok', Music2], ['youtube', Youtube], ['telegram', Send]].filter(([k]) => b.contact[k]);
  return (
    <>
      <Card style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{ width: 40, height: 40, borderRadius: 99, background: gradient([theme.primary, theme.secondary]), color: theme.onPrimary, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 13 }}>{tr('SA', 'سأ')}</div>
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: theme.text }}>{tr('Sara Ahmed', 'سارة أحمد')}</div>
          <div style={{ fontSize: 9, color: theme.textMuted }}>{SAMPLE_EMAIL}</div>
        </div>
      </Card>
      <Card>
        <div style={{ fontSize: 11.5, fontWeight: 700, color: theme.text }}>{tr(`About ${b.appName}`, `عن ${b.appName}`)}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, margin: '9px 0' }}>
          <Logo size={36} />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: theme.text }}>{b.appName}</div>
            {b.companyName !== b.appName ? <div style={{ fontSize: 9, color: theme.textSub }}>{b.companyName}</div> : null}
            {b.tagline ? <div style={{ fontSize: 9, color: theme.textMuted }}>{b.tagline}</div> : null}
          </div>
        </div>
        {rows.map(([I, label, value]) => (
          <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 7, borderTop: `1px solid ${theme.divider}`, padding: '7px 0', fontSize: 9.5, color: theme.textSub }}>
            <I size={12} color={theme.primary} />
            {label}
            <span dir="ltr" style={{ marginInlineStart: 'auto', color: theme.text, fontWeight: 600, maxWidth: 130, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value}</span>
          </div>
        ))}
        {social.length ? (
          <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
            {social.map(([k, I]) => <div key={k} style={{ width: 26, height: 26, borderRadius: 99, background: theme.primaryScale[50], display: 'grid', placeItems: 'center' }}><I size={12} color={theme.primaryScale.ink} /></div>)}
          </div>
        ) : null}
      </Card>
    </>
  );
}

// ── Navigation ───────────────────────────────────────────────────────────────
function NavBar({ active }) {
  const { b, theme } = useApp();
  const tabs = b.navigation.tabs.filter(t => t.visible);
  const half = Math.ceil(tabs.length / 2);
  const onActive = contrastRatio(theme.nav.active, theme.onPrimary) >= 2 ? theme.onPrimary : contrastRatio(theme.nav.active, '#ffffff') >= 3 ? '#ffffff' : '#0f172a';
  const side = list => (
    <div style={{ display: 'flex', flex: 1, justifyContent: 'space-evenly' }}>
      {list.map(({ key }) => {
        const Icon = NAV_ICONS[key];
        const on = key === active;
        return (
          <div
            key={key}
            style={{
              width: 29, height: 29, borderRadius: 99, display: 'grid', placeItems: 'center', background: on ? theme.nav.active : theme.nav.background,
              transform: on ? 'translateY(-3px)' : 'none',
              border: `1px solid ${on ? withAlpha(theme.onPrimary, 0.4) : withAlpha('#ffffff', theme.isDark ? 0.08 : 0.85)}`,
              boxShadow: theme.shadow ? `2px ${on ? 4 : 3}px ${on ? 7 : 5}px ${withAlpha(on ? theme.nav.active : theme.isDark ? '#000000' : '#64748b', (on ? 0.45 : 0.3) * theme.shadow)}` : 'none',
            }}
          >
            <Icon size={14} color={on ? onActive : theme.nav.inactive} strokeWidth={on ? 2.3 : 1.9} />
          </div>
        );
      })}
    </div>
  );
  return (
    <div style={{ position: 'absolute', insetInline: 0, bottom: 20, display: 'flex', justifyContent: 'center' }}>
      <div style={{ width: 236, height: 42, borderRadius: 99, background: theme.nav.background, border: `1px solid ${theme.border}`, display: 'flex', alignItems: 'center', boxShadow: theme.shadow ? `0 8px 18px ${withAlpha(theme.isDark ? '#000000' : '#64748b', 0.25 * theme.shadow)}` : 'none' }}>
        {side(tabs.slice(0, half))}
        <div style={{ width: 40, height: 40, borderRadius: 99, background: gradient([theme.primary, theme.primaryScale[700]]), display: 'grid', placeItems: 'center', border: `1px solid ${withAlpha('#ffffff', 0.18)}`, boxShadow: `0 4px 10px ${withAlpha(theme.primary, 0.45)}`, flexShrink: 0 }}>
          <Menu size={17} color={theme.onPrimary} />
        </div>
        {side(tabs.slice(half))}
      </div>
    </div>
  );
}

function MenuOverlay() {
  const { b, theme, rtl } = useApp();
  const items = b.navigation.menu.filter(i => i.visible);
  return (
    <div style={{ position: 'absolute', inset: 0, background: withAlpha(theme.background, 0.9), display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: '0 14px 78px', gap: 10 }}>
      <Card>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Logo size={22} />
          <span style={{ fontSize: 11.5, fontWeight: 700, color: theme.primaryScale.ink }}>{b.appName}</span>
        </div>
      </Card>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '12px 4px' }}>
        {items.map(({ key }) => {
          const Icon = NAV_ICONS[key];
          return (
            <div key={key} style={{ textAlign: 'center', fontSize: 8, fontWeight: 600, color: theme.textSub }}>
              <div style={{ ...cardLook(theme), width: 38, height: 38, borderRadius: 99, margin: '0 auto 4px', display: 'grid', placeItems: 'center' }}><Icon size={15} color={theme.primary} /></div>
              {NAV_LABELS[key][rtl ? 1 : 0]}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const BODY = {
  home: [WorkoutHeader, Home],
  workout: [WorkoutHeader, Workout],
  meals: [() => <TitledHeader Icon={UtensilsCrossed} en="My Nutrition" ar="تغذيتي" />, Meals],
  recipes: [() => <TitledHeader Icon={ChefHat} en="Recipes" ar="الوصفات" tabs={[['All', 'الكل', 12], ['Breakfast', 'فطور', 4]]} />, Recipes],
  reminders: [() => <TitledHeader Icon={Bell} en="Reminders" ar="التذكيرات" tabs={[['All', 'الكل', 2], ['Today', 'اليوم', 1]]} />, Reminders],
  chat: [() => <TitledHeader Icon={MessageCircle} en="Chat" ar="الدردشة" />, Chat],
  notifications: [() => <TitledHeader Icon={Mail} en="Inbox" ar="صندوق الوارد" tabs={[['All', 'الكل', 4], ['Unread', 'غير مقروء', 2]]} />, Notifications],
  profile: [() => <TitledHeader Icon={UserCircle} en="Profile" ar="الملف الشخصي" />, Profile],
  menu: [WorkoutHeader, Home],
};

function TitledHeader({ Icon, en, ar, tabs }) {
  const { b, tr } = useApp();
  return <Header Icon={Icon} title={tr(en, ar)} subtitle={b.appName} tabs={tabs?.map(([e, a, n]) => [tr(e, a), n])} />;
}

/**
 * The client's phone as it would look if the form were saved now. `branding` is what
 * `brandingFromForm()` returns, themed by the same engine the app uses.
 */
export default function PhoneMockup({ branding, mode, screen, lang, empty }) {
  const app = useMemo(() => {
    const rtl = lang === 'ar';
    return {
      b: branding,
      theme: buildTheme(branding, mode),
      lang, rtl, empty,
      tr: (en, ar) => (rtl ? ar : en),
      text: key => branding.texts[lang][key] || TEXT_FIELDS.find(f => f[0] === key)[rtl ? 6 : 5],
    };
  }, [branding, mode, lang, empty]);
  const [Top, Body] = BODY[screen] || [];
  const { theme } = app;

  return (
    <Ctx.Provider value={app}>
      <div className="flex justify-center py-2">
        {/* An iPhone-sized device: titanium rim, side buttons, Dynamic Island and home indicator. */}
        <div className="relative" style={{ width: 290, maxWidth: '100%' }}>
          {[[96, 26, 'left'], [140, 46, 'left'], [196, 46, 'left'], [160, 72, 'right']].map(([top, h, side]) => (
            <span key={top + side} aria-hidden style={{ position: 'absolute', top, [side]: -2.5, width: 3.5, height: h, borderRadius: 3, background: 'linear-gradient(90deg, #4b4f56, #8a8f98 55%, #3a3d43)' }} />
          ))}
          <div style={{ borderRadius: 52, padding: 3, background: 'linear-gradient(145deg, #9ca1aa 0%, #4d5158 28%, #2a2c31 55%, #6e737b 100%)', boxShadow: '0 30px 60px -18px rgba(15,23,42,0.45), 0 12px 24px -12px rgba(15,23,42,0.3)' }}>
            <div style={{ borderRadius: 49, padding: 9, background: '#0b0b0d', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.06)' }}>
              <div
                dir={app.rtl ? 'rtl' : 'ltr'}
                data-testid="phone-screen"
                style={{
                  height: 568, borderRadius: 41, overflow: 'hidden', position: 'relative', display: 'flex', flexDirection: 'column', background: theme.background, color: theme.text,
                  fontFamily: previewFont(app.rtl ? theme.fonts.arabic : theme.fonts.latin), textAlign: 'start',
                }}
              >
                {screen === 'loading' ? <Loading /> : !Body ? <SignIn step={screen} /> : (
                  <>
                    <StatusBar color={theme.text} />
                    <Top />
                    <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', padding: '12px 12px 0', display: 'flex', flexDirection: 'column', gap: 9 }}>
                      <Body />
                    </div>
                    {screen === 'menu' ? <MenuOverlay /> : null}
                    <NavBar active={screen === 'menu' ? null : TAB_OF_SCREEN[screen]} />
                  </>
                )}
                <span aria-hidden style={{ position: 'absolute', top: 10, left: '50%', transform: 'translateX(-50%)', width: 82, height: 24, borderRadius: 99, background: '#000', zIndex: 5 }} />
                <span aria-hidden style={{ position: 'absolute', bottom: 6, left: '50%', transform: 'translateX(-50%)', width: 96, height: 4, borderRadius: 99, background: contrastRatio(theme.background, '#000000') > 7 ? 'rgba(0,0,0,0.75)' : 'rgba(255,255,255,0.75)', zIndex: 5 }} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </Ctx.Provider>
  );
}

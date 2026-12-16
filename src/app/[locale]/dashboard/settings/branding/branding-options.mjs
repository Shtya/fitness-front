/**
 * Everything the Theme & Branding page offers, as plain data and functions (tested with `node --test`).
 * The look itself comes from `lib/tenant/brandTheme.mjs`, the same engine the mobile app runs,
 * so the preview cannot drift from the app.
 */
import { ARABIC_FONTS, LATIN_FONTS, buildTheme, contrastRatio, isHex, normalizeBundle } from '../../../../../lib/tenant/brandTheme.mjs';

export { ARABIC_FONTS, LATIN_FONTS };

// ── Colors ───────────────────────────────────────────────────────────────────
/** [form key, payload key, English, Arabic]. These always have a value. */
export const COLOR_GROUPS = {
  light: [
    {
      id: 'brand', en: 'Brand', ar: 'العلامة',
      fields: [
        ['primaryColor', 'primary', 'Primary', 'الأساسي'],
        ['primaryForegroundColor', 'primaryForeground', 'Text on primary', 'النص على الأساسي'],
        ['secondaryColor', 'secondary', 'Secondary', 'الثانوي'],
        ['secondaryForegroundColor', 'secondaryForeground', 'Text on secondary', 'النص على الثانوي'],
        ['accentColor', 'accent', 'Accent', 'لون التمييز'],
        ['accentForegroundColor', 'accentForeground', 'Text on accent', 'النص على لون التمييز'],
      ],
    },
    {
      id: 'surface', en: 'Surfaces', ar: 'الأسطح',
      fields: [
        ['backgroundColor', 'background', 'Page background', 'خلفية الصفحة'],
        ['surfaceColor', 'surface', 'Bars and panels', 'الأشرطة واللوحات'],
        ['cardColor', 'card', 'Cards', 'البطاقات'],
        ['borderColor', 'border', 'Borders', 'الحدود'],
        ['dividerColor', 'divider', 'Dividers', 'الفواصل'],
      ],
    },
    {
      id: 'text', en: 'Text', ar: 'النصوص',
      fields: [
        ['textPrimaryColor', 'textPrimary', 'Main text', 'النص الرئيسي'],
        ['textSecondaryColor', 'textSecondary', 'Secondary text', 'النص الثانوي'],
        ['mutedTextColor', 'mutedText', 'Muted text', 'النص الخافت'],
      ],
    },
    {
      id: 'status', en: 'Status (light and dark)', ar: 'الحالات (للفاتح والداكن)',
      fields: [
        ['successColor', 'success', 'Success', 'نجاح'],
        ['warningColor', 'warning', 'Warning', 'تحذير'],
        ['dangerColor', 'danger', 'Danger', 'خطر'],
        ['infoColor', 'info', 'Info', 'معلومة'],
      ],
    },
  ],
  dark: [
    {
      id: 'darkBase', en: 'Dark palette', ar: 'ألوان الوضع الداكن',
      fields: [
        ['darkPrimaryColor', 'darkPrimary', 'Primary', 'الأساسي'],
        ['darkBackgroundColor', 'darkBackground', 'Page background', 'خلفية الصفحة'],
        ['darkSurfaceColor', 'darkSurface', 'Bars and panels', 'الأشرطة واللوحات'],
        ['darkCardColor', 'darkCard', 'Cards', 'البطاقات'],
        ['darkBorderColor', 'darkBorder', 'Borders and dividers', 'الحدود والفواصل'],
        ['darkTextPrimaryColor', 'darkTextPrimary', 'Main text', 'النص الرئيسي'],
        ['darkTextSecondaryColor', 'darkTextSecondary', 'Secondary text', 'النص الثانوي'],
      ],
    },
  ],
};

/** Optional colors: null means "automatic". The last item reads what the app shows meanwhile. */
const chrome = (header, nav) => [
  [`${header}From`, 'Header start', 'بداية الشريط العلوي', t => t.header.colors[0]],
  [`${header}To`, 'Header end', 'نهاية الشريط العلوي', t => t.header.colors[2]],
  [`${header}Text`, 'Header text', 'نص الشريط العلوي', t => t.header.text],
  [`${nav}Background`, 'Navigation bar', 'خلفية شريط التنقل', t => t.nav.background],
  [`${nav}Active`, 'Selected tab', 'التبويب المحدد', t => t.nav.active],
  [`${nav}Inactive`, 'Other tabs', 'باقي التبويبات', t => t.nav.inactive],
];
export const AUTO_GROUPS = {
  light: [
    {
      id: 'chrome', en: 'Header, navigation and buttons', ar: 'الشريط العلوي والتنقل والأزرار',
      fields: [
        ...chrome('header', 'nav'),
        ['buttonBackground', 'Buttons', 'الأزرار', t => t.button.background],
        ['buttonText', 'Button text', 'نص الأزرار', t => t.button.text],
      ],
    },
  ],
  dark: [
    {
      id: 'darkChrome', en: 'Header, navigation and buttons', ar: 'الشريط العلوي والتنقل والأزرار',
      fields: [
        ...chrome('darkHeader', 'darkNav'),
        ['darkButtonBackground', 'Buttons', 'الأزرار', t => t.button.background],
        ['darkButtonText', 'Button text', 'نص الأزرار', t => t.button.text],
        ['darkSecondary', 'Secondary', 'الثانوي', t => t.secondary],
        ['darkMutedText', 'Muted text', 'النص الخافت', t => t.textMuted],
      ],
    },
  ],
};

const BASE_FIELDS = [...COLOR_GROUPS.light, ...COLOR_GROUPS.dark].flatMap(g => g.fields);
const AUTO_KEYS = [...[...AUTO_GROUPS.light, ...AUTO_GROUPS.dark].flatMap(g => g.fields.map(f => f[0])), 'loadingBackground'];

// ── Identity and contact ─────────────────────────────────────────────────────
/** [form key, English, Arabic, max length, input type] */
export const IDENTITY_FIELDS = [
  ['appName', 'App name', 'اسم التطبيق', 160],
  ['shortName', 'Short name', 'الاسم المختصر', 80],
  ['companyName', 'Company', 'اسم الشركة', 160],
  ['tagline', 'Tagline', 'الشعار النصي', 240],
];
export const CONTACT_FIELDS = [
  ['supportEmail', 'Support email', 'بريد الدعم', 240, 'email'],
  ['supportPhone', 'Support phone', 'هاتف الدعم', 64, 'tel'],
  ['websiteUrl', 'Website', 'الموقع', 400, 'url'],
];
/** Saved under settings.contact: [key, English, Arabic, example] */
export const SOCIAL_FIELDS = [
  ['whatsapp', 'WhatsApp number', 'رقم واتساب', '+201001234567'],
  ['facebook', 'Facebook', 'فيسبوك', 'facebook.com/…'],
  ['instagram', 'Instagram', 'إنستجرام', 'instagram.com/…'],
  ['x', 'X', 'إكس', 'x.com/…'],
  ['tiktok', 'TikTok', 'تيك توك', 'tiktok.com/@…'],
  ['youtube', 'YouTube', 'يوتيوب', 'youtube.com/@…'],
  ['telegram', 'Telegram', 'تيليجرام', 't.me/…'],
];

/** [asset type, payload key, English, Arabic, English hint, Arabic hint, background behind the thumbnail] */
export const LOGO_ASSETS = [
  ['logoLight', 'logoLightUrl', 'Logo for light backgrounds', 'شعار للخلفيات الفاتحة', 'Shown on cards and light areas', 'يظهر على البطاقات والمساحات الفاتحة', '#ffffff'],
  ['logoDark', 'logoDarkUrl', 'Logo for dark backgrounds', 'شعار للخلفيات الداكنة', 'Shown on the header and sign-in', 'يظهر في الشريط العلوي وشاشة الدخول', '#0f172a'],
  ['splashLogo', 'splashLogoUrl', 'Loading screen logo', 'شعار شاشة التحميل', 'Shown while the app opens', 'يظهر أثناء فتح التطبيق', '#0f172a'],
];
export const IMAGE_ASSETS = [
  ['loginBackground', 'loginBackgroundUrl', 'Login background', 'خلفية شاشة الدخول', 'Behind the welcome text. Best 1080×1350', 'خلف نص الترحيب. الأفضل 1080×1350', '#0f172a'],
  ['headerImage', 'headerImageUrl', 'Header banner', 'صورة الشريط العلوي', 'Behind every screen header. Best 1200×500', 'خلف الشريط العلوي لكل شاشة. الأفضل 1200×500', '#0f172a'],
  ['placeholderImage', 'placeholderImageUrl', 'Default picture', 'الصورة الافتراضية', 'For exercises and recipes without a photo', 'للتمارين والوصفات التي بلا صورة', '#f1f5f9'],
];
export const MAX_UPLOAD_MB = 3;
export const ACCEPTED_IMAGES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

// ── Texts ────────────────────────────────────────────────────────────────────
/** [key, max length, English, Arabic, preview screen, app's own English, app's own Arabic] */
export const TEXT_FIELDS = [
  ['welcomeTitle', 60, 'Welcome title', 'عنوان الترحيب', 'password', 'Achieve Your Goals', 'حقّق أهدافك'],
  ['welcomeSubtitle', 160, 'Welcome message', 'رسالة الترحيب', 'password', 'Personalized training, precise tracking, real results — built around you.', 'تدريب مخصص، تتبع دقيق، ونتائج حقيقية — مصمّمة حولك.'],
  ['loginTitle', 40, 'Login title', 'عنوان الدخول', 'password', 'Welcome back', 'مرحباً بعودتك'],
  ['loginButton', 24, 'Login button', 'زر الدخول', 'password', 'Log in', 'دخول'],
  ['loginHelp', 120, 'Login help line', 'سطر المساعدة', 'password', 'Accounts are created by your coach or gym admin.', 'الحسابات تُنشأ بواسطة مدربك أو إدارة النادي.'],
  ['homeWelcome', 80, 'Home header line', 'سطر أعلى الرئيسية', 'home', 'Follow your daily plan and log progress easily', 'تابع خطتك اليومية وسجّل تقدمك بسهولة'],
  ['emptyWorkouts', 80, 'No workout plan', 'لا توجد خطة تمارين', 'workout', 'No active plan', 'لا توجد خطة نشطة'],
  ['emptyWorkoutsHint', 160, 'No workout plan: hint', 'لا توجد خطة: التوضيح', 'workout', 'Sign in and make sure you have an active plan, then pull to refresh', 'تأكد من تسجيل الدخول ووجود خطة تمارين نشطة، ثم اسحب للتحديث'],
  ['emptyMeals', 80, 'No meals', 'لا توجد وجبات', 'meals', 'No meals available', 'لا توجد وجبات'],
  ['emptyRecipes', 80, 'No recipes', 'لا توجد وصفات', 'recipes', 'No Recipes', 'لا توجد وصفات'],
  ['emptyReminders', 80, 'No reminders', 'لا توجد تذكيرات', 'reminders', 'No reminders yet', 'لا توجد تذكيرات'],
  ['emptyChat', 80, 'No conversations', 'لا توجد محادثات', 'chat', 'No conversations', 'لا توجد محادثات'],
  ['emptyNotifications', 80, 'No notifications', 'لا توجد إشعارات', 'notifications', 'No notifications', 'لا توجد إشعارات'],
];

// ── Style and navigation ─────────────────────────────────────────────────────
export const STYLE_FIELDS = [
  ['button', 'Button style', 'شكل الأزرار', [['solid', 'Solid', 'سادة'], ['gradient', 'Gradient', 'متدرج'], ['outline', 'Outline', 'إطار']]],
  ['card', 'Card style', 'شكل البطاقات', [['raised', 'Raised', 'بارزة'], ['flat', 'Flat', 'مسطحة'], ['outlined', 'Outlined', 'بإطار']]],
  ['shadow', 'Shadows', 'الظلال', [['none', 'None', 'بدون'], ['soft', 'Soft', 'خفيفة'], ['strong', 'Strong', 'قوية']]],
];
export const THEME_MODES = [['light', 'Light', 'فاتح'], ['dark', 'Dark', 'داكن'], ['system', 'Same as phone', 'حسب الهاتف']];
export const RADIUS_FIELDS = [
  ['borderRadius', 'Small items', 'العناصر الصغيرة', 0, 32],
  ['buttonRadius', 'Buttons', 'الأزرار', 0, 32],
  ['cardRadius', 'Cards and fields', 'البطاقات والحقول', 0, 32],
];
export const NAV_LABELS = {
  MyWorkouts: ['Workouts', 'التمارين'],
  Chat: ['Chat', 'الدردشة'],
  Workspace: ['Workspace', 'العمل'],
  MyNutrition: ['Nutrition', 'التغذية'],
  notifications: ['Inbox', 'صندوق الوارد'],
  ChatSettings: ['Notification settings', 'إعدادات الإشعارات'],
  calculator: ['Calculator', 'الحاسبة'],
  MyProfile: ['Profile', 'الملف الشخصي'],
  MyStats: ['My Stats', 'إحصائياتي'],
  WeeklyReport: ['Weekly Report', 'التقرير الأسبوعي'],
  MyRecipes: ['Recipes', 'الوصفات'],
  MyReminders: ['Reminders', 'التذكيرات'],
  MyWallet: ['My Wallet', 'محفظتي'],
};
export const MIN_TABS = 2;

/** Why an entry cannot be hidden ('profile' | 'min'); null when it can. */
export function lockedReason(list, entries, key) {
  if (key === 'MyProfile') return 'profile';
  const visible = entries.filter(e => e.visible);
  if (list === 'tabs' && visible.length <= MIN_TABS && visible.some(e => e.key === key)) return 'min';
  return null;
}
export function moveEntry(entries, index, step) {
  const to = index + step;
  if (to < 0 || to >= entries.length) return entries;
  const next = [...entries];
  [next[index], next[to]] = [next[to], next[index]];
  return next;
}

// ── Presets ──────────────────────────────────────────────────────────────────
const preset = (id, en, ar, o) => ({
  id, en, ar,
  flat: {
    primaryColor: o.primary, primaryForegroundColor: '#ffffff',
    secondaryColor: o.secondary, secondaryForegroundColor: '#ffffff',
    accentColor: o.accent, accentForegroundColor: '#ffffff',
    backgroundColor: o.page, surfaceColor: '#ffffff', cardColor: '#ffffff',
    textPrimaryColor: o.text, textSecondaryColor: o.sub, mutedTextColor: o.muted,
    borderColor: o.line, dividerColor: o.line,
    darkPrimaryColor: o.darkPrimary, darkBackgroundColor: o.darkPage, darkSurfaceColor: o.darkBar, darkCardColor: o.darkCard,
    darkTextPrimaryColor: '#f8fafc', darkTextSecondaryColor: '#b6c0cf', darkBorderColor: o.darkLine,
    fontFamily: o.fonts[0], arabicFontFamily: o.fonts[1],
    borderRadius: o.radius[0], buttonRadius: o.radius[1], cardRadius: o.radius[2],
    themeMode: o.mode || 'light', paletteKey: id,
  },
  colors: { ...Object.fromEntries(AUTO_KEYS.map(k => [k, null])), darkSecondary: o.darkSecondary || null, loadingBackground: o.loading },
  style: { button: o.style[0], card: o.style[1], shadow: o.style[2] },
});

/** Colors, fonts and shapes only. Names, logos, texts, contact and navigation are left as they are. */
export const PRESETS = [
  preset('blue', 'Ocean', 'أزرق المحيط', {
    primary: '#2563eb', secondary: '#0369a1', accent: '#0e7490', page: '#f8fafc', text: '#0f172a', sub: '#475569', muted: '#7b8798', line: '#e2e8f0',
    darkPrimary: '#3b82f6', darkPage: '#0b1120', darkBar: '#111827', darkCard: '#1f2937', darkLine: '#334155',
    fonts: ['Inter', 'Cairo'], radius: [10, 12, 16], style: ['gradient', 'raised', 'soft'], loading: '#0b1120',
  }),
  preset('emerald', 'Emerald', 'زمردي', {
    primary: '#047857', secondary: '#0f766e', accent: '#b45309', page: '#f6faf8', text: '#0c1f18', sub: '#43594f', muted: '#74877e', line: '#dbe7e1',
    darkPrimary: '#0d9668', darkPage: '#08130f', darkBar: '#0e1d17', darkCard: '#162a22', darkLine: '#294438',
    fonts: ['Readex Pro', 'Readex Pro'], radius: [10, 14, 18], style: ['solid', 'raised', 'soft'], loading: '#06281d',
  }),
  preset('sunset', 'Sunset', 'غروب', {
    primary: '#c2410c', secondary: '#be123c', accent: '#a16207', page: '#fffaf5', text: '#27150c', sub: '#6b4a3a', muted: '#94796b', line: '#f0e2d6',
    darkPrimary: '#e2560f', darkPage: '#160d08', darkBar: '#20130c', darkCard: '#2d1c13', darkLine: '#4a3123',
    fonts: ['Tajawal', 'Tajawal'], radius: [12, 24, 20], style: ['gradient', 'raised', 'strong'], loading: '#2b1206',
  }),
  preset('crimson', 'Crimson', 'قرمزي', {
    primary: '#b91c1c', secondary: '#7f1d1d', accent: '#1f2937', page: '#fafafa', text: '#18181b', sub: '#52525b', muted: '#83838c', line: '#e4e4e7',
    darkPrimary: '#dc2626', darkPage: '#0c0a0a', darkBar: '#171313', darkCard: '#221c1c', darkLine: '#3f3434',
    fonts: ['Almarai', 'Almarai'], radius: [4, 6, 8], style: ['solid', 'outlined', 'none'], loading: '#0c0a0a',
  }),
  preset('royal', 'Royal purple', 'بنفسجي ملكي', {
    primary: '#6d28d9', secondary: '#4338ca', accent: '#be185d', page: '#faf9fe', text: '#1a1230', sub: '#544a6e', muted: '#847b9c', line: '#e6e1f3',
    darkPrimary: '#8b5cf6', darkPage: '#0f0a1c', darkBar: '#181029', darkCard: '#231938', darkLine: '#3d2f5c', darkSecondary: '#6366f1',
    fonts: ['Space Grotesk', 'Cairo'], radius: [12, 16, 22], style: ['gradient', 'raised', 'soft'], loading: '#150c2b',
  }),
  preset('rose', 'Rose', 'وردي', {
    primary: '#be185d', secondary: '#9d174d', accent: '#7e22ce', page: '#fff8fb', text: '#2a0f1c', sub: '#6e4557', muted: '#967785', line: '#f3dfe8',
    darkPrimary: '#db2777', darkPage: '#160911', darkBar: '#210f1a', darkCard: '#2f1726', darkLine: '#4f2a40',
    fonts: ['Tajawal', 'Tajawal'], radius: [14, 28, 24], style: ['solid', 'flat', 'none'], loading: '#2b0a1b',
  }),
  preset('midnight', 'Midnight', 'منتصف الليل', {
    primary: '#0e7490', secondary: '#1d4ed8', accent: '#4d7c0f', page: '#f7f9fb', text: '#0b1620', sub: '#455766', muted: '#748592', line: '#dde5ec',
    darkPrimary: '#0891b2', darkPage: '#05080d', darkBar: '#0b1118', darkCard: '#121b25', darkLine: '#263443',
    fonts: ['IBM Plex Sans Arabic', 'IBM Plex Sans Arabic'], radius: [8, 10, 14], style: ['solid', 'outlined', 'none'], loading: '#05080d', mode: 'dark',
  }),
  preset('graphite', 'Graphite', 'جرافيت', {
    primary: '#27272a', secondary: '#52525b', accent: '#a16207', page: '#f7f7f8', text: '#18181b', sub: '#52525b', muted: '#83838c', line: '#e4e4e7',
    darkPrimary: '#71717a', darkPage: '#0b0b0c', darkBar: '#141416', darkCard: '#1f1f23', darkLine: '#38383f',
    fonts: ['Inter', 'IBM Plex Sans Arabic'], radius: [6, 8, 12], style: ['solid', 'flat', 'soft'], loading: '#111113',
  }),
];

export const applyPreset = (form, p) => ({
  ...form,
  ...p.flat,
  settings: { ...form.settings, colors: { ...p.colors }, style: { ...p.style } },
});

// ── Form ⇄ API ───────────────────────────────────────────────────────────────
const FLAT_TEXT = [...IDENTITY_FIELDS, ...CONTACT_FIELDS].map(f => f[0]);
const blankToNull = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? v.trim() || null : v]));

/** The editable form from an API payload of any age; every missing part gets its default. */
export function formFromPayload(payload) {
  const raw = payload?.branding || {};
  const b = normalizeBundle(payload).branding;
  return {
    ...Object.fromEntries(FLAT_TEXT.map(k => [k, raw[k] || ''])),
    ...Object.fromEntries(BASE_FIELDS.map(([key, name]) => [key, b.colors[name]])),
    fontFamily: b.typography.fontFamily,
    arabicFontFamily: b.typography.arabicFontFamily,
    borderRadius: b.radius.border,
    buttonRadius: b.radius.button,
    cardRadius: b.radius.card,
    themeMode: b.themeMode,
    paletteKey: raw.paletteKey || 'blue',
    settings: {
      colors: Object.fromEntries(AUTO_KEYS.map(k => [k, b.colors[k]])),
      style: b.style,
      texts: Object.fromEntries(['ar', 'en'].map(l => [l, Object.fromEntries(TEXT_FIELDS.map(([k]) => [k, b.texts[l][k] || '']))])),
      contact: Object.fromEntries(SOCIAL_FIELDS.map(([k]) => [k, raw.contact?.[k] || ''])),
      navigation: b.navigation,
    },
  };
}

export const assetsFromPayload = payload =>
  Object.fromEntries([...LOGO_ASSETS, ...IMAGE_ASSETS].map(([, key]) => [key, payload?.branding?.[key] || null]));

export function payloadFromForm(form) {
  const { settings, ...flat } = form;
  return {
    ...blankToNull(flat),
    settings: {
      ...settings,
      contact: blankToNull(settings.contact),
      texts: { ar: blankToNull(settings.texts.ar), en: blankToNull(settings.texts.en) },
    },
  };
}

/** What the app would receive if this form were saved now. */
export function brandingFromForm(form, assets = {}, apiRoot = '') {
  const { settings } = form;
  const branding = {
    ...Object.fromEntries(FLAT_TEXT.map(k => [k, form[k]])),
    ...assets,
    colors: { ...Object.fromEntries(BASE_FIELDS.map(([key, name]) => [name, form[key]])), ...settings.colors },
    radius: { border: form.borderRadius, button: form.buttonRadius, card: form.cardRadius },
    typography: { fontFamily: form.fontFamily, arabicFontFamily: form.arabicFontFamily },
    themeMode: form.themeMode,
    style: settings.style,
    texts: settings.texts,
    contact: settings.contact,
    navigation: settings.navigation,
  };
  return normalizeBundle({ branding }, apiRoot).branding;
}

// ── Checks ───────────────────────────────────────────────────────────────────
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const LINK = /^(https:\/\/)?[^\s<>"':/]+\.[^\s<>"']+$/i;

/** Form keys the server would reject, with the section each belongs to: [{ key, section }]. */
export function formErrors(form) {
  const out = [];
  const bad = (key, section) => out.push({ key, section });
  if (!form.appName.trim()) bad('appName', 'identity');
  for (const [key] of BASE_FIELDS) if (!isHex(form[key])) bad(key, 'colors');
  for (const key of AUTO_KEYS) {
    const v = form.settings.colors[key];
    if (v !== null && !isHex(v)) bad(key, key === 'loadingBackground' ? 'identity' : 'colors');
  }
  const { supportEmail, supportPhone, websiteUrl } = form;
  if (supportEmail.trim() && !EMAIL.test(supportEmail.trim())) bad('supportEmail', 'contact');
  if (supportPhone.trim() && !/^\+?[0-9 ()-]{5,64}$/.test(supportPhone.trim())) bad('supportPhone', 'contact');
  if (websiteUrl.trim() && !LINK.test(websiteUrl.trim().replace(/^http:/i, 'https:'))) bad('websiteUrl', 'contact');
  for (const [key] of SOCIAL_FIELDS) {
    const v = form.settings.contact[key].trim();
    if (v && !(key === 'whatsapp' ? /^\+?[0-9]{7,15}$/.test(v.replace(/[\s()-]/g, '')) : LINK.test(v))) bad(key, 'contact');
  }
  return out;
}

/** Text and background pairs that are hard to read: [{ mode, id, en, ar, ratio, min }]. */
export function contrastIssues(branding) {
  const modes = branding.themeMode === 'system' ? ['light', 'dark'] : [branding.themeMode];
  return modes.flatMap(mode => {
    const t = buildTheme(branding, mode);
    const worst = (fg, backs) => Math.min(...backs.map(bg => contrastRatio(fg, bg)));
    return [
      ['text', 'Main text on page and cards', 'النص الرئيسي على الصفحة والبطاقات', worst(t.text, [t.background, t.card]), 4.5],
      ['textSub', 'Secondary text on page and cards', 'النص الثانوي على الصفحة والبطاقات', worst(t.textSub, [t.background, t.card]), 4.5],
      ['muted', 'Muted text on cards', 'النص الخافت على البطاقات', worst(t.textMuted, [t.card]), 3],
      ['onPrimary', 'Text on primary', 'النص على اللون الأساسي', worst(t.onPrimary, [t.primary]), 3],
      ['onSecondary', 'Text on secondary', 'النص على اللون الثانوي', worst(t.onSecondary, [t.secondary]), 3],
      ['onAccent', 'Text on accent', 'النص على لون التمييز', worst(t.onAccent, [t.accent]), 3],
      ['header', 'Header text', 'نص الشريط العلوي', worst(t.header.text, t.header.colors), 3],
      ['button', 'Button text', 'نص الأزرار', worst(t.button.text, t.button.colors), 3],
      ['navActive', 'Selected tab on navigation bar', 'التبويب المحدد على شريط التنقل', worst(t.nav.active, [t.nav.background]), 2],
      ['navInactive', 'Other tabs on navigation bar', 'باقي التبويبات على شريط التنقل', worst(t.nav.inactive, [t.nav.background]), 2],
    ]
      .filter(([, , , ratio, min]) => ratio < min)
      .map(([id, en, ar, ratio, min]) => ({ mode, id, en, ar, ratio, min }));
  });
}

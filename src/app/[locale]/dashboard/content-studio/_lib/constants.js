import { Archive, BookMarked, CalendarDays, Clapperboard, Droplets, Home, Images, Lightbulb, ListVideo, MessageCircleQuestion, Settings, TrendingUp } from 'lucide-react';

export const TABS = [
	['home', 'الرئيسية', Home], ['ideas', 'الأفكار', Lightbulb], ['calendar', 'التقويم', CalendarDays], ['sources', 'المصادر', BookMarked], ['media', 'الوسائط', Images],
	['results', 'الأداء', TrendingUp], ['series', 'السلاسل', ListVideo], ['bank', 'بدايات وأسئلة', MessageCircleQuestion], ['launch', 'براند الزيت', Droplets], ['settings', 'الإعدادات', Settings],
];
export const CATEGORIES = { deen: 'ديني عام', olive_quran: 'الزيتون في القرآن والسنة', olive_oil: 'معرفة بزيت الزيتون' };
export const SHORT = { deen: 'ديني', olive_quran: 'زيتون وقرآن', olive_oil: 'زيت' };
/** Validated for telling apart in light and dark; the name is always written next to the colour too. */
export const CATEGORY_COLOR = { deen: '#4f7d8c', olive_quran: '#7d9135', olive_oil: '#c0922f' };
export const STAGES = { idea: 'فكرة', needs_source: 'محتاج مصدر', ready: 'جاهز للكتابة', script_review: 'مراجعة النص', script_approved: 'نص معتمد', voice: 'صوت', video: 'فيديو', video_review: 'مراجعة الفيديو', approved: 'معتمد', scheduled: 'مجدول', published: 'منشور', failed: 'فشل', archived: 'مؤرشف' };
export const STAGE_TONE = { needs_source: 'warn', script_review: 'gold', video_review: 'gold', failed: 'danger', approved: 'ok', scheduled: 'ok', published: 'ok' };
export const STEP_OF = { idea: 'source', needs_source: 'source', ready: 'script', script_review: 'script', script_approved: 'voice', voice: 'voice', video: 'video', video_review: 'video', approved: 'publish', scheduled: 'publish', published: 'publish' };
export const PLATFORMS = { tiktok: 'TikTok', facebook: 'Facebook', instagram: 'Instagram' };
export const POST_STATUS = { planned: 'مجدول', sending: 'بيتبعت', remote: 'عند Buffer', published: 'اتنشر', failed: 'فشل', unknown: 'محتاج تتأكد', cancelled: 'ملغي' };
export const SOURCE_KINDS = { ayah: 'آية', hadith: 'حديث', book: 'كتاب', link: 'رابط' };
export const PRIORITY = { 1: 'عالية', 2: 'متوسطة', 3: 'عادية' };
export const ICONS = { Archive, Clapperboard };

const cairo = o => new Intl.DateTimeFormat('ar-EG-u-nu-latn', { timeZone: 'Africa/Cairo', ...o });
const at = v => (/^\d{4}-\d\d-\d\d$/.test(v) ? new Date(`${v}T12:00:00Z`) : new Date(v));
export const dayName = v => (v ? cairo({ weekday: 'long', day: 'numeric', month: 'long' }).format(at(v)) : '');
export const dayShort = v => (v ? cairo({ day: 'numeric', month: 'short' }).format(at(v)) : '');
export const dateTime = v => (v ? cairo({ day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }).format(at(v)) : '');
/** "2027-01-05T20:00" (Cairo wall time from the server) as a short clock. */
export const clock = local => { const [h, m] = local.slice(11, 16).split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'ص' : 'م'}`; };
export const cairoToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
export const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const weekday = d => new Date(`${d}T00:00:00Z`).getUTCDay();
export const weekStart = d => addDays(d, -((weekday(d) + 1) % 7));
export const usd = v => `$${Number(v || 0).toFixed(2)}`;
export const num = v => (v === null || v === undefined ? 'مفيش' : Number(v).toLocaleString('en-US'));
export const count = (n, one, two, few, many) => (n === 0 ? `مفيش ${many || few}` : n === 1 ? one : n === 2 ? two : n <= 10 ? `${n} ${few}` : `${n} ${many || one}`);
/** Words the way the reader counts them, like the server. */
export const wordCount = t => String(t || '').trim().split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length;

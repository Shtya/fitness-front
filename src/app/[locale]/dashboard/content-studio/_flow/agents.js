import { Clapperboard, Mic, PenLine, Search, Send } from 'lucide-react';

/** The line of work, in order: key, name, icon, what it does, and what it hands to the next step. */
export const AGENTS = [
	['research', 'البحث', Search, 'بيجيب معلومات موثوقة عن فكرتك', 'معلومات بمصادرها'],
	['script', 'النص', PenLine, 'بيكتب كلام الفيديو ووصف البوست', 'نص انت موافق عليه'],
	['voice', 'الصوت', Mic, 'بيحوّل النص لتعليق صوتي', 'ملف صوت'],
	['video', 'الفيديو', Clapperboard, 'بيختار لقطات ويركّبها على الصوت', 'فيديو انت موافق عليه'],
	['publish', 'النشر', Send, 'بينزله على حساباتك في ميعاده', 'بوست نازل'],
];
export const JOB_AGENT = { research: 'research', write: 'script', voice: 'voice', automedia: 'video', render: 'video', preview: 'video', publish: 'publish' };
/** What the owner brings makes these steps unnecessary. */
export const SKIPS = { idea: [], text: ['research'], video: ['research', 'script', 'voice'] };
const live = j => ['queued', 'running'].includes(j.status);
export const running = d => (d?.jobs || []).filter(live);

/** Where the idea stands, worked out from what the server says is finished. */
export function states(d, voiceMode) {
	const { idea, sources, audio } = d;
	const skip = SKIPS[idea.own] || SKIPS.idea;
	const done = {
		research: Boolean(idea.version_id) || sources.some(s => s.kind !== 'ayah'),
		script: d.scriptApproved, voice: d.scriptApproved && audio?.status === 'ready', video: d.videoApproved && d.scriptApproved, publish: idea.stage === 'published',
	};
	const out = {};
	const now = AGENTS.find(([k]) => !skip.includes(k) && !done[k])?.[0];
	for (const [k] of AGENTS) out[k] = skip.includes(k) ? 'skip' : done[k] ? 'done' : 'wait';
	if (now) {
		const you = (now === 'script' && idea.version_id) || (now === 'voice' && voiceMode === 'mine') || (now === 'video' && idea.stage === 'video_review') || (now === 'publish' && idea.stage === 'approved');
		out[now] = you ? 'you' : idea.stage === 'scheduled' ? 'plan' : 'next';
	}
	const job = running(d).find(j => JOB_AGENT[j.kind]);
	if (job) out[JOB_AGENT[job.kind]] = 'work';
	else if (idea.failure && now) out[now] = 'fail';
	return { out, now, job };
}

const DOING = { research: 'بيدوّر على معلومات', script: 'بيكتب النص', voice: 'بيعمل الصوت', video: 'بيركّب الفيديو', publish: 'بينشر البوست' };
const AFTER = { ai: 'بعد موافقتك الصوت والفيديو بيتعملوا لوحدهم.', mine: 'بعد موافقتك هتحط ملف الصوت، والفيديو بيتركّب لوحده.', none: 'بعد موافقتك الفيديو بيتركّب لوحده من غير صوت.' };
/** One line for "what now" and one for "what comes after it". */
export function headline({ out, now, job }, d, mode) {
	const name = AGENTS.find(([k]) => k === now)?.[1];
	if (d.idea.archived_at) return ['في الأرشيف', ''];
	if (job) return [DOING[JOB_AGENT[job.kind]], 'تقدر تقفل الصفحة، الشغل بيكمّل لوحده.'];
	if (!now) return ['اتنشر', 'كل المنصات اللي اخترتها خلصت.'];
	if (out[now] === 'fail') return [`وقف عند ${name}`, 'السبب مكتوب تحت، ومعاه الحل.'];
	if (out[now] === 'plan') return ['في الدور', 'كل منصة مكتوب جنبها ميعادها وهتنزل إزاي.'];
	if (out[now] === 'you') return { script: ['دورك: اقرا النص ووافق عليه', AFTER[mode]], voice: ['دورك: هات ملف الصوت', 'بعدها الفيديو بيتركّب لوحده.'], video: ['دورك: اتفرج على الفيديو ووافق عليه', 'بعدها تختار ينزل فين وإمتى.'], publish: ['جاهز: اختار ينزل فين وإمتى', 'ينزل دلوقتي، أو في ميعاد، أو ياخد دوره في الأيام الجاية.'] }[now];
	return d.idea.auto ? [`جاي الدور على ${name}`, 'دوس كمّل لو وقف.'] : ['لسه ما بدأتش', 'دوس ابدأ، وهتتنادى لما يحتاجك.'];
}

/** The short line under each title in the list. */
export function listState(i) {
	if (i.failure) return ['fail', 'وقفت ومحتاجة تبص عليها'];
	if (i.stage === 'published') return ['done', 'اتنشرت'];
	if (i.stage === 'scheduled') return ['plan', 'مستنية ميعادها'];
	if (i.stage === 'script_review') return ['you', 'راجع النص'];
	if (i.stage === 'video_review') return ['you', 'شوف الفيديو'];
	if (i.stage === 'approved') return ['you', 'اختار ميعاد النشر'];
	if (i.auto) return ['work', 'شغالة'];
	return ['', 'لسه ما بدأتش'];
}

/** Who does each step right now, from the services the server reports. */
export function workers(services = [], mode = 'ai', own = null) {
	const s = n => services.find(x => x.name === n);
	const first = x => x?.label?.split(' ')[0];
	const ai = s('ai')?.live ? first(s('ai')) : null;
	const clips = services.filter(x => ['pexels', 'pixabay'].includes(x.name) && x.live).map(first).join(' و');
	const page = s('meta')?.live, buffer = s('publish')?.live;
	return {
		research: { who: ai, need: 'gemini' }, script: { who: own ? 'انت' : ai, need: 'gemini' },
		voice: mode === 'mine' ? { who: 'صوتك' } : mode === 'none' ? { who: 'من غير صوت' } : { who: s('voice')?.live ? first(s('voice')) : null, need: 'gemini' },
		video: own === 'video' ? { who: 'انت' } : { who: clips || null, need: 'pexels' },
		publish: { who: [page && 'صفحتك', buffer && 'Buffer'].filter(Boolean).join(' و') || 'بإيدك', need: page || buffer ? null : 'meta', soft: true },
	};
}

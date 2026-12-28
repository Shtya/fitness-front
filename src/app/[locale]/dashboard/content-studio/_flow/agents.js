import { Clapperboard, Mic, PenLine, Search, Send } from 'lucide-react';

export const AGENTS = [
	['research', 'البحث', Search, 'بيدور على معلومات موثوقة عن فكرتك'],
	['script', 'الكتابة', PenLine, 'بيكتب النص والوصف من اللي لقاه'],
	['voice', 'الصوت', Mic, 'بيحوّل النص لتعليق صوتي'],
	['video', 'الفيديو', Clapperboard, 'بيختار اللقطات ويركّب الفيديو'],
	['publish', 'النشر', Send, 'بينزله على فيسبوك وتيك توك وإنستجرام'],
];
export const JOB_AGENT = { research: 'research', write: 'script', voice: 'voice', automedia: 'video', render: 'video', preview: 'video', publish: 'publish' };
const live = j => ['queued', 'running'].includes(j.status);
export const running = d => (d?.jobs || []).filter(live);

/** Where the idea stands, worked out from what the server says is finished. */
export function states(d, voiceMode) {
	const { idea, sources, audio } = d;
	const done = {
		research: Boolean(idea.version_id) || sources.some(s => s.kind !== 'ayah'),
		script: d.scriptApproved, voice: d.scriptApproved && audio?.status === 'ready', video: d.videoApproved, publish: idea.stage === 'published',
	};
	const out = {};
	const now = AGENTS.find(([k]) => !done[k])?.[0];
	for (const [k] of AGENTS) out[k] = done[k] ? 'done' : 'wait';
	if (now) {
		const you = (now === 'script' && idea.version_id) || (now === 'voice' && voiceMode === 'mine') || (now === 'video' && idea.stage === 'video_review') || (now === 'publish' && idea.stage === 'approved');
		out[now] = you ? 'you' : idea.stage === 'scheduled' ? 'work' : 'next';
	}
	const job = running(d).find(j => JOB_AGENT[j.kind]);
	if (job) out[JOB_AGENT[job.kind]] = 'work';
	else if (idea.failure && now) out[now] = 'fail';
	return { out, now, job };
}

/** The short line under each title in the list. */
export function listState(i) {
	if (i.failure) return ['fail', 'وقفت ومحتاجة تبص عليها'];
	if (i.stage === 'published') return ['done', 'اتنشرت'];
	if (i.stage === 'scheduled') return ['done', 'متجدولة للنشر'];
	if (i.stage === 'script_review') return ['you', 'راجع النص'];
	if (i.stage === 'video_review') return ['you', 'شوف الفيديو'];
	if (i.stage === 'approved') return ['you', 'جاهزة للنشر'];
	if (i.auto) return ['work', 'شغالة'];
	return ['', 'لسه ما بدأتش'];
}

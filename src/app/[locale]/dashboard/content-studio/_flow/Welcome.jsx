'use client';

import { ExternalLink } from 'lucide-react';
import { useCs } from '../_lib/api';
import { Btn, Load, Tag } from '../_components/ui';
import { AGENTS } from './agents';

/** The free account behind each agent. */
const TOOL = { research: 'ai', script: 'ai', voice: 'voice', video: 'pexels', publish: 'buffer' };
const FREE = {
	ai: ['Gemini', 'GEMINI_API_KEY', 'https://aistudio.google.com/apikey'], voice: ['Gemini', 'GEMINI_API_KEY', 'https://aistudio.google.com/apikey'],
	pexels: ['Pexels', 'PEXELS_API_KEY', 'https://www.pexels.com/api/'], buffer: ['Buffer', 'BUFFER_API_KEY', 'https://publish.buffer.com/settings/api'],
};

export default function Welcome({ go }) {
	const q = useCs('settings');
	return (
		<Load q={q} lines={5}>
			{d => {
				const find = name => d.services.find(s => s.name === name || s.keyName === FREE[name]?.[1]);
				const on = k => (k === 'pexels' ? d.services.some(s => ['pexels', 'pixabay'].includes(s.name) && s.live) : Boolean(find(k)?.live));
				const missing = AGENTS.filter(([k]) => !on(TOOL[k])).length;
				return (
					<section className="pt-2 sm:pt-8">
						<h2 className="text-2xl font-extrabold leading-snug">اكتب الفكرة، والباقي بيمشي لوحده</h2>
						<p className="mt-2 max-w-prose text-[15px] leading-7 text-[var(--cs-soft)]">هيقف ليك مرتين بس: مرة تراجع النص، ومرة تشوف الفيديو قبل ما ينزل.</p>
						<ol className="mt-7">{AGENTS.map(([k, name, Icon, what]) => {
							const tool = TOOL[k], ok = on(tool), s = find(tool);
							return (
								<li key={k} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[var(--cs-line)] py-4 last:border-b">
									<span className="cs-step__icon" aria-hidden><Icon /></span>
									<span className="min-w-0 flex-1 basis-52"><b className="block text-[15px]">{name}</b><span className="block text-[13px] leading-6 text-[var(--cs-soft)]">{what}</span></span>
									{ok ? <Tag tone="ok">{tool === 'pexels' ? 'اللقطات' : s?.label?.split(' ')[0]} متوصل</Tag>
										: <span className="flex items-center gap-2"><Tag tone="gold">تجريبي</Tag><a href={FREE[tool][2]} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1 text-[13px] font-bold text-[var(--ui-accent-strong)]">مفتاح {FREE[tool][0]} المجاني<ExternalLink className="size-3.5" aria-hidden /></a></span>}
								</li>
							);
						})}</ol>
						{missing > 0 && <p className="mt-5 max-w-prose text-[13px] leading-7 text-[var(--cs-soft)]">اللي مكتوب عليه «تجريبي» شغال من غير نتيجة حقيقية لحد ما تحط مفتاحه في ملف <span dir="ltr">.env</span> على السيرفر: {[...new Set(AGENTS.filter(([k]) => !on(TOOL[k])).map(([k]) => FREE[TOOL[k]][1]))].map((n, i) => <span key={n}>{i ? '، ' : ''}<code dir="ltr">{n}</code></span>)}.</p>}
						{missing > 0 && <Btn className="mt-3" onClick={() => go('settings')}>اختبر الخدمات</Btn>}
					</section>
				);
			}}
		</Load>
	);
}

'use client';

import { useRef, useState } from 'react';
import { ArrowRight, Clapperboard, Lightbulb, Loader2, PenLine, Upload } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formOf, useAct, useCs } from '../_lib/api';
import { Area, Btn, Field, IconBtn, Input, Note, Segment } from '../_components/ui';
import { AGENTS, SKIPS, workers } from './agents';
import { KeysModal } from './Keys';
import Map from './Map';

const WAYS = [
	['idea', Lightbulb, 'عندي فكرة', 'اكتب سطر، والـAI يعمل الباقي'],
	['text', PenLine, 'عندي نص', 'كلامك زي ما هو، ونركّب عليه فيديو'],
	['video', Clapperboard, 'عندي فيديو جاهز', 'ارفعه واختار ينزل إمتى'],
];

function Idea({ open }) {
	const [text, setText] = useState('');
	const [ideas, setIdeas] = useState(null);
	const act = useAct();
	const suggest = useAct();
	const start = async () => {
		const raw = text.trim();
		if (!raw || act.isPending) return;
		const first = raw.split('\n')[0].trim();
		const title = first.length <= 200 ? first : `${first.slice(0, 150).replace(/\s+\S*$/, '')}...`;
		try {
			const { idea } = await act.mutateAsync({ path: 'ideas', body: { title, description: raw === title ? null : raw.slice(0, 2000) } });
			open(idea.id);
			// The idea is saved either way; it can be started again from its own page.
			await act.mutateAsync({ path: `ideas/${idea.id}/run` });
		} catch { /* already explained */ }
	};
	return (
		<form className="space-y-3" onSubmit={e => { e.preventDefault(); start(); }}>
			<Field label="الفكرة">{id => <Area id={id} rows={3} required maxLength={2000} value={text} placeholder="مثلًا: ليه زيت الزيتون بيتباع في إزازة غامقة؟" onChange={e => setText(e.target.value)} />}</Field>
			{ideas && <ul className="space-y-1.5">{ideas.map(i => <li key={i.title}><button type="button" onClick={() => { setText(i.title); setIdeas(null); }} className="w-full rounded-xl bg-[var(--cs-tint)] px-3.5 py-2.5 text-start text-sm leading-6 hover:bg-[var(--ui-hover)]">{i.title}</button></li>)}{!ideas.length && <li className="text-[13px] text-[var(--cs-soft)]">مفيش اقتراح جديد دلوقتي.</li>}</ul>}
			<div className="flex flex-wrap gap-2"><Btn kind="main" type="submit" busy={act.isPending} disabled={!text.trim()}>ابدأ</Btn><Btn icon={suggest.isPending ? Loader2 : Lightbulb} disabled={suggest.isPending} onClick={() => suggest.mutate({ path: 'ideas/suggest' }, { onSuccess: r => setIdeas(r.ideas.filter(i => !i.similar).slice(0, 5)) })}>اقترح عليّا</Btn></div>
		</form>
	);
}

function Text({ open, mode }) {
	const [f, set] = useState({ text: '', caption: '', footage: '', voice: mode });
	const act = useAct();
	const send = async () => {
		try {
			if (f.voice !== mode) await act.mutateAsync({ method: 'put', path: 'settings/flow', body: { voice: f.voice } });
			open((await act.mutateAsync({ path: 'own/text', body: { text: f.text, caption: f.caption, footage: f.footage } })).id);
		} catch { /* already explained */ }
	};
	return (
		<form className="space-y-4" onSubmit={e => { e.preventDefault(); send(); }}>
			<Field label="النص" hint="كل سطر بيبقى مشهد. أول سطر هو البداية.">{id => <Area id={id} rows={8} required maxLength={6000} value={f.text} onChange={e => set({ ...f, text: e.target.value })} />}</Field>
			<div><p className="mb-1 text-[13px] font-bold">الصوت</p><Segment label="الصوت" className="max-w-md" value={f.voice} onChange={voice => set({ ...f, voice })} options={[['ai', 'صوت AI'], ['mine', 'هسجله بنفسي'], ['none', 'من غير صوت']]} /></div>
			<Field label="وصف البوست (اختياري)">{id => <Area id={id} rows={3} maxLength={2200} value={f.caption} onChange={e => set({ ...f, caption: e.target.value })} />}</Field>
			<Field label="اللقطات عن إيه؟ (اختياري)" hint="كلمات بالإنجليزي بينها فاصلة. من غيرها بنختار طبيعة هادية.">{id => <Input id={id} dir="ltr" maxLength={200} placeholder="olive oil, kitchen, sunlight" value={f.footage} onChange={e => set({ ...f, footage: e.target.value })} />}</Field>
			<Btn kind="main" type="submit" busy={act.isPending} disabled={!f.text.trim()}>كمّل للمراجعة</Btn>
		</form>
	);
}

/** One place to drop a file; also used to swap a video later. */
export function Drop({ accept, title, hint, busy, onFile, file }) {
	const [over, setOver] = useState(false);
	const input = useRef(null);
	return (
		<>
			<button type="button" className={cn('cs-drop', over && 'is-over')} disabled={busy} onClick={() => input.current.click()} onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); if (e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]); }}>
				{busy ? <Loader2 className="size-6 animate-spin text-[var(--ui-accent)]" aria-hidden /> : <Upload className="size-6 text-[var(--ui-accent)]" aria-hidden />}<b dir="auto" className="max-w-full break-words">{busy ? 'بيترفع' : file ? file.name : title}</b><span className="text-[13px] text-[var(--cs-soft)]">{file && !busy ? `${(file.size / 1048576).toFixed(1)} ميجا. دوس عشان تغيره.` : hint}</span>
			</button>
			<input ref={input} type="file" accept={accept} className="sr-only" tabIndex={-1} aria-label={title} onChange={e => { if (e.target.files[0]) onFile(e.target.files[0]); e.target.value = ''; }} />
		</>
	);
}

function Video({ open }) {
	const [f, set] = useState({ title: '', caption: '', ai: false });
	const [file, setFile] = useState(null);
	const act = useAct();
	const send = () => act.mutate({ path: 'own/video', body: formOf(file, { title: f.title, caption: f.caption, ai: String(f.ai) }) }, { onSuccess: r => open(r.id) });
	return (
		<form className="space-y-4" onSubmit={e => { e.preventDefault(); send(); }}>
			<Drop accept="video/mp4,video/quicktime,.mp4,.mov" title="حط الفيديو هنا" hint="mp4 أو mov، رأسي 9:16، لحد 300 ميجا" busy={act.isPending} file={file} onFile={x => { setFile(x); if (!f.title) set({ ...f, title: x.name.replace(/\.\w+$/, '').slice(0, 200) }); }} />
			<Field label="اسمه عندك">{id => <Input id={id} required maxLength={200} value={f.title} onChange={e => set({ ...f, title: e.target.value })} />}</Field>
			<Field label="وصف البوست" hint="تقدر تغيره لكل منصة قبل النشر.">{id => <Area id={id} rows={4} maxLength={2200} value={f.caption} onChange={e => set({ ...f, caption: e.target.value })} />}</Field>
			<label className="flex cursor-pointer items-start gap-3 text-sm leading-6"><input type="checkbox" checked={f.ai} onChange={e => set({ ...f, ai: e.target.checked })} />فيه صوت أو صور معمولة بالـAI. المنصات بتطلب علامة عليه.</label>
			<Btn kind="main" type="submit" busy={act.isPending} disabled={!file || !f.title.trim()}>ارفعه وكمّل</Btn>
		</form>
	);
}

export default function Start({ open, back }) {
	const [way, setWay] = useState('idea');
	const [keys, setKeys] = useState(null);
	const q = useCs('settings');
	const mode = q.data?.settings.flow?.voice || 'ai';
	const who = workers(q.data?.services, mode, way === 'idea' ? null : way);
	const out = Object.fromEntries(AGENTS.map(([k]) => [k, SKIPS[way].includes(k) ? 'skip' : way === 'video' && k === 'video' ? 'you' : way === 'text' && k === 'script' ? 'you' : 'wait']));
	const demo = q.data && AGENTS.filter(([k]) => out[k] !== 'skip' && !who[k].who).map(([, n]) => n);
	const Form = { idea: Idea, text: Text, video: Video }[way];
	return (
		<>
			<header className="flex items-center gap-1"><IconBtn label="رجوع" icon={ArrowRight} onClick={back} className="-ms-2 lg:hidden" /><h2 className="text-2xl font-extrabold leading-snug">هتبدأ بإيه؟</h2></header>
			<div role="radiogroup" aria-label="طريقة البداية" className="grid gap-2.5 sm:grid-cols-3">{WAYS.map(([k, Icon, name, what]) => (
				<button key={k} type="button" role="radio" aria-checked={way === k} onClick={() => setWay(k)} className="cs-way"><Icon className="size-5" aria-hidden /><span className="min-w-0"><b className="block text-[15px]">{name}</b><span className="block text-[13px] leading-6 text-[var(--cs-soft)]">{what}</span></span></button>
			))}</div>
			<div className="cs-card p-4 sm:p-5">{q.data || way !== 'text' ? <Form key={way} open={open} mode={mode} /> : null}</div>
			<section className="pt-2">
				<h3 className="mb-3 text-base font-bold">بعد ما تبدأ هيحصل إيه</h3>
				<Map out={out} who={q.data ? who : null} connect={setKeys} />
				{demo?.length > 0 && <Note className="mt-4">«تجريبي» يعني الخطوة بتمشي بنتيجة وهمية لحد ما توصّل مفتاحها.</Note>}
			</section>
			{keys && <KeysModal only={keys} onClose={() => setKeys(null)} />}
		</>
	);
}

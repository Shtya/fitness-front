'use client';

import { useEffect, useRef, useState } from 'react';
import { BookA, CheckCircle2, Mic, Play, RefreshCw, Square, Trash2, Upload, VolumeX } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '@/utils/axios';
import { fetchBlob, formOf, post, readError, useAct, useCs } from '../_lib/api';
import { usd } from '../_lib/constants';
import { Btn, Confirm, Demo, Empty, Field, IconBtn, Input, Load, Modal, Note, Panel, Progress, Select, Tag } from '../_components/ui';

/** One sound at a time. */
function usePlayer() {
	const audio = useRef(null);
	const [on, setOn] = useState(null);
	const [busy, setBusy] = useState(null);
	const stop = () => { audio.current?.pause(); if (audio.current?.src) URL.revokeObjectURL(audio.current.src); audio.current = null; setOn(null); };
	useEffect(() => () => { audio.current?.pause(); }, []);
	const play = async (key, load) => {
		const again = on === key;
		stop();
		if (again) return;
		setBusy(key);
		try { const a = new Audio(URL.createObjectURL(await load())); audio.current = a; a.onended = () => setOn(null); await a.play(); setOn(key); } catch (e) { toast.error(e?.isAxiosError ? (await readError(e)).message : 'الصوت مااشتغلش. جرّب تاني.'); } finally { setBusy(null); }
	};
	return { play, on, busy };
}

function Dictionary({ onClose }) {
	const words = useCs('pronunciations');
	const [f, set] = useState({ word: '', spoken: '' });
	const act = useAct();
	return (
		<Modal open onClose={onClose} title="قاموس النطق" hint="اكتب الكلمة زي ما هي في النص، وقصادها تتنطق إزاي. بيتطبق على أي توليد بعد كده.">
			<form className="flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); act.mutate({ path: 'pronunciations', body: f, ok: 'اتحفظت' }, { onSuccess: () => set({ word: '', spoken: '' }) }); }}>
				<Field label="الكلمة" className="min-w-28 flex-1">{id => <Input id={id} data-first="" required pattern="\S+" title="كلمة واحدة" value={f.word} onChange={e => set({ ...f, word: e.target.value })} placeholder="الصمد" />}</Field>
				<Field label="تتنطق" className="min-w-28 flex-1">{id => <Input id={id} required value={f.spoken} onChange={e => set({ ...f, spoken: e.target.value })} placeholder="الصَّمَد" />}</Field>
				<Btn kind="main" type="submit" busy={act.isPending}>ضيف</Btn>
			</form>
			<div className="mt-4"><Load q={words}>{l => l.length ? <ul className="divide-y divide-[var(--cs-line)]">{l.map(w => <li key={w.id} className="flex items-center justify-between py-1 text-sm"><span>{w.word}: <b>{w.spoken}</b></span><IconBtn label={`امسح ${w.word}`} icon={Trash2} onClick={() => act.mutate({ method: 'delete', path: `pronunciations/${w.id}` })} /></li>)}</ul> : <Empty title="القاموس فاضي" />}</Load></div>
		</Modal>
	);
}

const SLIDERS = [['stability', 'الثبات', 0, 1, 0.05], ['similarity', 'القرب من الصوت الأصلي', 0, 1, 0.05], ['style', 'التعبير', 0, 1, 0.05], ['speed', 'السرعة', 0.7, 1.2, 0.05]];

function Make({ id, d, o, player, openDict }) {
	const [v, set] = useState({ ...o.settings, voiceId: o.voices.some(x => x.id === o.settings.voiceId) ? o.settings.voiceId : o.voices[0]?.id, model: o.models.some(m => m.id === o.settings.model) ? o.settings.model : o.models[0]?.id });
	const [price, setPrice] = useState(null);
	const file = useRef(null);
	const act = useAct();
	const voice = o.voices.find(x => x.id === v.voiceId);
	const body = { voiceId: v.voiceId, voiceName: voice?.name, model: v.model, stability: v.stability, similarity: v.similarity, style: v.style, speed: v.speed };
	const key = JSON.stringify(body);
	useEffect(() => {
		let on = true;
		const t = setTimeout(() => post(`ideas/${id}/voice/estimate`, JSON.parse(key)).then(p => on && setPrice(p)).catch(() => on && setPrice(null)), 300);
		return () => { on = false; clearTimeout(t); };
	}, [key, id, d.idea.version_id]);
	const upload = f => f && act.mutate({ path: `ideas/${id}/voice/upload`, body: formOf(f) }, { onSuccess: r => toast.success(r.message || 'اترفع', { duration: 7000 }) });
	return (
		<Panel title={d.audio ? 'صوت جديد' : 'اختار الصوت'} actions={<Btn small kind="quiet" icon={BookA} onClick={openDict}>قاموس النطق</Btn>}>
			{voice?.demo && <Note tone="gold" className="mb-3">صوت تجريبي (نغمة) بيمشي المسار كله من غير دفع. الصوت الحقيقي بعد مفتاح ElevenLabs.</Note>}
			<div className="grid gap-3 sm:grid-cols-2">
				<Field label="الصوت">{fid => <div className="flex gap-2"><Select id={fid} className="flex-1" value={v.voiceId} onChange={e => set({ ...v, voiceId: e.target.value })} options={o.voices.map(x => [x.id, x.name])} /><Btn icon={player.on === 'sample' ? Square : Play} busy={player.busy === 'sample'} onClick={() => player.play('sample', () => (voice?.previewUrl ? fetch(voice.previewUrl).then(r => { if (!r.ok) throw new Error('sample'); return r.blob(); }) : api.post('/content-studio/voice/sample', body, { responseType: 'blob', timeout: 120_000 }).then(r => r.data)))}>عينة</Btn></div>}</Field>
				<Field label="الموديل">{fid => <Select id={fid} value={v.model} onChange={e => set({ ...v, model: e.target.value })} options={o.models.map(m => [m.id, m.name])} />}</Field>
				{SLIDERS.map(([k, t, min, max, st]) => <Field key={k} label={`${t}: ${v[k]}`}>{fid => <input id={fid} type="range" min={min} max={max} step={st} value={v[k]} onChange={e => set({ ...v, [k]: Number(e.target.value) })} />}</Field>)}
			</div>
			{price && <p className="mt-3 text-sm leading-6"><b>{price.chars}</b> حرف، التكلفة حوالي <b>{price.usd < 0.01 && price.usd > 0 ? 'أقل من سنت' : usd(price.usd)}</b>{price.freshChars < price.chars && <span className="text-[var(--cs-soft)]"> ({price.chars - price.freshChars} حرف محفوظ قبل كده ومش هيتدفع تاني)</span>}{!price.live && <span className="text-[var(--cs-soft)]">. مفيش دفع في وضع التجربة.</span>}</p>}
			<div className="mt-4 flex flex-wrap gap-2">
				<Btn kind="main" icon={Mic} busy={act.isPending && act.variables?.path === `ideas/${id}/voice`} onClick={() => act.mutate({ path: `ideas/${id}/voice`, body })}>ولّد الصوت</Btn>
				<input ref={file} type="file" accept="audio/*" className="sr-only" tabIndex={-1} aria-label="ملف التسجيل" onChange={e => { upload(e.target.files[0]); e.target.value = ''; }} />
				<Btn icon={Upload} busy={act.isPending && act.variables?.path.endsWith('/voice/upload')} onClick={() => file.current.click()}>ارفع تسجيل معلّق</Btn>
				<Btn icon={VolumeX} disabled={act.isPending} onClick={() => act.mutate({ path: `ideas/${id}/voice/none`, ok: 'الفيديو هيبقى من غير صوت' })}>من غير صوت</Btn>
			</div>
		</Panel>
	);
}

export default function VoiceStep({ id, d, jobs, next }) {
	const options = useCs(d.scriptApproved ? 'voice/options' : null, { staleTime: 300_000 });
	const player = usePlayer();
	const [dict, setDict] = useState(false);
	const [again, setAgain] = useState(false);
	const [ask, setAsk] = useState(null);
	const one = useRef(null);
	const [target, setTarget] = useState(null);
	const act = useAct();
	const job = jobs.find(j => j.kind === 'voice');
	const a = d.audio, ready = a?.status === 'ready', locked = d.idea.stage === 'published';
	if (!d.scriptApproved) return <Panel><Empty icon={Mic} title="وافق على النص الأول" text="الصوت بيتعمل من النص المعتمد بس." action={<Btn kind="main" onClick={() => next('script')}>روح للنص</Btn>} /></Panel>;
	// Any change to the sound makes a new video, so an approved one asks first.
	const guard = run => (d.videoApproved ? setAsk({ title: 'الفيديو معتمد', text: 'أي تغيير في الصوت هيلغي موافقتك على الفيديو، ولازم يتركّب تاني.', yes: 'غيّر الصوت', kind: 'main', run }) : run());
	return (
		<>
			{job && <Panel title="بنجهز الصوت"><Progress job={job} onCancel={() => act.mutate({ path: `jobs/${job.id}/cancel` })} /></Panel>}
			{a && !job && (
				<Panel title={{ ai: 'الصوت جاهز', upload: 'تسجيل المعلّق', none: 'فيديو من غير صوت' }[a.mode]} actions={<>{a.demo && <Demo />}{ready && <Tag tone="ok">{Math.round(a.duration_ms / 1000)} ثانية</Tag>}</>}>
					<ol className="divide-y divide-[var(--cs-line)]">{a.segments.map(s => (
						<li key={s.sceneId} className="flex items-center gap-1 py-2">
							{a.mode !== 'none' && <IconBtn label={player.on === s.sceneId ? 'وقّف' : 'اسمع'} icon={player.on === s.sceneId ? Square : Play} disabled={!s.file || player.busy === s.sceneId} onClick={() => player.play(s.sceneId, () => fetchBlob(`ideas/${id}/voice/${s.sceneId}`))} />}
							<p className="min-w-0 flex-1 text-sm leading-7">{s.text}</p>
							{a.mode === 'ai' && ready && !locked && <><IconBtn label="ولّد الجملة دي تاني" icon={RefreshCw} disabled={act.isPending} onClick={() => guard(() => act.mutate({ path: `ideas/${id}/voice/${s.sceneId}/redo` }))} /><IconBtn label="ارفع تسجيل للجملة دي" icon={Upload} disabled={act.isPending} onClick={() => guard(() => { setTarget(s.sceneId); one.current.click(); })} /></>}
						</li>
					))}</ol>
					<input ref={one} type="file" accept="audio/*" className="sr-only" tabIndex={-1} aria-label="تسجيل الجملة" onChange={e => { const f = e.target.files[0]; e.target.value = ''; if (f) act.mutate({ path: `ideas/${id}/voice/upload`, body: formOf(f, { sceneId: target }), ok: 'اتبدلت الجملة' }); }} />
					<p className="mt-2 text-xs text-[var(--cs-soft)]">مشاهد الآيات مش هنا، لأن القرآن مايتقريش بصوت AI.</p>
					{ready && <div className="mt-4 flex flex-wrap gap-2"><Btn kind="main" icon={CheckCircle2} onClick={() => next('video')}>كمّل للفيديو</Btn>{!locked && !again && <Btn onClick={() => guard(() => setAgain(true))}>غيّر الصوت</Btn>}</div>}
				</Panel>
			)}
			{!job && !locked && (!ready || again) && <Load q={options}>{o => <Make id={id} d={d} o={o} player={player} openDict={() => setDict(true)} />}</Load>}
			{dict && <Dictionary onClose={() => setDict(false)} />}
			<Confirm ask={ask} onClose={() => setAsk(null)} />
		</>
	);
}

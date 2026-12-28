'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, CheckCircle2, History, PenLine, Plus, Save, ScanSearch, Trash2, Undo2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '@/lib/utils';
import { useAct, useCs } from '../_lib/api';
import { dateTime, PLATFORMS, wordCount } from '../_lib/constants';
import { Area, Btn, Confirm, Demo, Empty, Field, IconBtn, Input, Load, Modal, Note, Panel, Segment, Select } from '../_components/ui';
import { Ayah } from '../_components/SourceForm';

const ROLE = { hook: 'البداية', body: 'كلام', ayah: 'آية', hadith: 'حديث', application: 'تطبيق عملي' };
const ACTIONS = [['shorter', 'أقصر'], ['simpler', 'أبسط'], ['egyptian', 'مصري أكتر'], ['new_hook', 'غيّر البداية'], ['rewrite', 'اكتب من جديد']];
const ORIGIN = { ai: 'كتابة AI', manual: 'تعديل بإيدك', restore: 'رجوع لنسخة', source: 'المصدر اتعدل' };

/** Marks the words that one version has and the other does not. */
function diff(a, b) {
	const x = a.split(/\s+/), y = b.split(/\s+/);
	const t = Array.from({ length: x.length + 1 }, () => new Uint16Array(y.length + 1));
	for (let i = x.length - 1; i >= 0; i--) for (let j = y.length - 1; j >= 0; j--) t[i][j] = x[i] === y[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
	const out = [];
	for (let i = 0, j = 0; i < x.length || j < y.length;) {
		if (i < x.length && j < y.length && x[i] === y[j]) { out.push(['same', x[i]]); i++; j++; } else if (j >= y.length || (i < x.length && t[i + 1][j] >= t[i][j + 1])) out.push(['gone', x[i++]]); else out.push(['new', y[j++]]);
	}
	return out;
}
function Versions({ s, id, onClose, locked }) {
	const [pick, setPick] = useState(s.versions.find(v => v.id !== s.version.id)?.id);
	const act = useAct();
	const old = s.versions.find(v => v.id === pick);
	const now = s.versions.find(v => v.id === s.version.id);
	return (
		<Modal open onClose={onClose} title="النسخ السابقة" wide>
			{!old ? <Empty title="دي أول نسخة" text="كل تعديل أو كتابة جديدة هتظهر هنا." /> : (
				<div className="space-y-4">
					<Field label="قارن النسخة الحالية بـ">{fid => <Select id={fid} value={pick} onChange={e => setPick(e.target.value)} options={s.versions.filter(v => v.id !== s.version.id).map(v => [v.id, `نسخة ${v.no}، ${ORIGIN[v.origin] || ''}، ${dateTime(v.created_at)}`])} />}</Field>
					<p className="text-xs text-[var(--cs-soft)]">المشطوب كان في نسخة {old.no}، والمظلل جديد في نسخة {now.no}.</p>
					<p className="rounded-xl bg-[var(--cs-tint)] p-4 text-sm leading-8">{diff(old.text, now.text).map(([k, w], i) => <span key={i}>{k === 'gone' ? <del className="text-[var(--cs-bad)]">{w}</del> : k === 'new' ? <ins className="rounded bg-[var(--ui-accent-soft)] px-0.5 no-underline">{w}</ins> : w} </span>)}</p>
					<Btn kind="main" icon={Undo2} busy={act.isPending} disabled={locked} onClick={() => act.mutate({ path: `ideas/${id}/script/restore/${old.id}`, ok: `رجعنا لنسخة ${old.no}` }, { onSuccess: onClose })}>ارجع لنسخة {old.no}</Btn>
				</div>
			)}
		</Modal>
	);
}

const strip = s => ({ id: s.id, role: s.role, say: s.say, show: s.show, sourceId: s.sourceId, query: s.query });
const same = (a, b) => JSON.stringify([a.hooks, a.hook, a.scenes.map(strip), a.captions, a.hashtags]) === JSON.stringify([b.hooks, b.hook, b.scenes.map(strip), b.captions, b.hashtags]);
const blank = () => ({ hooks: ['اكتب جملة البداية هنا'], hook: 0, scenes: [{ role: 'hook', say: '', show: '', sourceId: null, query: '' }, { role: 'body', say: '', show: '', sourceId: null, query: '' }, { role: 'application', say: '', show: '', sourceId: null, query: '' }], captions: { tiktok: '', facebook: '', instagram: '' }, hashtags: [] });

function SceneCard({ s, n, total, set, move, remove, sources, issues }) {
	const source = sources.find(x => x.id === s.sourceId);
	const locked = s.role === 'ayah' || s.role === 'hadith';
	const kind = locked ? sources.filter(x => x.kind === s.role) : [];
	return (
		<li className={cn('cs-card p-3 sm:p-4', issues.some(i => i.level === 'block') && 'border-[var(--ui-danger)]')}>
			<div className="mb-2 flex items-center gap-1">
				<Select aria-label={`نوع المشهد ${n + 1}`} className="w-40" value={s.role} disabled={s.role === 'hook'} onChange={e => { const role = e.target.value; const first = sources.find(x => x.kind === role); set({ ...s, role, sourceId: ['ayah', 'hadith'].includes(role) ? first?.id || null : null, ...(role === 'hadith' ? { say: first?.body || '' } : role === 'ayah' ? { say: '' } : locked ? { say: '' } : {}) }); }}
					options={Object.entries(ROLE).filter(([r]) => (s.role === 'hook' ? r === 'hook' : r !== 'hook') && (!['ayah', 'hadith'].includes(r) || r === s.role || sources.some(x => x.kind === r)))} />
				<span className="flex-1" />
				{s.role !== 'hook' && <><IconBtn label="لفوق" icon={ArrowUp} disabled={n <= 1} onClick={() => move(-1)} /><IconBtn label="لتحت" icon={ArrowDown} disabled={n >= total - 1} onClick={() => move(1)} /><IconBtn label="شيل المشهد" icon={Trash2} onClick={remove} /></>}
			</div>
			{locked && kind.length > 1 && <Select aria-label="المصدر" className="mb-2" value={s.sourceId || ''} onChange={e => set({ ...s, sourceId: e.target.value, say: s.role === 'hadith' ? sources.find(x => x.id === e.target.value)?.body || '' : '' })} options={kind.map(k => [k.id, k.title])} />}
			{s.role === 'ayah' ? (source ? <><Ayah source={source} /><p className="mt-1.5 text-xs text-[var(--cs-soft)]">بتظهر مكتوبة بس. التلاوة، لو حبيت، بتتضاف من خطوة الفيديو.</p></> : <Note tone="warn">الآية دي مابقتش مربوطة بالفكرة.</Note>)
				: s.role === 'hadith' ? <p className="rounded-xl bg-[var(--cs-tint)] p-3 text-sm leading-7">{source?.body || 'الحديث ده مابقاش مربوط بالفكرة.'}</p>
					: s.role === 'hook' ? <p className="rounded-xl bg-[var(--cs-tint)] p-3 text-sm font-bold leading-7">{s.say}</p>
						: <Area aria-label="الكلام المنطوق" value={s.say} maxLength={700} onChange={e => set({ ...s, say: e.target.value })} placeholder="الكلام اللي هيتقال" />}
			<div className="mt-2 grid gap-2 sm:grid-cols-2">
				{!locked && <Input aria-label="نص الشاشة" value={s.show} maxLength={240} onChange={e => set({ ...s, show: e.target.value })} placeholder="نص الشاشة" />}
				<Input aria-label="كلمات البحث عن لقطة بالإنجليزي" dir="ltr" value={s.query} maxLength={80} onChange={e => set({ ...s, query: e.target.value })} placeholder="footage search, English" />
			</div>
			{issues.map((i, k) => <p key={k} className={cn('mt-2 text-[13px] leading-6', i.level === 'block' ? 'text-[var(--cs-bad)]' : 'text-[var(--cs-warn)]')}>{i.message}</p>)}
		</li>
	);
}

function Editor({ id, d, s: raw, locked, next, flow }) {
	// In the one-page flow the sources are reviewed together with the text, on the page itself.
	const s = useMemo(() => (flow ? { ...raw, issues: raw.issues.filter(i => i.code !== 'source_pending') } : raw), [flow, raw]);
	const [c, set] = useState(s.content);
	const [platform, setPlatform] = useState('tiktok');
	const [versions, setVersions] = useState(false);
	const [agree, setAgree] = useState([]);
	const [ask, setAsk] = useState(null);
	const act = useAct();
	useEffect(() => { set(s.content); setAgree([]); }, [s.version.id]);
	const dirty = !same(c, s.content);
	useEffect(() => {
		if (!dirty) return undefined;
		const stop = e => e.preventDefault();
		window.addEventListener('beforeunload', stop);
		return () => window.removeEventListener('beforeunload', stop);
	}, [dirty]);
	const words = useMemo(() => c.scenes.reduce((n, x) => n + wordCount(x.say), 0), [c]);
	const scene = (n, v) => set({ ...c, scenes: c.scenes.map((x, k) => (k === n ? v : x)) });
	const hook = (n, text = c.hooks[n]) => { const hooks = c.hooks.map((h, k) => (k === n ? text : h)); set({ ...c, hooks, hook: n, scenes: c.scenes.map(x => (x.role === 'hook' ? { ...x, say: text } : x)) }); };
	const move = (n, by) => { const l = [...c.scenes]; [l[n], l[n + by]] = [l[n + by], l[n]]; set({ ...c, scenes: l }); };
	const save = () => act.mutate({ method: 'put', path: `ideas/${id}/script`, body: { ...c, hashtags: c.hashtags.filter(Boolean) }, ok: 'اتحفظت نسخة جديدة' });
	const run = action => act.mutate({ path: `ideas/${id}/script/generate`, body: { action } }, { onSuccess: r => (r.enough ? toast.success('اتكتبت نسخة جديدة') : toast.error(r.message, { duration: 9000 })) });
	const guard = go => (dirty ? setAsk({ title: 'في تعديل ماتحفظش', text: 'لو كملت، التعديل ده هيضيع.', yes: 'كمّل من غيره', run: go }) : go());
	const warns = s.issues.filter(i => i.level === 'warn'), blocks = s.issues.filter(i => i.level === 'block');
	const busy = p => act.isPending && act.variables?.path === `ideas/${id}/script${p}`;
	const loose = s.issues.filter(i => !i.scene || !c.scenes.some(x => x.id === i.scene));
	const need = warns.length > 0 && !s.approved;
	const secs = Math.round(words / 2.35 + (s.seconds - s.words / 2.35));
	return (
		<>
			{s.version.demo && <Note tone="gold">نص تجريبي ثابت، لأن مفتاح الـAI لسه مش موجود. تقدر تكتب نصك مكانه.</Note>}
			{locked && <Note>الفيديو اتنشر، فنصه مقفول. اعمل نسخة ببداية مختلفة من صفحة الأداء.</Note>}
			<Panel title="البداية" hint="اختار جملة من التلاتة أو عدّلها.">
				<div role="radiogroup" aria-label="جملة البداية" className="space-y-2">{c.hooks.map((h, n) => <div key={n} className="flex items-center gap-2"><input type="radio" name="hook" className="size-5 shrink-0 accent-[var(--cs-olive)]" checked={c.hook === n} disabled={locked} onChange={() => hook(n)} aria-label={`البداية ${n + 1}`} /><Area rows={2} value={h} maxLength={240} disabled={locked} aria-label={`نص البداية ${n + 1}`} onChange={e => (c.hook === n ? hook(n, e.target.value) : set({ ...c, hooks: c.hooks.map((x, k) => (k === n ? e.target.value : x)) }))} /></div>)}</div>
			</Panel>
			<Panel title="النص" actions={<Btn small kind="quiet" icon={History} onClick={() => setVersions(true)}>{s.versions.length} نسخة</Btn>}>
				<p className={cn('mb-3 text-sm', words < 60 || words > 90 ? 'text-[var(--cs-warn)]' : 'text-[var(--cs-soft)]')}><b>{words}</b> كلمة، حوالي <b>{secs}</b> ثانية{words < 60 ? '. المطلوب 60 لـ90 كلمة.' : words > 90 ? '. أطول من 90 كلمة.' : ''}</p>
				<fieldset disabled={locked || act.isPending} className="min-w-0">
					<div className="cs-scroll mb-3 flex gap-2 overflow-x-auto">{ACTIONS.map(([a, t]) => <Btn key={a} small busy={busy('/generate') && act.variables.body.action === a} onClick={() => guard(() => run(a))}>{t}</Btn>)}</div>
					<ol className="space-y-3">{c.scenes.map((x, n) => <SceneCard key={x.id || `n${n}`} s={x} n={n} total={c.scenes.length} sources={d.sources} set={v => scene(n, v)} move={by => move(n, by)} remove={() => set({ ...c, scenes: c.scenes.filter((_, k) => k !== n) })} issues={dirty ? [] : s.issues.filter(i => i.scene && i.scene === x.id)} />)}</ol>
					<Btn small icon={Plus} className="mt-3" disabled={c.scenes.length >= 14} onClick={() => set({ ...c, scenes: [...c.scenes, { role: 'body', say: '', show: '', sourceId: null, query: '' }] })}>مشهد جديد</Btn>
				</fieldset>
			</Panel>
			<Panel title="الوصف والهاشتاجات" hint="المصدر بيتضاف لوحده في آخر كل وصف.">
				<Segment label="المنصة" value={platform} onChange={setPlatform} options={Object.entries(PLATFORMS)} className="mb-3" />
				<Area rows={4} aria-label={`وصف ${PLATFORMS[platform]}`} disabled={locked} value={c.captions[platform]} maxLength={platform === 'facebook' ? 5000 : 2200} onChange={e => set({ ...c, captions: { ...c.captions, [platform]: e.target.value } })} />
				<Field label="الهاشتاجات" className="mt-3">{fid => <Input id={fid} disabled={locked} value={c.hashtags.join(' ')} onChange={e => set({ ...c, hashtags: e.target.value.split(' ').slice(0, 8) })} />}</Field>
			</Panel>
			<Panel id="cs-check" title="الفحص قبل الموافقة" hint="بيساعدك، والقرار ليك." actions={<Btn small icon={ScanSearch} busy={busy('/review')} disabled={dirty || locked} onClick={() => act.mutate({ path: `ideas/${id}/script/review` })}>قارنه بالمصدر</Btn>}>
				{!s.issues.length && !s.version.review && <p className="text-sm text-[var(--cs-soft)]">الفحص السريع مالقاش مشاكل.{!s.reviewed && ' دوس "قارنه بالمصدر" عشان نفحص الكلام جملة جملة.'}</p>}
				{blocks.length > 0 && <Note tone="danger" className="mb-2">مايتوافقش عليه قبل ما تتحل: {[...new Set(blocks.map(b => b.message))].join(' ')}</Note>}
				{loose.filter(i => i.level === 'warn').map((i, k) => <Note key={k} tone="warn" className="mb-2">{i.message}</Note>)}
				{s.version.review && <Note tone={s.version.review.notes.length ? 'gold' : 'ok'}>{s.version.review.notes.length ? <ul className="list-disc ps-4">{s.version.review.notes.map((n, k) => <li key={k}>{n}</li>)}</ul> : 'كل جملة ليها أصل في المصدر.'} {s.version.review.demo && <Demo />}</Note>}
				{need && !flow && (
					<div className="mt-3 space-y-2">{[...new Map(warns.map(w => [w.code, w])).values()].map(w => <label key={w.code} className="flex cursor-pointer items-start gap-3 text-sm leading-6"><input type="checkbox" checked={agree.includes(w.code)} onChange={() => setAgree(agree.includes(w.code) ? agree.filter(x => x !== w.code) : [...agree, w.code])} />شفت التنبيه ده وموافق: {w.message}</label>)}</div>
				)}
			</Panel>
			<div className="cs-card sticky bottom-2 z-10 flex flex-wrap items-center gap-2 p-3 shadow-lg">
				{dirty ? <><Btn kind="main" icon={Save} busy={busy('')} className="flex-1" onClick={save}>احفظ التعديل</Btn><Btn onClick={() => set(s.content)}>تراجع</Btn>{s.approved && <p className="w-full text-xs text-[var(--cs-warn)]">الحفظ هيلغي الموافقة على النص والفيديو.</p>}</>
					: flow ? <Btn kind="main" className="w-full" onClick={next}>خلصت</Btn>
					: s.approved ? <><span className="flex flex-1 items-center gap-2 text-sm font-bold"><CheckCircle2 className="size-5 text-[var(--cs-olive)]" aria-hidden />وافقت على النص</span>{!locked && <Btn small kind="quiet" busy={busy('/unapprove')} onClick={() => act.mutate({ path: `ideas/${id}/script/unapprove` })}>الغي الموافقة</Btn>}<Btn kind="main" onClick={() => next('voice')}>كمّل للصوت</Btn></>
						: <>{(blocks.length > 0 || warns.some(w => !agree.includes(w.code))) && <button type="button" className="min-h-9 w-full text-sm font-bold underline underline-offset-4" onClick={() => document.getElementById('cs-check')?.scrollIntoView({ block: 'center', behavior: 'smooth' })}>{blocks.length ? 'في حاجة لازم تتصلح الأول. شوفها' : 'في تنبيه محتاج رأيك الأول. شوفه'}</button>}<Btn kind="main" icon={CheckCircle2} className="w-full" busy={busy('/approve')} disabled={blocks.length > 0 || warns.some(w => !agree.includes(w.code))} onClick={() => act.mutate({ path: `ideas/${id}/script/approve`, body: { versionId: s.version.id, acknowledge: agree }, ok: 'وافقت على النص' })}>أوافق على النص</Btn></>}
			</div>
			{versions && <Versions s={s} id={id} locked={locked} onClose={() => setVersions(false)} />}
			<Confirm ask={ask} onClose={() => setAsk(null)} />
		</>
	);
}

export default function ScriptStep({ id, d, next, flow }) {
	const s = useCs(`ideas/${id}/script`);
	const act = useAct();
	const ready = d.sources.length > 0 && d.sources.every(x => x.status === 'reviewed');
	return (
		<Load q={s}>
			{v => v.version ? <Editor id={id} d={d} s={v} locked={d.idea.stage === 'published'} next={next} flow={flow} /> : (
				<Panel>
					{ready ? <Empty icon={PenLine} title="المصدر جاهز" text="الـAI هيكتب من المصادر المتراجعة بس، وإنت تعدّل وتوافق." action={<div className="flex flex-wrap justify-center gap-2">
						<Btn kind="main" busy={act.isPending} onClick={() => act.mutate({ path: `ideas/${id}/script/generate`, body: { action: 'write' } }, { onSuccess: r => !r.enough && toast.error(r.message, { duration: 9000 }) })}>اكتب السكريبت</Btn>
						<Btn disabled={act.isPending} onClick={() => { act.mutate({ method: "put", path: `ideas/${id}/script`, body: blank() }); }}>هكتبه بنفسي</Btn></div>} />
						: <Empty icon={PenLine} title="محتاج مصدر متراجع" text="النص بيتكتب من المصدر بس." action={<Btn kind="main" onClick={() => next('source')}>روح للمصدر</Btn>} />}
				</Panel>
			)}
		</Load>
	);
}

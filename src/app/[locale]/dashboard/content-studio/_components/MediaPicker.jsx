'use client';

import { useRef, useState } from 'react';
import { Film, Image as ImageIcon, Music, Search, Upload } from 'lucide-react';
import { useBlob, formOf, useAct, useCs } from '../_lib/api';
import { Btn, Demo, Empty, Field, Input, Load, Modal, Note, Segment, Tag } from './ui';

export const LICENSE = { pexels: ['Pexels', 'https://www.pexels.com'], pixabay: ['Pixabay', 'https://pixabay.com'] };
export function Thumb({ m, className = 'aspect-[9/16]' }) {
	const b = useBlob(m.hasThumb || (m.kind === 'image' && m.hasFile) ? `media/${m.id}/thumb` : null);
	const Icon = m.kind === 'audio' ? Music : m.kind === 'image' ? ImageIcon : Film;
	return <span className={`relative grid w-full place-items-center overflow-hidden rounded-xl bg-[var(--cs-tint)] ${className}`}>{b.url ? <img src={b.url} alt="" className="size-full object-cover" /> : <Icon className="size-7 text-[var(--cs-gold)]" aria-hidden />}</span>;
}

/** Stock search. Each result says who made it and links back to its page, as both sites ask. */
export function StockSearch({ start = '', onTake, kinds = true }) {
	const [text, setText] = useState(start);
	const [f, set] = useState({ query: start, kind: 'video', page: 1 });
	const [taking, setTaking] = useState('');
	const act = useAct();
	const r = useCs(f.query ? `media/search?${new URLSearchParams(f)}` : null, { staleTime: 600_000, placeholderData: p => p });
	const take = h => { setTaking(h.externalId); act.mutate({ path: 'media/take', body: { provider: h.provider, externalId: h.externalId, kind: h.kind } }, { onSuccess: onTake, onSettled: () => setTaking('') }); };
	return (
		<div className="space-y-3">
			<form className="flex gap-2" onSubmit={e => { e.preventDefault(); set({ ...f, query: text.trim(), page: 1 }); }}><Input type="search" dir="ltr" aria-label="كلمات البحث بالإنجليزي" placeholder="olive tree, morning light" value={text} onChange={e => setText(e.target.value)} /><Btn kind="main" type="submit" icon={Search} disabled={!text.trim()}>دور</Btn></form>
			{kinds && <Segment label="النوع" value={f.kind} onChange={kind => set({ ...f, kind, page: 1 })} options={[['video', 'فيديو'], ['image', 'صور']]} />}
			{!f.query ? <p className="text-sm text-[var(--cs-soft)]">اكتب كلمات بالإنجليزي. اختار لقطات من غير وشوش ناس.</p> : (
				<Load q={r}>
					{d => (
						<>
							{d.demo && <Note tone="gold">لقطات تجريبية. بعد مفتاح Pexels أو Pixabay هتظهر لقطات حقيقية.</Note>}
							{d.errors?.map((e, i) => <Note key={i} tone="warn">{typeof e === 'string' ? e : e.message}</Note>)}
							{d.hits.length ? <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">{d.hits.map(h => (
								<li key={`${h.provider}${h.externalId}`} className="text-xs">
									<button type="button" disabled={Boolean(taking)} onClick={() => take(h)} aria-label={`اختار ${h.title}`} className="relative block w-full overflow-hidden rounded-xl bg-[var(--cs-tint)] disabled:opacity-60"><img src={h.preview} alt="" loading="lazy" className="aspect-[9/16] w-full object-cover" />{taking === h.externalId && <span className="absolute inset-0 grid place-items-center bg-black/50 font-bold text-white">بتتحفظ</span>}{h.uses >= 3 && <span className="absolute inset-x-1 bottom-1"><Tag tone="warn">اتكررت {h.uses} مرات</Tag></span>}</button>
									{h.pageUrl ? <a href={h.pageUrl} target="_blank" rel="noreferrer" className="mt-1 block truncate underline underline-offset-2">{h.author} على {LICENSE[h.provider]?.[0]}</a> : <span className="mt-1 block truncate">{h.title}</span>}
								</li>
							))}</ul> : <Empty title="مفيش نتايج" text="جرّب كلمات أبسط." />}
							<div className="flex items-center justify-between"><Btn small disabled={f.page <= 1} onClick={() => set({ ...f, page: f.page - 1 })}>اللي قبلها</Btn>{!d.demo && <a href="https://www.pexels.com" target="_blank" rel="noreferrer" className="text-xs underline">الصور والفيديوهات من Pexels</a>}<Btn small disabled={d.demo || d.hits.length === 0} onClick={() => set({ ...f, page: f.page + 1 })}>اللي بعدها</Btn></div>
						</>
					)}
				</Load>
			)}
		</div>
	);
}

export function UploadForm({ onDone, audio }) {
	const [f, set] = useState({ title: '', tags: '', author: '', license: '', pageUrl: '' });
	const [file, setFile] = useState(null);
	const input = useRef(null);
	const act = useAct();
	const sound = audio || file?.type.startsWith('audio');
	return (
		<form className="space-y-3" onSubmit={e => { e.preventDefault(); act.mutate({ path: 'media/upload', body: formOf(file, { ...f, title: f.title || file.name.replace(/\.[^.]+$/, '') }), ok: 'اترفع' }, { onSuccess: onDone }); }}>
			<input ref={input} type="file" className="sr-only" tabIndex={-1} aria-label="الملف" accept={audio ? 'audio/*' : 'video/*,image/*,audio/*'} onChange={e => setFile(e.target.files[0] || null)} />
			<Btn icon={Upload} className="w-full" onClick={() => input.current.click()}><span className="truncate">{file ? file.name : audio ? 'اختار ملف التلاوة' : 'اختار صورة أو فيديو أو تلاوة'}</span></Btn>
			<Field label="العنوان">{id => <Input id={id} value={f.title} onChange={e => set({ ...f, title: e.target.value })} placeholder={file?.name} />}</Field>
			{!audio && <Field label="التاجات">{id => <Input id={id} value={f.tags} onChange={e => set({ ...f, tags: e.target.value })} placeholder="معصرة، مزرعة، زيت" />}</Field>}
			{sound && <><Field label="اسم القارئ">{id => <Input id={id} required value={f.author} onChange={e => set({ ...f, author: e.target.value })} />}</Field><Field label="إذن الاستخدام أو الترخيص" hint="اكتب مين سمح بيه أو رابط الترخيص.">{id => <Input id={id} required value={f.license} onChange={e => set({ ...f, license: e.target.value })} />}</Field></>}
			<Btn kind="main" type="submit" className="w-full" disabled={!file} busy={act.isPending}>ارفع</Btn>
		</form>
	);
}

export default function MediaPicker({ query, audio, onPick, onClose }) {
	const [tab, setTab] = useState(audio ? 'mine' : 'stock');
	const list = useCs(tab === 'mine' ? `media${audio ? '?kind=audio' : ''}` : null);
	return (
		<Modal open onClose={onClose} wide title={audio ? 'اختار تلاوة' : 'اختار لقطة'} hint={audio ? 'تلاوة قارئ حقيقي معاك إذن باستخدامها.' : undefined}>
			<Segment label="المصدر" className="mb-4" value={tab} onChange={setTab} options={[...(audio ? [] : [['stock', 'بحث']]), ['mine', 'مكتبتي'], ['upload', 'ارفع']]} />
			{tab === 'stock' && <StockSearch start={query || ''} onTake={onPick} />}
			{tab === 'upload' && <UploadForm audio={audio} onDone={onPick} />}
			{tab === 'mine' && <Load q={list}>{rows => { const l = rows.filter(m => (audio ? m.kind === 'audio' : m.kind !== 'audio')); return l.length ? <ul className={audio ? 'space-y-2' : 'grid grid-cols-3 gap-3 sm:grid-cols-5'}>{l.map(m => <li key={m.id}><button type="button" onClick={() => onPick(m)} className="w-full text-start text-xs">{audio ? <span className="cs-card flex items-center gap-3 p-3 text-sm"><Music className="size-5 text-[var(--cs-gold)]" aria-hidden />{m.title}، {m.author}</span> : <><Thumb m={m} /><span className="mt-1 block truncate">{m.title}</span>{m.overused && <Tag tone="warn">اتكررت {m.uses}</Tag>}{m.demo && <Demo />}</>}</button></li>)}</ul> : <Empty title="المكتبة فاضية" action={<Btn onClick={() => setTab('upload')}>ارفع ملف</Btn>} />; }}</Load>}
		</Modal>
	);
}

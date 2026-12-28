'use client';

import { useState } from 'react';
import { Check, ExternalLink, Trash2 } from 'lucide-react';
import { useAct, useCs } from '../_lib/api';
import { Btn, Confirm, IconBtn, Input, Load, Modal, Note, Select, Tag } from '../_components/ui';

const SCOPES = ['pages_show_list', 'pages_read_engagement', 'pages_manage_posts', 'instagram_basic', 'instagram_content_publish'];
export const KEYS = {
	gemini: { title: 'Gemini', does: 'البحث والكتابة والصوت', price: 'مجاني', url: 'https://aistudio.google.com/apikey', get: 'هات المفتاح', note: 'على الباقة المجانية جوجل ممكن تستخدم اللي بيتبعت في تحسين خدماتها.' },
	pexels: { title: 'Pexels', does: 'لقطات الفيديو', price: 'مجاني', url: 'https://www.pexels.com/api/', get: 'هات المفتاح' },
	meta: { title: 'Facebook وInstagram', does: 'ينزل على صفحتك على طول، من غير برنامج في النص', price: 'مجاني', url: 'https://business.facebook.com/settings/system-users', get: 'اعمل التوكن', field: 'توكن الصفحة', steps: ['افتح «مستخدمو النظام» واختار مستخدم، وضيفله صفحتك وحساب إنستجرام.', 'دوس «إنشاء رمز»، اختار تطبيقك، وعلّم على الصلاحيات دي:', 'انسخ الرمز وحطه هنا. لو عليه أكتر من صفحة هتختار منهم.'] },
	buffer: { title: 'Buffer', does: 'بينزل على TikTok، وممكن Facebook وInstagram كمان', price: 'مجاني لـ3 حسابات', url: 'https://publish.buffer.com/settings/api', get: 'هات المفتاح' },
	elevenlabs: { title: 'ElevenLabs', does: 'صوت بدل صوت Gemini', price: 'للتجاري مدفوع', url: 'https://elevenlabs.io/app/settings/api-keys', get: 'هات المفتاح' },
	pixabay: { title: 'Pixabay', does: 'لقطات زيادة', price: 'مجاني', url: 'https://pixabay.com/api/docs/', get: 'هات المفتاح' },
	claude: { title: 'Claude', does: 'كتابة بدل Gemini', price: 'مدفوع', url: 'https://platform.claude.com', get: 'هات المفتاح' },
	telegram: { title: 'تليجرام', does: 'تنبيه لما حاجة تستنى موافقتك أو تتنشر', price: 'مجاني', url: 'https://t.me/BotFather', get: 'اعمل بوت', field: 'توكن البوت' },
	telegram_chat: { title: 'رقم محادثة تليجرام', does: 'التنبيهات بتتبعت ليك انت بس', price: '', field: 'الـchat ID' },
};
const MAIN = ['gemini', 'pexels', 'meta', 'buffer'];

function Row({ name, row, open: start }) {
	const k = KEYS[name];
	const [open, setOpen] = useState(start);
	const [value, setValue] = useState('');
	const [result, setResult] = useState(null);
	const [page, setPage] = useState('');
	const [ask, setAsk] = useState(null);
	const act = useAct();
	const on = Boolean(row?.from);
	const save = pageId => act.mutate({ method: 'put', path: `keys/${name}`, body: { value: value.trim(), pageId } }, { onSuccess: r => { setResult(r); if (r.pages) setPage(r.pages[0].id); else { setValue(''); if (r.ok) setOpen(false); } } });
	return (
		<li className="py-4">
			<div className="flex flex-wrap items-center gap-x-3 gap-y-2">
				<div className="min-w-0 flex-1 basis-52">
					<p className="flex flex-wrap items-center gap-2 text-[15px] font-bold">{k.title}{k.price && <span className="text-xs font-semibold text-[var(--cs-soft)]">{k.price}</span>}</p>
					<p className="text-[13px] leading-6 text-[var(--cs-soft)]">{on && row.account?.page ? `صفحة ${row.account.page}${row.account.instagram ? `، وإنستجرام ${row.account.instagram}` : '، ومفيش إنستجرام مربوط بيها'}` : k.does}</p>
				</div>
				{on ? <Tag tone="ok"><Check className="size-3.5" aria-hidden />متوصل</Tag> : <Tag>مش متوصل</Tag>}
				{!open && <Btn small kind={on ? 'plain' : 'main'} onClick={() => { setOpen(true); setResult(null); }}>{on ? 'غيّره' : 'وصّله'}</Btn>}
				{row?.from === 'page' && <IconBtn label={`شيل ${k.title}`} icon={Trash2} onClick={() => setAsk({ title: `تشيل ${k.title}؟`, text: 'الخطوة اللي بيعملها هتقف أو ترجع تجريبي لحد ما توصّله تاني.', yes: 'شيله', run: () => act.mutate({ method: 'delete', path: `keys/${name}`, ok: 'اتشال' }) })} />}
			</div>
			{row?.broken && <Note tone="warn" className="mt-3">المفتاح المحفوظ مابقاش بيتفتح على السيرفر. حطه من جديد.</Note>}
			{result && !result.pages && <Note tone={result.ok ? 'ok' : 'danger'} className="mt-3">{result.message}</Note>}
			{open && (
				<form className="mt-3 space-y-3" onSubmit={e => { e.preventDefault(); save(result?.pages ? page : undefined); }}>
					{k.steps && <ol className="list-decimal space-y-1.5 ps-5 text-[13px] leading-7">{k.steps.map((t, i) => <li key={t}>{t}{i === 1 && <span dir="ltr" className="mt-1 flex flex-wrap justify-end gap-1.5">{SCOPES.map(s => <code key={s} className="rounded-md bg-[var(--cs-tint)] px-2 text-xs leading-6">{s}</code>)}</span>}</li>)}</ol>}
					<div className="flex flex-wrap items-end gap-2">
						<label className="min-w-0 flex-1 basis-60 text-[13px] font-bold"><span className="mb-1 block">{k.field || 'المفتاح'}</span><Input type="password" dir="ltr" autoComplete="off" spellCheck={false} required minLength={3} value={value} onChange={e => { setValue(e.target.value); if (result?.pages) setResult(null); }} /></label>
						<Btn kind="main" type="submit" busy={act.isPending} disabled={!value.trim()}>{result?.pages ? 'وصّل الصفحة دي' : 'احفظ وجرّبه'}</Btn>
					</div>
					{result?.pages && <label className="block text-[13px] font-bold"><span className="mb-1 block">{result.message}</span><Select value={page} onChange={e => setPage(e.target.value)} options={result.pages.map(p => [p.id, p.name])} /></label>}
					<div className="flex flex-wrap items-center gap-x-4 text-[13px]">
						{k.url && <a href={k.url} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1 font-bold text-[var(--ui-accent-strong)]">{k.get}<ExternalLink className="size-3.5" aria-hidden /></a>}
						<button type="button" className="min-h-10 font-semibold text-[var(--cs-soft)]" onClick={() => { setOpen(false); setValue(''); setResult(null); }}>اقفل</button>
					</div>
					{k.note && <p className="text-xs leading-6 text-[var(--cs-soft)]">{k.note}</p>}
				</form>
			)}
			<Confirm ask={ask} onClose={() => setAsk(null)} />
		</li>
	);
}

/** The keys and accounts, or only the ones a step asked for. */
export default function Keys({ only }) {
	const q = useCs('keys');
	return (
		<Load q={q} lines={3}>{rows => {
			const row = n => rows.find(r => r.name === n);
			const list = names => <ul className="divide-y divide-[var(--cs-line)]">{names.map(n => <Row key={n} name={n} row={row(n)} open={Boolean(only) && !row(n)?.from} />)}</ul>;
			if (only) return list(only);
			return <>
				{list(MAIN)}
				<details className="mt-2 border-t border-[var(--cs-line)] pt-2"><summary className="min-h-11 py-2.5 text-sm font-bold">خدمات تانية، مش لازم</summary>{list(Object.keys(KEYS).filter(n => !MAIN.includes(n)))}</details>
				<p className="mt-3 text-[13px] leading-7 text-[var(--cs-soft)]">المفاتيح بتتحفظ مشفرة على السيرفر، ومابتظهرش تاني هنا ولا في النسخ الاحتياطية.</p>
			</>;
		}}</Load>
	);
}
export const KeysModal = ({ only, onClose }) => <Modal open onClose={onClose} title={only.length > 1 ? 'وصّل حساب النشر' : `وصّل ${KEYS[only[0]].title}`}><Keys only={only} /></Modal>;

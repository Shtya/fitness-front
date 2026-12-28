'use client';

import { useEffect, useRef, useState } from 'react';
import axios from 'axios';

const API = `${(process.env.NEXT_PUBLIC_BASE_URL || '').replace(/\/$/, '')}/api/v1/public/olive-waitlist`;
const KEY = 'olive-waitlist-leave';
const say = e => (/[\u0600-\u06FF]/.test(e?.response?.data?.message || '') ? e.response.data.message : e?.response ? 'حصلت مشكلة. جرّب تاني بعد شوية.' : 'مش قادرين نوصل للسيرفر. اتأكد من النت وجرّب تاني.');
const box = 'min-h-12 w-full rounded-xl border bg-white px-4 text-base outline-offset-2 focus-visible:outline-2';

/** Public page: a name, one way to reach the person, clear consent, and a way out at any time. */
export default function OliveWaitlistPage() {
	const [info, setInfo] = useState(null);
	const [error, setError] = useState('');
	const [f, set] = useState({ name: '', contact: '', consent: false, website: '' });
	const [busy, setBusy] = useState(false);
	const [done, setDone] = useState(null);
	const [forget, setForget] = useState({ open: false, contact: '', sent: false });
	const from = useRef({});
	const opened = useRef(0);

	useEffect(() => {
		const p = new URLSearchParams(window.location.search);
		from.current = { ref: p.get('ref') || undefined, platform: p.get('platform') || undefined };
		opened.current = Date.now();
		// The private link carries its key after #, which browsers never send to a server.
		const leave = window.location.hash.match(/^#leave=([\w-]{20,100})$/)?.[1];
		const saved = leave || localStorage.getItem(KEY);
		if (saved) setDone({ token: saved, old: true });
		axios.get(API).then(({ data }) => {
			setInfo(data);
			document.title = data.brand;
			if (data.enabled && !sessionStorage.getItem('olive-visit')) { sessionStorage.setItem('olive-visit', '1'); axios.post(`${API}/visit`, from.current).catch(() => {}); }
		}).catch(e => setError(say(e)));
	}, []);

	const run = async work => { setBusy(true); setError(''); try { await work(); } catch (e) { setError(say(e)); } finally { setBusy(false); } };
	const join = e => {
		e.preventDefault();
		run(async () => {
			const { data } = await axios.post(`${API}/join`, { ...f, ...from.current, elapsedMs: Date.now() - opened.current });
			if (data.token) localStorage.setItem(KEY, data.token);
			setDone({ token: data.token });
		});
	};
	const leave = () => run(async () => { await axios.post(`${API}/leave`, { token: done.token }); localStorage.removeItem(KEY); window.history.replaceState(null, '', window.location.pathname); setDone({ left: true }); });

	const c = info?.colors || { olive: '#59672F', cream: '#F4EDDC', gold: '#C3A256', ink: '#262A1B' };
	const main = 'inline-flex min-h-12 w-full items-center justify-center rounded-xl px-5 text-base font-bold text-white disabled:opacity-60';
	return (
		<main dir="rtl" lang="ar" className="min-h-dvh px-5 py-10" style={{ background: c.cream, color: c.ink, colorScheme: 'light' }}>
			<div className="mx-auto w-full max-w-md">
				<svg viewBox="0 0 220 60" className="w-40" aria-hidden><path d="M6 46C60 20 130 14 214 26" fill="none" stroke={c.olive} strokeWidth="2.5" strokeLinecap="round" />{[[40, 32, -28], [78, 21, -20], [118, 17, -12], [160, 18, -4], [60, 38, 24], [100, 29, 24], [142, 27, 28]].map(([x, y, r], i) => <ellipse key={i} cx={x} cy={y} rx="15" ry="5.5" transform={`rotate(${r} ${x} ${y})`} fill={i === 4 || i === 5 ? c.gold : c.olive} />)}</svg>
				{!info && !error && <div role="status" aria-label="بيحمّل" className="mt-8 h-72 animate-pulse rounded-2xl bg-black/5 motion-reduce:animate-none" />}
				{info && (
					<>
						<p className="mt-6 text-lg font-bold" style={{ color: c.olive }}>{info.brand}</p>
						<h1 className="mt-1 text-balance text-4xl font-extrabold leading-[1.35]">{info.headline}</h1>
						<p className="mt-3 text-lg leading-8">{info.intro}</p>
						{done?.left ? <p role="status" className="mt-8 text-lg font-bold">بياناتك اتمسحت.</p> : done ? (
							<div role="status" className="mt-8 rounded-2xl bg-white/70 p-5">
								<p className="text-lg font-bold">{done.old ? 'إنت مسجل معانا.' : 'تمام، سجلناك.'}</p>
								<p className="mt-1 leading-7">هنكلمك مرة لما البيع يبدأ.</p>
								{done.token && <><button type="button" disabled={busy} onClick={leave} className="mt-4 min-h-11 font-bold underline underline-offset-4">امسح بياناتي</button><p className="text-sm leading-6">أو احتفظ بالرابط ده وامسحها بيه من أي جهاز: <button type="button" className="font-bold underline" onClick={() => navigator.clipboard?.writeText(`${window.location.origin}${window.location.pathname}#leave=${done.token}`)}>انسخ الرابط</button></p></>}
							</div>
						) : info.enabled ? (
							<form onSubmit={join} className="mt-8 space-y-4">
								<div><label htmlFor="w-name" className="mb-1 block font-bold">الاسم</label><input id="w-name" required maxLength={80} autoComplete="name" value={f.name} onChange={e => set({ ...f, name: e.target.value })} className={box} style={{ borderColor: c.gold }} /></div>
								<div><label htmlFor="w-contact" className="mb-1 block font-bold">موبايل أو إيميل</label><input id="w-contact" required maxLength={200} dir="ltr" value={f.contact} onChange={e => set({ ...f, contact: e.target.value })} className={`${box} text-right`} style={{ borderColor: c.gold }} /></div>
								<div aria-hidden className="absolute -start-[9999px] h-0 overflow-hidden"><label>Website<input tabIndex={-1} autoComplete="off" value={f.website} onChange={e => set({ ...f, website: e.target.value })} /></label></div>
								<label className="flex cursor-pointer items-start gap-3 leading-7"><input type="checkbox" required checked={f.consent} onChange={e => set({ ...f, consent: e.target.checked })} className="mt-1 size-5 shrink-0" style={{ accentColor: c.olive }} />{info.consent}</label>
								<button type="submit" disabled={busy} className={main} style={{ background: c.olive }}>{busy ? 'بنسجلك' : 'بلغوني لما البيع يبدأ'}</button>
							</form>
						) : <p className="mt-8 rounded-2xl bg-white/70 p-5 text-lg font-bold">القايمة لسه ماتفتحتش. ارجع لنا قريب.</p>}
						{!done && (
							<div className="mt-8 border-t pt-4 text-sm" style={{ borderColor: c.gold }}>
								{forget.sent ? <p role="status">وصلنا طلبك، وهنمسح البيانات بعد ما نراجعه.</p> : !forget.open ? <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => setForget({ ...forget, open: true })}>سجلت قبل كده وعايز تمسح بياناتك؟</button> : (
									<form className="flex gap-2" onSubmit={e => { e.preventDefault(); run(async () => { await axios.post(`${API}/forget`, { contact: forget.contact }); setForget({ ...forget, sent: true }); }); }}><input required dir="ltr" aria-label="الموبايل أو الإيميل اللي سجلت بيه" placeholder="الموبايل أو الإيميل" value={forget.contact} onChange={e => setForget({ ...forget, contact: e.target.value })} className={`${box} text-right`} style={{ borderColor: c.gold }} /><button type="submit" disabled={busy} className="min-h-12 shrink-0 rounded-xl px-4 font-bold text-white" style={{ background: c.olive }}>اطلب المسح</button></form>
								)}
							</div>
						)}
					</>
				)}
				{error && <p role="alert" className="mt-5 rounded-xl bg-white p-4 font-bold text-[#8c2b20]">{error}</p>}
			</div>
		</main>
	);
}

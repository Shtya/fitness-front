'use client';

import { useDeferredValue, useState } from 'react';
import { BookMarked, Plus } from 'lucide-react';
import { useCs } from '../_lib/api';
import { SOURCE_KINDS } from '../_lib/constants';
import { Btn, Empty, Input, Load, Panel, Segment, Select } from '../_components/ui';
import SourceCard from '../_components/SourceCard';
import SourceForm from '../_components/SourceForm';

export default function Sources({ open }) {
	const [f, set] = useState({ q: '', kind: '', status: '' });
	const [adding, setAdding] = useState(false);
	const q = useDeferredValue(f.q);
	const query = new URLSearchParams(Object.entries({ ...f, q }).filter(([, v]) => v)).toString();
	const sources = useCs(`sources${query ? `?${query}` : ''}`, { placeholderData: p => p });
	return (
		<>
			<Panel title="مكتبة المصادر" hint="الكتابة بتعتمد على اللي راجعته بس. والمصدر الواحد ينفع لأكتر من فكرة." actions={<Btn kind="main" icon={Plus} onClick={() => setAdding(true)}>مصدر جديد</Btn>}>
				<div className="grid gap-2 sm:grid-cols-[2fr_1fr_auto]">
					<Input type="search" aria-label="دور في المصادر" placeholder="دور في المصادر" value={f.q} onChange={e => set({ ...f, q: e.target.value })} />
					<Select aria-label="النوع" value={f.kind} onChange={e => set({ ...f, kind: e.target.value })} options={[['', 'كل الأنواع'], ...Object.entries(SOURCE_KINDS)]} />
					<Segment label="الحالة" value={f.status} onChange={status => set({ ...f, status })} options={[['', 'الكل'], ['pending', 'لسه'], ['reviewed', 'متراجع']]} />
				</div>
			</Panel>
			<Load q={sources}>{list => list.length ? <div className="grid items-start gap-3 md:grid-cols-2">{list.map(s => <SourceCard key={s.id} s={s} openIdea={open} />)}</div> : <Panel><Empty icon={BookMarked} title={query ? 'مفيش مصادر بالمواصفات دي' : 'لسه مفيش مصادر'} action={!query && <Btn kind="main" onClick={() => setAdding(true)}>ضيف أول مصدر</Btn>} /></Panel>}</Load>
			<SourceForm open={adding} onClose={() => setAdding(false)} />
		</>
	);
}

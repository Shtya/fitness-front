'use client';

import { useState } from 'react';
import { CirclePause, Play, UserRound } from 'lucide-react';
import { openName, sameName } from './queue';
import { Btn, useWords } from './parts';

/** Posts that wait for him: he paused them, or Facebook is open on another account. */
export default function Paused({ held, stopped, channel, onGoOn, onPostFrom }) {
	const { t, f } = useWords();
	const q = t.queue;
	const [busy, setBusy] = useState('');
	const count = held.length + stopped.length;
	if (!count) return null;
	const last = stopped.at(-1);
	const other = last?.problem === 'account' ? openName(last) : '';
	const choose = other && channel && !sameName(other, channel.name);
	const act = async (key, work) => { setBusy(key); await work(); setBusy(''); };
	return (
		<section className="so-paused" role="status">
			<CirclePause aria-hidden />
			<div><h2>{choose ? q.which : last?.problem === 'login' ? q.login : q.paused}</h2><p>{choose ? q.whichText(other, channel.name) : last?.problem === 'login' ? q.loginText : q.waiting(count, f.number(count))}</p></div>
			<div className="so-paused__acts">
				{choose && <Btn kind="main" icon={UserRound} busy={busy === 'from'} disabled={Boolean(busy)} onClick={() => act('from', () => onPostFrom(other))}>{q.from(other)}</Btn>}
				<Btn kind={choose ? '' : 'main'} icon={Play} busy={busy === 'on'} disabled={Boolean(busy)} onClick={() => act('on', onGoOn)}>{choose ? q.stay(channel.name) : q.goOn}</Btn>
			</div>
		</section>
	);
}

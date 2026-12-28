import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { initials } from '../meta-whatsapp/mw-helpers';
import { digits } from './bulk-utils';

const CHUNK = 100;

/** The people of a bulk send: search, one filter per state, and a click shows that person's message. */
export default function BulkList({ rows, states, activeKey, onPick, t }) {
	const [query, setQuery] = useState('');
	const [state, setState] = useState('');
	const [limit, setLimit] = useState(CHUNK);
	const counts = useMemo(() => rows.reduce((sum, row) => ({ ...sum, [row.state]: (sum[row.state] || 0) + 1 }), {}), [rows]);
	const present = states.filter(id => counts[id]);
	const active = present.includes(state) ? state : '';
	const shown = useMemo(() => {
		const words = query.trim().toLowerCase();
		const number = digits(query);
		return rows.filter(row => (!active || row.state === active) && (!words || `${row.name} ${row.city || ''}`.toLowerCase().includes(words) || (number.length > 2 && digits(row.phone).includes(number))));
	}, [rows, active, query]);

	return (
		<div className="ls-people">
			<div className="ls-people__tools">
				<label className="ls-search">
					<Search />
					<input type="search" className="ls-input" value={query} onChange={e => setQuery(e.target.value)} placeholder={t.search} aria-label={t.search} />
				</label>
				{present.length > 1 ? (
					<div className="ls-people__states" role="group" aria-label={t.filter}>
						<button type="button" aria-pressed={!active} onClick={() => setState('')}>{t.all}<b>{rows.length}</b></button>
						{present.map(id => (
							<button key={id} type="button" className={`is-${id}`} aria-pressed={active === id} onClick={() => setState(id)}>{t.states[id]}<b>{counts[id]}</b></button>
						))}
					</div>
				) : null}
			</div>
			<ul>
				{shown.slice(0, limit).map(row => (
					<li key={row.key}>
						<button type="button" className="ls-who" aria-pressed={row.key === activeKey} title={t.pick} onClick={() => onPick(row)}>
							<span className="ls-who__face" aria-hidden>{initials(row.name)}</span>
							<span className="ls-who__text">
								<b dir="auto">{row.name}</b>
								<small><bdi dir="ltr">{row.phone}</bdi>{row.city ? <span>{row.city}</span> : null}</small>
								{row.note ? <small className="is-note" dir="auto">{row.note}</small> : null}
							</span>
							<em className={`is-${row.state}`}>{t.states[row.state]}</em>
						</button>
					</li>
				))}
			</ul>
			{!shown.length ? <p className="ls-none">{t.noMatch}</p> : null}
			{shown.length > limit ? <button type="button" className="ls-btn is-wide" onClick={() => setLimit(limit + CHUNK)}>{t.more}<b>{shown.length - limit}</b></button> : null}
		</div>
	);
}

import { useEffect, useRef, useState } from 'react';
import { LoaderCircle, Search, X } from 'lucide-react';
import { ICONS } from './place-icons';
import { distanceText, linkIn, metersBetween, NEARBY, nearby, parsePoint, plusCodeIn, searchMap, suggest } from './places-lib';

const isLocation = text => Boolean(linkIn(text) || parsePoint(text) || plusCodeIn(text));

/**
 * Search over the whole map: names as he types, and links or coordinates on paste.
 * `onLocate` turns a link or code into a point and answers false when it can't.
 */
export default function MapSearch({ shut, view, me, locale, onPick, onLocate, t }) {
	const [text, setText] = useState('');
	const [state, setState] = useState(null); // { busy } | { items } | { problem }
	const [open, setOpen] = useState(false); // focused with nothing typed: offers what is around
	const box = useRef(null);
	const run = useRef(0);
	const wait = useRef(0);
	useEffect(() => () => clearTimeout(wait.current), []);
	const listed = Boolean(open || state?.items?.length || state?.problem);
	/* A touch outside only closes the list; it does not also mark a spot on the map. */
	useEffect(() => {
		if (!listed) return undefined;
		const away = event => {
			if (box.current.contains(event.target)) return;
			shut.current = Date.now();
			setOpen(false);
			setState(null);
			box.current.querySelector('input').blur();
		};
		document.addEventListener('pointerdown', away, true);
		return () => document.removeEventListener('pointerdown', away, true);
	}, [listed, shut]);

	const around = async type => {
		const mine = (run.current += 1);
		setText(t.icons[type]);
		setState({ busy: true });
		let next;
		try {
			const items = await nearby(type, me || view(), t.icons[type]);
			next = { items, problem: items.length ? '' : t.nearbyNone };
		} catch {
			next = { problem: t.searchFailed };
		}
		if (mine === run.current) setState(next);
	};

	const find = async (query, whole) => {
		const mine = (run.current += 1);
		setState(prev => ({ ...prev, problem: '', busy: true }));
		let next;
		try {
			const items = await (whole ? searchMap : suggest)(query, view(), locale);
			next = { items, problem: items.length ? '' : t.noResults };
		} catch {
			next = { problem: whole ? t.searchFailed : t.pressEnter };
		}
		if (mine === run.current) setState(next);
	};
	const locate = async value => {
		clearTimeout(wait.current);
		const mine = (run.current += 1);
		setText(value.replace(/\s+/g, ' '));
		setState({ busy: true });
		const found = await onLocate(value);
		if (mine !== run.current) return;
		if (found) setText('');
		setState(found ? null : { problem: t.linkFailed });
	};
	const clear = () => {
		clearTimeout(wait.current);
		run.current += 1;
		setText('');
		setState(null);
		setOpen(false);
	};
	const type = value => {
		clearTimeout(wait.current);
		run.current += 1;
		setText(value);
		setOpen(true);
		const query = value.trim();
		if (query.length < 2) setState(null);
		else if (!isLocation(query)) wait.current = setTimeout(() => find(query), 450);
	};
	const submit = event => {
		event.preventDefault();
		clearTimeout(wait.current);
		const query = text.trim();
		if (query) void (isLocation(query) ? locate(query) : find(query, true));
	};
	const paste = event => {
		const value = event.clipboardData.getData('text').trim();
		if (!isLocation(value)) return;
		event.preventDefault();
		void locate(value);
	};

	return (
		<div className="pl-find" ref={box} onKeyDown={event => event.key === 'Escape' && clear()}>
			<form className="pl-search" role="search" onSubmit={submit}>
				<button type="submit" className="pl-icon" title={t.searchLabel} aria-label={t.searchLabel}>{state?.busy ? <LoaderCircle className="animate-spin" /> : <Search />}</button>
				<input value={text} dir={text ? 'auto' : undefined} enterKeyHint="search" autoComplete="off" aria-label={t.searchLabel} placeholder={t.searchHint} onFocus={() => setOpen(true)} onPaste={paste} onChange={event => type(event.target.value)} />
				{text ? <button type="button" className="pl-icon" title={t.clear} aria-label={t.clear} onClick={clear}><X /></button> : null}
			</form>
			{open && !text && !state ? (
				<div className="pl-results">
					<p className="pl-hint">{me ? t.nearby : t.nearbyMap}</p>
					<div className="pl-near">
						{Object.keys(NEARBY).map(type => {
							const Icon = ICONS[type];
							return <button key={type} type="button" onClick={() => around(type)}><Icon aria-hidden />{t.icons[type]}</button>;
						})}
					</div>
				</div>
			) : null}
			{state?.items?.length || state?.problem ? (
				<div className="pl-results nice-scroll" aria-live="polite">
					{state.problem ? <p className="pl-hint">{state.problem}</p> : (
						<ul>
							{state.items.map(item => {
								const Icon = ICONS[item.icon] || ICONS.pin;
								return (
									<li key={item.id}>
										<button type="button" className="pl-row" onClick={() => { clear(); onPick(item); }}>
											<Icon aria-hidden />
											<span className="pl-row__two"><b dir="auto">{item.name}</b><small dir="auto">{item.address}</small></span>
											{me ? <small>{distanceText(metersBetween(me, item), t)}</small> : null}
										</button>
									</li>
								);
							})}
						</ul>
					)}
				</div>
			) : null}
		</div>
	);
}

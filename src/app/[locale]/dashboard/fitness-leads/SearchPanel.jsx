import { useRef, useState } from 'react';
import { CircleStop, KeyRound, LoaderCircle, Plus, Search, Sparkles, X } from 'lucide-react';
import MarkdownMessage from '../ai-free/MarkdownMessage';
import { DEFAULT_KEYWORDS, MORE_KEYWORDS, NO_LIMIT, mostRequests } from './lead-utils';

const LIMITS = [120, 300, 1000, 3000, NO_LIMIT];

function Tags({ label, hideLabel, hint, values, onChange, placeholder, suggestions, t }) {
	const [draft, setDraft] = useState('');
	const inputRef = useRef(null);
	const unused = suggestions.filter(s => !values.includes(s)).slice(0, 8);
	const add = raw => {
		const next = String(raw).split(/[,،\n]/).map(v => v.trim()).filter(v => v && !values.includes(v));
		if (next.length) onChange([...values, ...new Set(next)]);
		setDraft('');
	};
	return (
		<div className={hideLabel ? 'ls-sub' : 'ls-field'}>
			{hideLabel ? null : <div className="ls-label">{label}</div>}
			<div className="ls-tags" onClick={e => e.target === e.currentTarget && inputRef.current?.focus()}>
				{values.map(item => (
					<span key={item} className="ls-tag">
						<bdi>{item}</bdi>
						<button type="button" aria-label={`${t.remove} ${item}`} onClick={() => onChange(values.filter(v => v !== item))}>
							<X />
						</button>
					</span>
				))}
				<input
					ref={inputRef}
					value={draft}
					dir="auto"
					aria-label={label}
					placeholder={values.length ? '' : placeholder}
					onChange={e => setDraft(e.target.value)}
					onBlur={() => draft.trim() && add(draft)}
					onKeyDown={e => {
						if (e.key === 'Enter' || e.key === ',' || e.key === '،') {
							e.preventDefault();
							add(draft);
						} else if (e.key === 'Backspace' && !draft) {
							onChange(values.slice(0, -1));
						}
					}}
				/>
			</div>
			{hint ? <p className="ls-hint">{hint}</p> : null}
			{unused.length ? (
				<div className="ls-suggest">
					{unused.map(s => (
						<button key={s} type="button" onClick={() => add(s)}>
							<Plus />
							<bdi>{s}</bdi>
						</button>
					))}
				</div>
			) : null}
		</div>
	);
}

function Toggle({ checked, onChange, label, hint }) {
	return (
		<label className="ls-toggle">
			<span>
				<b>{label}</b>
				<small>{hint}</small>
			</span>
			<input type="checkbox" role="switch" checked={checked} onChange={e => onChange(e.target.checked)} />
		</label>
	);
}

export default function SearchPanel({ form, onForm, options, ai, intentRef, keyMissing, onKeys, busy, live, stopping, onStop, onStart, isAr, t }) {
	const country = options?.countries?.find(c => c.key === form.countryKey);
	const keywords = [...DEFAULT_KEYWORDS, ...MORE_KEYWORDS[isAr ? 'ar' : 'en']];
	const newKeywords = ai.keywords.filter(k => !form.categories.includes(k));
	const addKeywords = list => onForm({ categories: [...form.categories, ...list] });
	const cities = country?.cities || [];
	const requests = mostRequests(form, options);
	const ready = (form.allCities || form.cities.length > 0) && form.categories.length > 0;

	return (
		<form
			className="ls-side__form"
			onSubmit={e => {
				e.preventDefault();
				onStart();
			}}
		>
			<div className="ls-side__body ls-scroll">
				{keyMissing ? (
					<button type="button" className="ls-keyless" onClick={onKeys}>
						<KeyRound />
						<span>
							<b>{t.keyMissingTitle}</b>
							<small>{t.keyMissingHint}</small>
						</span>
					</button>
				) : null}

				<div className="ls-ai">
					<label className="ls-label" htmlFor="ls-intent">{t.aiTitle}</label>
					<div className="ls-ai__box">
						<textarea
							id="ls-intent"
							ref={intentRef}
							rows={2}
							dir="auto"
							value={ai.intent}
							placeholder={t.aiPlaceholder}
							onChange={e => ai.onIntent(e.target.value)}
							onKeyDown={e => {
								if (e.key === 'Enter' && !e.shiftKey) {
									e.preventDefault();
									ai.onSuggest();
								}
							}}
						/>
						<button type="button" className="ls-btn is-small" disabled={ai.loading || ai.intent.trim().length < 3} onClick={ai.onSuggest}>
							{ai.loading ? <LoaderCircle className="animate-spin" /> : <Sparkles />}
							{ai.loading ? t.aiSuggesting : t.aiSuggest}
						</button>
					</div>
					{ai.keywords.length ? (
						<div className="ls-suggest is-ai">
							{newKeywords.map(k => (
								<button key={k} type="button" onClick={() => addKeywords([k])}>
									<Plus />
									<bdi>{k}</bdi>
								</button>
							))}
							{newKeywords.length > 1 ? (
								<button type="button" className="is-all" onClick={() => addKeywords(newKeywords)}>{t.aiApply}</button>
							) : null}
							{!newKeywords.length ? <p className="ls-hint">{t.aiAllAdded}</p> : null}
						</div>
					) : null}
					{ai.rationale ? (
						<details className="ls-why">
							<summary>{t.aiWhy}</summary>
							<MarkdownMessage content={ai.rationale} />
						</details>
					) : null}
				</div>

				<Tags label={t.categories} values={form.categories} onChange={categories => onForm({ categories })} placeholder={t.keywordPlaceholder} suggestions={keywords} t={t} />

				<label className="ls-field">
					<span className="ls-label">{t.country}</span>
					<select
						className="ls-input"
						value={form.countryKey}
						onChange={e => {
							const next = options.countries.find(c => c.key === e.target.value);
							onForm({ countryKey: next.key, cities: next.cities.slice(0, 2) });
						}}
					>
						{(options?.countries || []).map(c => (
							<option key={c.key} value={c.key}>{isAr ? c.nameAr : c.name}</option>
						))}
					</select>
				</label>

				<div className="ls-field">
					<div className="ls-label">{t.cities}</div>
					<div className="ls-limit" role="group" aria-label={t.cities}>
						<button type="button" aria-pressed={form.allCities} onClick={() => onForm({ allCities: true })}>{t.everyCity}</button>
						<button type="button" aria-pressed={!form.allCities} onClick={() => onForm({ allCities: false })}>{t.someCities}</button>
					</div>
					{form.allCities ? (
						<p className="ls-hint">{t.everyCityHint.replace('{n}', cities.length)}</p>
					) : (
						<Tags values={form.cities} onChange={next => onForm({ cities: next })} label={t.cities} hideLabel placeholder={t.cityPlaceholder} suggestions={cities} t={t} />
					)}
				</div>

				<div className="ls-field">
					<label className="ls-label" htmlFor="ls-max">{t.maxPlaces}</label>
					<div className="ls-limit">
						{LIMITS.map(n => (
							<button key={n} type="button" aria-pressed={form.maxPlaces === n} onClick={() => onForm({ maxPlaces: n })}>{n === NO_LIMIT ? t.noLimit : n}</button>
						))}
						<input
							id="ls-max"
							type="number"
							min={5}
							max={NO_LIMIT}
							required={form.maxPlaces !== NO_LIMIT}
							placeholder="∞"
							value={form.maxPlaces === NO_LIMIT ? '' : form.maxPlaces}
							onChange={e => onForm({ maxPlaces: e.target.value === '' ? '' : Number(e.target.value) })}
						/>
					</div>
					<p className="ls-hint">{form.maxPlaces === NO_LIMIT ? t.noLimitTip : t.maxPlacesTip}</p>
					{requests ? <p className="ls-hint">{t.requestsTip.replace('{n}', requests.toLocaleString('en'))}</p> : null}
				</div>

				<Toggle checked={form.enrichWebsites} onChange={enrichWebsites => onForm({ enrichWebsites })} label={t.enrichWeb} hint={t.enrichHint} />
				<Toggle checked={form.useOsm} onChange={useOsm => onForm({ useOsm })} label={t.useOsm} hint={t.osmHint} />
			</div>
			<div className="ls-side__foot">
				{live ? (
					<button type="button" className="ls-btn is-stop is-wide" disabled={stopping} onClick={onStop}>
						{stopping ? <LoaderCircle className="animate-spin" /> : <CircleStop />}
						{t.stop}
					</button>
				) : (
					<button type="submit" className="ls-btn is-primary is-wide" disabled={busy || !ready}>
						{busy ? <LoaderCircle className="animate-spin" /> : <Search />}
						{busy ? t.running : t.start}
					</button>
				)}
				{!ready ? <p className="ls-hint">{t.needBoth}</p> : null}
			</div>
		</form>
	);
}

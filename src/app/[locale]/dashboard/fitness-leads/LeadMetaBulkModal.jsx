'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, CircleStop, Eye, LoaderCircle, MessageSquareText, Send, TriangleAlert, Users, X } from 'lucide-react';
import { metaWhatsAppApi } from '../meta-whatsapp/meta-whatsapp-api';
import { nextLabelColor } from '../meta-whatsapp/labels';
import { TemplateBubble } from '../meta-whatsapp/mw-ui';
import BulkList from './BulkList';
import BulkProgress from './BulkProgress';
import { LEAD_FIELDS, bulkPeople, durationText, fieldValue, filledTemplate, templateVariables, unitText } from './bulk-utils';
import '../meta-whatsapp/meta-whatsapp.css';

const SPEEDS = [5, 10, 20];
const STATES = ['new', 'before', 'missing', 'invalid'];
const NO_LEADS = [];

const keyOf = template => `${template.name}::${template.language}`;
const isLive = job => ['queued', 'running'].includes(job?.status);
const stamped = job => ({ ...job, fetchedAt: Date.now() });

function errorText(err, fallback) {
	const message = err?.response?.data?.message;
	return (Array.isArray(message) ? message.join(', ') : message) || fallback;
}

/** Sends one approved Meta template to many businesses, with the message always in view. */
export default function LeadMetaBulkModal({ onClose, leads = NO_LEADS, jobId, scope, t: page, isAr }) {
	const t = page.bulk;
	const [templates, setTemplates] = useState(null);
	const [templateKey, setTemplateKey] = useState('');
	const [chosen, setChosen] = useState({}); // variable id -> field, only what was changed
	const [rate, setRate] = useState(5);
	const [checked, setChecked] = useState(null);
	const [checking, setChecking] = useState(true);
	const [labels, setLabels] = useState(null); // null: this server has no categories
	const [labelId, setLabelId] = useState(''); // '' none, 'new', or an id
	const [newLabel, setNewLabel] = useState('');
	const [tab, setTab] = useState('message'); // message | people | preview (phones only)
	const [picked, setPicked] = useState(null);
	const [job, setJob] = useState(null);
	const [busy, setBusy] = useState('');
	const [error, setError] = useState('');
	const boxRef = useRef(null);

	useEffect(() => {
		let gone = false;
		boxRef.current?.focus();
		metaWhatsAppApi
			.templates()
			.then(rows => {
				if (gone) return;
				const approved = (Array.isArray(rows) ? rows : []).filter(row => row.status === 'APPROVED');
				setTemplates(approved);
				const first = approved.find(row => row.category === 'MARKETING') || approved[0];
				if (first) setTemplateKey(prev => prev || keyOf(first));
			})
			.catch(err => {
				if (gone) return;
				setTemplates([]);
				setError(errorText(err, t.loadFailed));
			});
		metaWhatsAppApi.labels().then(rows => !gone && setLabels(Array.isArray(rows) ? rows : null)).catch(() => null);
		// A send that was left running is shown again, so it can still be followed and stopped.
		metaWhatsAppApi
			.listBulk()
			.then(jobs => (Array.isArray(jobs) ? jobs.find(isLive) : null))
			.then(running => running && metaWhatsAppApi.getBulk(running.id))
			.then(running => {
				if (gone || !running) return;
				setJob(stamped(running));
				setTemplateKey(`${running.templateName}::${running.templateLanguage}`);
				setChosen(running.templateComponents?.variableMap || {});
			})
			.catch(() => null);
		return () => {
			gone = true;
		};
	}, [t]);

	const phones = useMemo(() => [...new Set(leads.map(lead => lead.phone).filter(Boolean))], [leads]);
	useEffect(() => {
		let gone = false;
		setChecking(true);
		metaWhatsAppApi
			.checkBulkPhones(phones)
			.then(res => !gone && setChecked(new Map((res.phones || []).map(row => [row.phone, row]))))
			.catch(() => !gone && setChecked(null))
			.finally(() => !gone && setChecking(false));
		return () => {
			gone = true;
		};
	}, [phones]);

	useEffect(() => {
		const onKey = e => e.key === 'Escape' && onClose();
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [onClose]);

	const live = isLive(job);
	const liveId = live ? job.id : null;
	useEffect(() => {
		if (!liveId) return undefined;
		let timer;
		let gone = false;
		const read = async () => {
			const next = await metaWhatsAppApi.getBulk(liveId).catch(() => null);
			if (gone) return;
			if (next) setJob(stamped(next));
			timer = setTimeout(read, 1500);
		};
		timer = setTimeout(read, 700);
		return () => {
			gone = true;
			clearTimeout(timer);
		};
	}, [liveId]);

	const template = useMemo(() => templates?.find(row => keyOf(row) === templateKey) || null, [templates, templateKey]);
	const vars = useMemo(() => templateVariables(template), [template]);
	const fields = useMemo(() => Object.fromEntries(vars.map(v => [v.id, chosen[v.id] || v.field])), [vars, chosen]);
	const people = useMemo(() => bulkPeople(leads, checked, Object.values(fields)), [leads, checked, fields]);
	const ready = people.filter(person => person.state === 'new');
	const missing = people.find(person => person.state === 'missing');
	const missingCount = people.filter(person => person.state === 'missing').length;

	const rows = ready.length ? ready : people;
	const person = picked || rows[0] || null;
	const at = rows.findIndex(row => row.key === person?.key);
	const message = useMemo(() => (template ? filledTemplate(template, fields, person?.lead) : null), [template, fields, person]);

	const perMinute = Math.min(60, Math.max(1, Number(rate) || 5));
	const everySeconds = Math.round(60 / perMinute);
	const total = durationText(ready.length * (60 / perMinute), isAr);
	const section = tab === 'preview' ? 'message' : tab;

	async function start(e) {
		e.preventDefault();
		if (!template || !ready.length) return;
		setBusy('start');
		setError('');
		try {
			let category = labelId;
			if (labelId === 'new') {
				const made = await metaWhatsAppApi.createLabel({ name: newLabel.trim(), color: nextLabelColor(labels) });
				// Kept, so pressing send again after a failed start does not create it twice.
				setLabels(list => [...list, made]);
				setLabelId(made.id);
				category = made.id;
			}
			const result = await metaWhatsAppApi.startBulk({
				...(category ? { labelId: category } : {}),
				templateName: template.name,
				language: template.language,
				rateLimitPerMinute: perMinute,
				variableMap: vars.length ? fields : undefined,
				...(scope === 'sheet' && jobId ? { jobId } : { recipients: people.map(p => ({ leadId: p.lead.id, phone: p.phone, displayName: p.lead.businessName })) }),
			});
			setJob(stamped(result));
		} catch (err) {
			setError(errorText(err, t.startFailed));
		} finally {
			setBusy('');
		}
	}

	async function stop() {
		setBusy('stop');
		setError('');
		try {
			setJob(stamped(await metaWhatsAppApi.cancelBulk(job.id)));
		} catch (err) {
			setError(errorText(err, t.stopFailed));
		} finally {
			setBusy('');
		}
	}

	const tabs = [
		job ? null : { id: 'message', icon: MessageSquareText, label: t.tabMessage },
		{ id: 'people', icon: Users, label: job ? t.tabProgress : t.tabPeople, n: job ? 0 : people.length },
		{ id: 'preview', icon: Eye, label: t.tabPreview, small: true },
	].filter(Boolean);
	const current = job && tab === 'message' ? 'people' : tab;

	// Drawn on the body: inside the page it would open under the dashboard's side menu.
	return createPortal(
		<div className="ls-veil" dir={isAr ? 'rtl' : 'ltr'} onMouseDown={e => e.target === e.currentTarget && onClose()}>
			<form ref={boxRef} className="ls-bulk" role="dialog" aria-modal="true" aria-labelledby="ls-bulk-title" tabIndex={-1} onSubmit={start}>
				<header className="ls-bulk__head">
					<div>
						<h2 id="ls-bulk-title">{t.title}</h2>
						<p>{t.hint}</p>
					</div>
					<button type="button" className="ls-icon" title={page.waClose} aria-label={page.waClose} onClick={onClose}><X /></button>
				</header>

				<div className={`ls-tabs ${job ? 'ls-only-sm' : ''}`} role="tablist">
					{tabs.map(({ id, icon: Icon, label, n, small }) => (
						<button key={id} type="button" role="tab" aria-selected={current === id} className={small ? 'ls-only-sm' : ''} onClick={() => setTab(id)}>
							<Icon />{label}{n ? <b>{n}</b> : null}
						</button>
					))}
				</div>

				<div className={`ls-bulk__body ${tab === 'preview' ? 'is-preview' : ''}`}>
					<div key={job ? 'job' : section} className="ls-bulk__main ls-scroll">
						{error ? <p className="ls-alert" role="alert" dir="auto">{error}</p> : null}
						{job ? (
							<BulkProgress job={job} live={live} leads={leads} activeKey={picked?.key} onPick={setPicked} isAr={isAr} t={t} />
						) : section === 'people' ? (
							<>
								<p className="ls-hint">{checking ? t.checking : checked ? t.peopleHint : t.checkFailed}</p>
								<BulkList rows={people} states={STATES} activeKey={person?.key} onPick={setPicked} t={t} />
							</>
						) : !templates ? (
							<div className="ls-wait"><LoaderCircle className="animate-spin mx-auto" />{t.loading}</div>
						) : !templates.length ? (
							error ? null : <p className="ls-none">{t.noTemplates}</p>
						) : (
							<>
								<div className="ls-field">
									<label className="ls-label" htmlFor="ls-bulk-template">{t.template}</label>
									<select id="ls-bulk-template" className="ls-input" value={templateKey} onChange={e => setTemplateKey(e.target.value)} required>
										{['MARKETING', 'UTILITY', ''].map(category => {
											const list = templates.filter(row => (category ? row.category === category : !['MARKETING', 'UTILITY'].includes(row.category)));
											return list.length ? (
												<optgroup key={category} label={t.categories[category || 'OTHER']}>
													{list.map(row => <option key={keyOf(row)} value={keyOf(row)}>{`${row.name} (${languageName(row.language, isAr)})`}</option>)}
												</optgroup>
											) : null;
										})}
									</select>
									{template && t.categoryHints[template.category] ? <p className={`ls-hint ${template.category === 'UTILITY' ? 'is-warn' : ''}`}>{t.categoryHints[template.category]}</p> : null}
								</div>

								{vars.length ? (
									<div className="ls-field">
										<div className="ls-label">{t.vars}</div>
										<p className="ls-hint">{t.varsHint}</p>
										<div className="ls-vars">
											{vars.map(v => (
												<label key={v.id}>
													<span>
														<b dir="ltr">{`{{${v.n}}}`}</b>
														{v.component === 'BUTTON' ? t.inButton.replace('{name}', v.button) : v.component === 'HEADER' ? t.inHeader : t.inBody}
													</span>
													<select className="ls-input" value={fields[v.id]} onChange={e => setChosen(prev => ({ ...prev, [v.id]: e.target.value }))}>
														{LEAD_FIELDS.map(id => <option key={id} value={id}>{t.fields[id]}</option>)}
													</select>
													<small>{t.example} <bdi>{fieldValue(person?.lead, fields[v.id]) || t.empty}</bdi></small>
												</label>
											))}
										</div>
										{missing ? (
											<p className="ls-hint is-warn"><TriangleAlert />{t.missing.replace('{n}', missingCount).replace('{field}', t.fields[missing.missing])}</p>
										) : null}
									</div>
								) : null}

								<div className="ls-field">
									<div className="ls-label">{t.speed}</div>
									<div className="ls-limit ls-speed" role="group" aria-label={t.speed}>
										{SPEEDS.map((n, i) => (
											<button key={n} type="button" aria-pressed={Number(rate) === n} onClick={() => setRate(n)}>
												{t.speeds[i]}<small>{t.perMinute.replace('{n}', n)}</small>
											</button>
										))}
										<label>
											<input type="number" min={1} max={60} required value={rate} onChange={e => setRate(e.target.value)} />
											<small>{t.perMinuteUnit}</small>
										</label>
									</div>
									<p className="ls-hint">{t.speedHint.replace('{s}', unitText(everySeconds, 'second', isAr))}</p>
									<p className={`ls-hint ${perMinute > 10 ? 'is-warn' : ''}`}>{perMinute > 10 ? <TriangleAlert /> : null}{t.speedRisk}</p>
								</div>

								{labels ? (
									<div className="ls-field">
										<label className="ls-label" htmlFor="ls-bulk-label">{t.label}</label>
										<select id="ls-bulk-label" className="ls-input" value={labelId} onChange={e => setLabelId(e.target.value)}>
											<option value="">{t.noLabel}</option>
											{labels.map(label => <option key={label.id} value={label.id}>{label.name}</option>)}
											<option value="new">{t.newLabel}</option>
										</select>
										{labelId === 'new' ? (
											<input className="ls-input ls-sub" value={newLabel} onChange={e => setNewLabel(e.target.value)} maxLength={40} required pattern=".*\S.*" autoFocus aria-label={t.labelName} placeholder={t.labelName} />
										) : null}
										<p className="ls-hint">{t.labelHint}</p>
									</div>
								) : null}
							</>
						)}
					</div>

					<aside className="ls-bulk__side">
						{person ? (
							<div className="ls-bulk__to">
								<div>
									<small>{t.previewFor}</small>
									<b dir="auto">{person.name}</b>
								</div>
								{!job && rows.length > 1 ? (
									<>
										<button type="button" className="ls-icon" disabled={at <= 0} title={t.previous} aria-label={t.previous} onClick={() => setPicked(rows[at - 1])}><ChevronLeft className="rtl:rotate-180" /></button>
										<button type="button" className="ls-icon" disabled={at === rows.length - 1} title={t.next} aria-label={t.next} onClick={() => setPicked(rows[at + 1])}><ChevronRight className="rtl:rotate-180" /></button>
									</>
								) : null}
							</div>
						) : null}
						<div className="ls-bulk__chat ls-scroll">
							{message ? <TemplateBubble {...message} /> : <p className="ls-hint">{templates ? t.noPreview : t.loading}</p>}
						</div>
					</aside>
				</div>

				<footer className="ls-bulk__foot">
					{job ? (
						<>
							<span />
							{live ? (
								<button type="button" className="ls-btn is-stop" disabled={busy === 'stop'} onClick={() => void stop()}>
									{busy === 'stop' ? <LoaderCircle className="animate-spin" /> : <CircleStop />}{t.stop}
								</button>
							) : null}
							<button type="button" className="ls-btn" onClick={onClose}>{page.waClose}</button>
						</>
					) : (
						<>
							<p>
								{checking ? t.checking : ready.length ? (
									<>
										{t.willReach} <b>{ready.length}</b>
										<small>{t.takes.replace('{time}', total)}</small>
									</>
								) : t.nobody}
							</p>
							<button type="submit" className="ls-btn is-primary" disabled={Boolean(busy) || checking || !template || !ready.length}>
								{busy === 'start' ? <LoaderCircle className="animate-spin" /> : <Send className="rtl:-scale-x-100" />}{t.start}
							</button>
						</>
					)}
				</footer>
			</form>
		</div>,
		document.body,
	);
}

function languageName(code, isAr) {
	try {
		return new Intl.DisplayNames([isAr ? 'ar' : 'en'], { type: 'language' }).of(String(code).replace('_', '-'));
	} catch {
		return code;
	}
}

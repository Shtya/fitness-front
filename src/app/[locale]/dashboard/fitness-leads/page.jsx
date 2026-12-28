'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useLocale } from 'next-intl';
import {
	ArrowLeft,
	ArrowRight,
	CircleAlert,
	Copy,
	Download,
	FileDown,
	History,
	KeyRound,
	LayoutTemplate,
	LoaderCircle,
	MessageCircle,
	Play,
	Radar,
	Search,
	X,
} from 'lucide-react';
import { FaFacebookMessenger, FaInstagram, FaWhatsapp } from 'react-icons/fa6';
import { metaWhatsAppApi } from '../meta-whatsapp/meta-whatsapp-api';
import { fitnessLeadsApi } from './fitness-leads-api';
import FitnessKeysModal from './FitnessKeysModal';
import LeadDetails from './LeadDetails';
import LeadHistoryPanel from './LeadHistoryPanel';
import LeadList, { RunStatus } from './LeadList';
import LeadWhatsAppCompose, { buildInstagramUrl, buildMessengerUrl } from './LeadWhatsAppCompose';
import SearchPanel from './SearchPanel';
import { COPY } from './lead-copy';
import { DEFAULT_KEYWORDS, DEFAULT_MAX_PLACES, CHANNELS, EMPTY_FILTERS, apiMessage, canContact, countBy, downloadLeadsCsv, filterLeads, hasPhone, isFiltered, isLiveJob, leadsCursor, mergeLeads, placesText, toCsv } from './lead-utils';
import { getLeadSendCount, incrementWaSend, loadWaSendCounts, resetWaSend, saveWaSendCounts, sendLevel } from './wa-send-store';
import './lead-scout.css';

// Brings the WhatsApp message preview with it, so it is only loaded when it is opened.
const LeadMetaBulkModal = dynamic(() => import('./LeadMetaBulkModal'), { ssr: false });

const POLL_MS = 1600;
const LEVELS = [0, 1, 2, 3];
const NO_LEADS = [];

const toggled = (list, id) => (list.includes(id) ? list.filter(x => x !== id) : [...list, id]);

export default function FitnessLeadsPage() {
	const locale = useLocale();
	const isAr = locale === 'ar';
	const t = COPY[isAr ? 'ar' : 'en'];

	const [options, setOptions] = useState(null);
	const [credentials, setCredentials] = useState(null);
	const [form, setForm] = useState({ countryKey: 'eg', cities: [], allCities: false, categories: [], maxPlaces: 30, enrichWebsites: true, useOsm: true });
	const [ai, setAi] = useState({ intent: '', loading: false, keywords: [], rationale: '' });

	const [history, setHistory] = useState([]);
	const [historyLoading, setHistoryLoading] = useState(true);
	const [historyBusy, setHistoryBusy] = useState(null); // { id, what }

	const [job, setJob] = useState(null);
	const [booting, setBooting] = useState(true);
	const [starting, setStarting] = useState(false);
	const [finalizing, setFinalizing] = useState(false);
	const [stopping, setStopping] = useState(false);
	const [resuming, setResuming] = useState(false);
	const [offline, setOffline] = useState(false);
	const [notice, setNotice] = useState(null); // { text, bad }

	const [side, setSide] = useState('search'); // search | saved
	const [sideOpen, setSideOpen] = useState(false); // phones: the side panel covers the list
	const [openId, setOpenId] = useState(null);
	const [filters, setFilters] = useState(EMPTY_FILTERS);
	const [checkedIds, setCheckedIds] = useState(() => new Set());
	const [sendCounts, setSendCounts] = useState({});
	const [menuOpen, setMenuOpen] = useState(false);
	const [keysOpen, setKeysOpen] = useState(false);
	const [compose, setCompose] = useState(null); // { channel, lead } — no lead means the ticked ones
	const [bulkScope, setBulkScope] = useState(null); // selected | sheet
	const closeBulk = useCallback(() => setBulkScope(null), []);
	const [metaOpening, setMetaOpening] = useState(false);

	const intentRef = useRef(null);
	const searchRef = useRef(null);
	const lastCheckedRef = useRef(null);
	const jobIdRef = useRef(null);
	jobIdRef.current = job?.jobId || null;
	const leadsRef = useRef(NO_LEADS);
	leadsRef.current = job?.leads || NO_LEADS;

	const patchForm = patch => setForm(prev => ({ ...prev, ...patch }));
	const fail = useCallback(err => setNotice({ text: apiMessage(err, t.error), bad: true }), [t.error]);

	const showJob = useCallback((next, { keepForm = false } = {}) => {
		setJob(next);
		setOpenId(null);
		setCheckedIds(new Set());
		setFilters(EMPTY_FILTERS);
		setSendCounts(loadWaSendCounts());
		if (keepForm) return;
		setForm(prev => ({
			...prev,
			countryKey: next.countryKey || prev.countryKey,
			allCities: Boolean(next.allCities),
			cities: next.allCities ? next.cities.slice(0, 2) : next.cities?.length ? next.cities : prev.cities,
			categories: next.categories?.length ? next.categories : prev.categories,
		}));
	}, []);

	const loadHistory = useCallback(async () => {
		setHistoryLoading(true);
		try {
			const items = (await fitnessLeadsApi.listJobs())?.items || [];
			setHistory(items);
			return items;
		} catch (err) {
			fail(err);
			return [];
		} finally {
			setHistoryLoading(false);
		}
	}, [fail]);

	// Opens on the latest results, with the search form ready for a new default search.
	useEffect(() => {
		let cancelled = false;
		(async () => {
			setSendCounts(loadWaSendCounts());
			const [opt, cred, items] = await Promise.all([
				fitnessLeadsApi.options().catch(() => null),
				fitnessLeadsApi.credentials().catch(() => null),
				loadHistory(),
			]);
			if (cancelled) return;
			setOptions(opt);
			setCredentials(cred);
			const country = opt?.countries?.find(c => c.key === 'eg') || opt?.countries?.[0];
			if (country) {
				patchForm({
					countryKey: country.key,
					cities: country.cities.slice(0, 2),
					categories: DEFAULT_KEYWORDS,
					maxPlaces: DEFAULT_MAX_PLACES,
				});
			}
			const latest = items.filter(i => isLiveJob(i) || i.leadsCount).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0];
			if (latest) {
				const full = await fitnessLeadsApi.getJob(latest.jobId).catch(() => null);
				if (!cancelled && full && !jobIdRef.current) showJob(full, { keepForm: !isLiveJob(full) });
			}
			if (!cancelled) setBooting(false);
		})();
		return () => {
			cancelled = true;
		};
	}, [loadHistory, showJob]);

	// Follows a running search, including one started before the page was reloaded.
	const liveId = isLiveJob(job) ? job.jobId : null;
	useEffect(() => {
		if (!liveId) return undefined;
		let stopped = false;
		let timer = 0;
		let misses = 0;
		const tick = async () => {
			try {
				let next = await fitnessLeadsApi.getJob(liveId, { since: leadsCursor(leadsRef.current) });
				// Once it ends, the whole list is read again: that is the one that stays on screen.
				next = isLiveJob(next) ? { ...next, leads: mergeLeads(leadsRef.current, next.leads) } : await fitnessLeadsApi.getJob(liveId);
				if (stopped) return;
				misses = 0;
				setOffline(false);
				setJob(next);
				if (!isLiveJob(next)) {
					void loadHistory();
					return;
				}
			} catch {
				if (stopped) return;
				misses += 1;
				if (misses > 2) setOffline(true);
			}
			timer = setTimeout(tick, misses > 2 ? POLL_MS * 4 : POLL_MS);
		};
		timer = setTimeout(tick, POLL_MS);
		return () => {
			stopped = true;
			clearTimeout(timer);
			setOffline(false);
		};
	}, [liveId, loadHistory]);

	useEffect(() => {
		if (!notice || notice.bad) return undefined;
		const timer = setTimeout(() => setNotice(null), 3500);
		return () => clearTimeout(timer);
	}, [notice]);

	const leads = job?.leads || NO_LEADS;
	const shown = useMemo(() => filterLeads(leads, filters, sendCounts, locale), [leads, filters, sendCounts, locale]);
	const checkedLeads = useMemo(() => leads.filter(lead => checkedIds.has(lead.id)), [leads, checkedIds]);
	const hiddenChecked = useMemo(() => {
		const visible = new Set(shown.map(lead => lead.id));
		return checkedLeads.filter(lead => !visible.has(lead.id)).length;
	}, [shown, checkedLeads]);
	const cities = useMemo(() => countBy(leads, 'city'), [leads]);
	const types = useMemo(() => countBy(leads, 'businessType'), [leads]);
	const levelCounts = useMemo(() => {
		const counts = [0, 0, 0, 0];
		for (const lead of leads) counts[sendLevel(getLeadSendCount(sendCounts, lead))] += 1;
		return counts;
	}, [leads, sendCounts]);
	const openLead = leads.find(lead => lead.id === openId) || null;
	const composeLeads = useMemo(() => (compose?.lead ? [compose.lead] : checkedLeads), [compose, checkedLeads]);

	const patchFilters = patch => setFilters(prev => ({ ...prev, ...patch }));
	const filtered = isFiltered(filters);
	const keyMissing = Boolean(credentials) && !credentials.providers?.find(p => p.provider === 'google_places')?.configured;

	function updateMarks(change) {
		setSendCounts(prev => {
			const next = change(prev);
			saveWaSendCounts(next);
			return next;
		});
	}

	const act = {
		open: id => setOpenId(id),
		step: by => {
			const at = shown.findIndex(lead => lead.id === openId);
			const next = at < 0 ? shown[0] : shown[at + by];
			if (next) setOpenId(next.id);
		},
		check: (id, range) => {
			const lead = leads.find(l => l.id === id);
			if (!lead || !canContact(lead)) return;
			const from = shown.findIndex(l => l.id === lastCheckedRef.current);
			const to = shown.findIndex(l => l.id === id);
			const on = !checkedIds.has(id);
			const ids = range && from >= 0 && to >= 0 ? shown.slice(Math.min(from, to), Math.max(from, to) + 1).filter(canContact).map(l => l.id) : [id];
			lastCheckedRef.current = id;
			act.checkMany(ids, on);
		},
		checkMany: (ids, on) =>
			setCheckedIds(prev => {
				const next = new Set(prev);
				for (const id of ids) next[on ? 'add' : 'delete'](id);
				return next;
			}),
		copyPhone: lead => copyText(lead.phone, t.phoneCopied),
		compose: (channel, lead) => setCompose({ channel, lead }),
	};
	// The rows are memoised, so they get one object that always calls the latest handlers.
	const actRef = useRef(act);
	actRef.current = act;
	const does = useMemo(() => Object.fromEntries(Object.keys(actRef.current).map(name => [name, (...args) => actRef.current[name](...args)])), []);

	async function copyText(text, done) {
		try {
			await navigator.clipboard.writeText(text);
			setNotice({ text: done });
		} catch {
			setNotice({ text: t.copyFailed, bad: true });
		}
	}

	async function suggestKeywords() {
		if (ai.intent.trim().length < 3 || ai.loading) return;
		setAi(prev => ({ ...prev, loading: true }));
		try {
			const res = await fitnessLeadsApi.suggestKeywords({ intent: ai.intent.trim(), locale, countryKey: form.countryKey });
			setAi(prev => ({ ...prev, loading: false, keywords: res.keywords || [], rationale: res.rationale || '' }));
		} catch (err) {
			setAi(prev => ({ ...prev, loading: false }));
			fail(err);
		}
	}

	async function startSearch() {
		if (keyMissing) {
			setKeysOpen(true);
			return;
		}
		setStarting(true);
		setNotice(null);
		try {
			// A server that has not been updated yet refuses fields it does not know.
			const { allCities, ...search } = form;
			const started = await fitnessLeadsApi.startJob(allCities ? form : search);
			showJob(started);
			setSideOpen(false);
			void loadHistory();
		} catch (err) {
			fail(err);
		} finally {
			setStarting(false);
		}
	}

	async function stopSearch() {
		setStopping(true);
		try {
			setJob(await fitnessLeadsApi.stopJob(liveId));
			setNotice({ text: t.stopped });
			void loadHistory();
		} catch (err) {
			fail(err);
		} finally {
			setStopping(false);
		}
	}

	async function resumeSearch() {
		if (keyMissing) {
			setKeysOpen(true);
			return;
		}
		const id = job.jobId;
		setResuming(true);
		try {
			const next = await fitnessLeadsApi.resumeJob(id);
			// Another search may have been opened meanwhile.
			if (jobIdRef.current === id) setJob(next);
			setNotice({ text: t.resumed });
			void loadHistory();
		} catch (err) {
			fail(err);
		} finally {
			setResuming(false);
		}
	}

	async function finalizePartial() {
		setFinalizing(true);
		try {
			setJob(await fitnessLeadsApi.finalizeJob(job.jobId));
			setNotice({ text: t.finalizePartialOk });
			void loadHistory();
		} catch (err) {
			fail(err);
		} finally {
			setFinalizing(false);
		}
	}

	async function onSaved(what, item, run) {
		setHistoryBusy({ id: item.jobId, what });
		try {
			await run();
		} catch (err) {
			fail(err);
		} finally {
			setHistoryBusy(null);
		}
	}

	const openSaved = jobId =>
		onSaved('open', { jobId }, async () => {
			showJob(await fitnessLeadsApi.getJob(jobId));
			setNotice(null);
			setSideOpen(false);
		});
	const downloadSaved = item =>
		onSaved('download', item, async () => {
			const full = item.jobId === job?.jobId ? job : await fitnessLeadsApi.getJob(item.jobId);
			downloadLeadsCsv(full.leads || [], `lead-scout-${item.countryKey || 'export'}-${item.jobId.slice(0, 8)}.csv`);
		});
	const favoriteSaved = item =>
		onSaved('favorite', item, async () => {
			const isFavorite = !item.isFavorite;
			await fitnessLeadsApi.setJobFavorite(item.jobId, isFavorite);
			setHistory(rows =>
				rows
					.map(row => (row.jobId === item.jobId ? { ...row, isFavorite } : row))
					.sort((a, b) => Number(Boolean(b.isFavorite)) - Number(Boolean(a.isFavorite)) || new Date(b.createdAt) - new Date(a.createdAt)),
			);
		});
	const deleteSaved = item => {
		if (!window.confirm(t.historyDeleteConfirm)) return;
		void onSaved('delete', item, async () => {
			await fitnessLeadsApi.deleteJob(item.jobId);
			setHistory(rows => rows.filter(row => row.jobId !== item.jobId));
			if (jobIdRef.current === item.jobId) {
				setJob(null);
				setOpenId(null);
				setCheckedIds(new Set());
			}
		});
	};

	async function openMetaChat(lead) {
		setMetaOpening(true);
		try {
			const conv = await metaWhatsAppApi.openLead(lead.id);
			window.location.href = `/${locale}/dashboard/meta-whatsapp?conversation=${conv.id}`;
		} catch (err) {
			fail(err);
			setMetaOpening(false);
		}
	}

	function showSide(tab) {
		setSide(tab);
		setOpenId(null);
		setSideOpen(true);
		if (tab === 'saved') void loadHistory();
	}

	function describe(example) {
		showSide('search');
		setAi(prev => ({ ...prev, intent: example }));
		requestAnimationFrame(() => intentRef.current?.focus());
	}

	const csvName = `lead-scout-${job?.countryKey || form.countryKey}.csv`;
	const jobTitle = (job?.categories || []).slice(0, 3).join(t.comma);
	const jobMore = (job?.categories?.length || 0) - 3;
	// The server writes this one itself, in English, when a search went silent.
	const why = /interrupt/i.test(job?.errorMessage || '') ? t.interrupted : job?.errorMessage;
	const problem = offline ? t.offline : job?.status === 'failed' ? why || t.error : '';
	const canResume = Boolean(job?.canResume) && !offline;
	const partial = job?.status === 'done' && (why || (canResume && t.pausedByUser));
	const failedWithLeads = job?.status === 'failed' && (leads.length || job.leadsCount) > 0;

	return (
		<div className={`ls ${sideOpen || openLead ? 'is-side' : ''}`} dir={isAr ? 'rtl' : 'ltr'}>
			{notice ? (
				<div className={`ls-toast ${notice.bad ? 'is-bad' : ''}`} role={notice.bad ? 'alert' : 'status'}>
					<span>{notice.text}</span>
					<button type="button" className="ls-icon" aria-label={t.close} title={t.close} onClick={() => setNotice(null)}><X /></button>
				</div>
			) : null}

			<aside className="ls-side">
				{openLead ? (
					<LeadDetails
						lead={openLead}
						sendCount={getLeadSendCount(sendCounts, openLead)}
						position={shown.includes(openLead) ? `${shown.indexOf(openLead) + 1} / ${shown.length}` : ''}
						onBack={() => setOpenId(null)}
						onStep={act.step}
						onCompose={act.compose}
						onMetaChat={openMetaChat}
						metaOpening={metaOpening}
						onMark={lead => updateMarks(prev => incrementWaSend(prev, lead))}
						onResetMarks={lead => updateMarks(prev => resetWaSend(prev, lead))}
						t={t}
					/>
				) : (
					<>
						<div className="ls-side__head">
							<h1><Radar />{t.brand}</h1>
							<Link className="ls-icon" href={`/${locale}/dashboard/meta-whatsapp`} title={t.metaWhatsApp} aria-label={t.metaWhatsApp}><MessageCircle /></Link>
							<button type="button" className="ls-icon" title={t.manageKeys} aria-label={t.manageKeys} onClick={() => setKeysOpen(true)}><KeyRound /></button>
							<button type="button" className="ls-icon ls-only-sm" title={t.close} aria-label={t.close} onClick={() => setSideOpen(false)}><X /></button>
						</div>
						<div className="ls-tabs" role="tablist">
							<button type="button" role="tab" aria-selected={side === 'search'} onClick={() => showSide('search')}><Search />{t.newSearch}</button>
							<button type="button" role="tab" aria-selected={side === 'saved'} onClick={() => showSide('saved')}>
								<History />
								{t.history}
								{history.length ? <b>{history.length}</b> : null}
							</button>
						</div>
						{side === 'search' ? (
							<SearchPanel
								form={form}
								onForm={patchForm}
								options={options}
								ai={{ ...ai, onIntent: intent => setAi(prev => ({ ...prev, intent })), onSuggest: () => void suggestKeywords() }}
								intentRef={intentRef}
								keyMissing={keyMissing}
								onKeys={() => setKeysOpen(true)}
								busy={starting}
								live={Boolean(liveId)}
								stopping={stopping}
								onStop={() => void stopSearch()}
								onStart={() => void startSearch()}
								isAr={isAr}
								t={t}
							/>
						) : (
							<LeadHistoryPanel
								history={history}
								loading={historyLoading}
								activeJobId={job?.jobId}
								busy={historyBusy}
								onOpen={id => void openSaved(id)}
								onDownload={item => void downloadSaved(item)}
								onToggleFavorite={item => void favoriteSaved(item)}
								onDelete={deleteSaved}
								options={options}
								locale={locale}
								t={t}
							/>
						)}
					</>
				)}
			</aside>

			<main
				className="ls-main"
				onKeyDown={e => {
					if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) {
						e.preventDefault();
						searchRef.current?.focus();
					}
				}}
			>
				<div className="ls-phonebar ls-only-sm">
					<button type="button" className="ls-btn is-primary" onClick={() => showSide('search')}><Search />{t.newSearch}</button>
					<button type="button" className="ls-btn" onClick={() => showSide('saved')}><History />{t.history}</button>
				</div>

				{!job ? (
					booting ? (
						<div className="ls-wait"><LoaderCircle className="animate-spin" /></div>
					) : (
						<div className="ls-start">
							<Radar />
							<h2>{t.startTitle}</h2>
							<p>{t.startHint}</p>
							<ul>
								{t.examples.map(example => (
									<li key={example}>
										<button type="button" onClick={() => describe(example)}>
											{example}
											{isAr ? <ArrowLeft /> : <ArrowRight />}
										</button>
									</li>
								))}
							</ul>
						</div>
					)
				) : (
					<>
						<header className="ls-head">
							<div className="ls-head__title">
								<h2 dir="auto">{jobTitle || t.results}{jobMore > 0 ? ` +${jobMore}` : ''}</h2>
								<p>{t.countAll.replace('{n}', leads.length)} <bdi>{placesText(job, options, isAr, t)}</bdi></p>
							</div>
							<label className="ls-search">
								<Search />
								<input ref={searchRef} className="ls-input" type="search" value={filters.query} onChange={e => patchFilters({ query: e.target.value })} placeholder={t.findInResults} aria-label={t.findInResults} />
							</label>
							<div
								className="ls-more"
								onBlur={e => {
									if (!e.currentTarget.contains(e.relatedTarget)) setMenuOpen(false);
								}}
								onKeyDown={e => {
									if (e.key === 'Escape') setMenuOpen(false);
								}}
							>
								<button type="button" className="ls-btn" aria-haspopup="menu" aria-expanded={menuOpen} disabled={!leads.length} onClick={() => setMenuOpen(open => !open)}><FileDown /><span>{t.export}</span></button>
								{menuOpen ? (
									<div className="ls-menu" role="menu" onClick={() => setMenuOpen(false)}>
										<button type="button" role="menuitem" disabled={!shown.length} onClick={() => downloadLeadsCsv(shown, csvName)}><Download />{t.downloadCsv}<b>{shown.length}</b></button>
										<button type="button" role="menuitem" disabled={!shown.length} onClick={() => void copyText(toCsv(shown), t.csvCopied)}><Copy />{t.copyCsv}<b>{shown.length}</b></button>
										<button type="button" role="menuitem" className="has-line" disabled={Boolean(liveId) || !leads.some(hasPhone)} onClick={() => setBulkScope('sheet')}><LayoutTemplate />{t.metaBulkSheet}<b>{leads.filter(hasPhone).length}</b></button>
									</div>
								) : null}
							</div>
						</header>

						{liveId ? <RunStatus job={job} isAr={isAr} t={t} onStop={() => void stopSearch()} stopping={stopping} /> : null}
						{problem || partial ? (
							<div className={`ls-alert ${problem ? 'is-bad' : ''}`} role={problem ? 'alert' : undefined}>
								<CircleAlert />
								<span dir="auto">{problem || partial}</span>
								{canResume ? <button type="button" className="ls-btn is-small is-primary" disabled={resuming} onClick={() => void resumeSearch()}>{resuming ? <LoaderCircle className="animate-spin" /> : <Play />}{t.resume}</button> : null}
								{failedWithLeads && !offline ? <button type="button" className="ls-btn is-small" disabled={finalizing} onClick={() => void finalizePartial()}>{t.finalizePartial}</button> : null}
							</div>
						) : null}

						{leads.length ? (
							<>
								<div className="ls-reach" role="group" aria-label={t.reachLabel}>
									{CHANNELS.map(({ id, icon: Icon, has }) => {
										const count = leads.filter(has).length;
										return (
											<button key={id} type="button" aria-pressed={filters.channels.includes(id)} disabled={!count} title={t.reachTip[id]} onClick={() => patchFilters({ channels: toggled(filters.channels, id) })}>
												<span><Icon />{t.reach[id]}</span>
												<strong>{count}</strong>
												<i style={{ '--fill': count / leads.length }} />
											</button>
										);
									})}
								</div>

								<div className="ls-filters">
									<div className="ls-levels" role="group" aria-label={t.colContacted}>
										{LEVELS.map(level => (
											<button key={level} type="button" aria-pressed={filters.levels.includes(level)} disabled={!levelCounts[level] && !filters.levels.includes(level)} onClick={() => patchFilters({ levels: toggled(filters.levels, level) })}>
												<i className={`is-${level}`} />
												{t.levels[level]}
												<b>{levelCounts[level]}</b>
											</button>
										))}
									</div>
									{cities.length > 1 ? (
										<select className="ls-input is-small" value={filters.city} aria-label={t.colCity} onChange={e => patchFilters({ city: e.target.value })}>
											<option value="">{t.allCities}</option>
											{cities.map(([city, n]) => <option key={city} value={city}>{`${city} (${n})`}</option>)}
										</select>
									) : null}
									{types.length > 1 ? (
										<select className="ls-input is-small" value={filters.type} aria-label={t.colType} onChange={e => patchFilters({ type: e.target.value })}>
											<option value="">{t.allTypes}</option>
											{types.map(([type, n]) => <option key={type} value={type}>{`${type} (${n})`}</option>)}
										</select>
									) : null}
									<select className="ls-input is-small" value={filters.sort} aria-label={t.sortBy} onChange={e => patchFilters({ sort: e.target.value })}>
										{Object.entries(t.sorts).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
									</select>
									{filtered ? (
										<span className="ls-shown">
											{t.shownOf.replace('{n}', shown.length).replace('{total}', leads.length)}
											<button type="button" onClick={() => setFilters(prev => ({ ...EMPTY_FILTERS, sort: prev.sort }))}>{t.clearFilters}</button>
										</span>
									) : null}
								</div>

								{shown.length ? (
									<LeadList leads={shown} openId={openId} checkedIds={checkedIds} sendCounts={sendCounts} does={does} t={t} />
								) : (
									<div className="ls-wait"><p>{t.noMatch}</p></div>
								)}
							</>
						) : (
							<div className="ls-wait"><p>{liveId ? t.runEmpty : t.noResults}</p></div>
						)}

						{checkedLeads.length ? (
							<div className="ls-picked" role="region" aria-label={t.selection}>
								<button type="button" className="ls-icon" title={t.waClear} aria-label={t.waClear} onClick={() => setCheckedIds(new Set())}><X /></button>
								<div className="ls-picked__n">
									<b>{t.waSelected.replace('{n}', checkedLeads.length)}</b>
									{hiddenChecked ? <small>{t.hiddenSelected.replace('{n}', hiddenChecked)}</small> : null}
								</div>
								<PickedBtn icon={FaWhatsapp} label={t.waCompose} n={checkedLeads.filter(hasPhone).length} primary onClick={() => setCompose({ channel: 'whatsapp' })} />
								<PickedBtn icon={LayoutTemplate} label={t.metaBulk} n={checkedLeads.filter(hasPhone).length} onClick={() => setBulkScope('selected')} />
								<PickedBtn icon={FaFacebookMessenger} label={t.msgCompose} n={checkedLeads.filter(buildMessengerUrl).length} onClick={() => setCompose({ channel: 'messenger' })} />
								<PickedBtn icon={FaInstagram} label={t.igCompose} n={checkedLeads.filter(buildInstagramUrl).length} onClick={() => setCompose({ channel: 'instagram' })} />
								<PickedBtn icon={Download} label="CSV" n={checkedLeads.length} onClick={() => downloadLeadsCsv(checkedLeads, csvName)} />
							</div>
						) : null}
					</>
				)}
			</main>

			<LeadWhatsAppCompose
				open={Boolean(compose)}
				onClose={() => setCompose(null)}
				leads={composeLeads}
				t={t}
				isAr={isAr}
				channel={compose?.channel || 'whatsapp'}
				onOpenedLead={lead => updateMarks(prev => incrementWaSend(prev, lead))}
			/>
			{bulkScope ? (
				<LeadMetaBulkModal
					onClose={closeBulk}
					leads={bulkScope === 'sheet' ? leads : checkedLeads}
					jobId={job?.jobId || null}
					scope={bulkScope}
					t={t}
					isAr={isAr}
				/>
			) : null}
			<FitnessKeysModal
				open={keysOpen}
				onClose={() => setKeysOpen(false)}
				isAr={isAr}
				copy={t.keys}
				onSaved={() => void fitnessLeadsApi.credentials().then(setCredentials).catch(() => null)}
			/>
		</div>
	);
}

function PickedBtn({ icon: Icon, label, n, primary, onClick }) {
	return (
		<button type="button" className={`ls-btn is-small ${primary ? 'is-primary' : ''}`} disabled={!n} title={label} onClick={onClick}>
			<Icon />
			<span>{label}</span>
			<b>{n}</b>
		</button>
	);
}

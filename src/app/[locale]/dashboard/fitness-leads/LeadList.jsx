import { memo, useEffect, useRef, useState } from 'react';
import { Check, CircleStop, Copy, LoaderCircle } from 'lucide-react';
import { FaWhatsapp } from 'react-icons/fa6';
import { canContact, hasPhone, leadLinks } from './lead-utils';
import { getLeadSendCount, sendLevel } from './wa-send-store';

/** Three marks that fill as a business is contacted again (shared by every search). */
export function ContactMarks({ count, t }) {
	const level = sendLevel(count);
	const label = [t.neverContacted, t.waStatus1, t.waStatus2, t.waStatus3][level];
	return (
		<span className={`ls-marks is-${level}`} role="img" aria-label={label} title={label}>
			<i /><i /><i />
			{count > 3 ? <small>{count}</small> : null}
		</span>
	);
}

const Row = memo(function Row({ lead, isOpen, isChecked, sendCount, does, t }) {
	const phoneOk = hasPhone(lead);
	const links = leadLinks(lead);
	return (
		<div role="row" data-lead={lead.id} aria-selected={isOpen} className={`ls-row ${isOpen ? 'is-open' : ''} ${isChecked ? 'is-checked' : ''}`} onClick={() => does.open(lead.id)}>
			<label role="cell" className="ls-check" onClick={e => e.stopPropagation()}>
				<input type="checkbox" checked={isChecked} disabled={!canContact(lead)} title={canContact(lead) ? undefined : t.cannotContact} aria-label={`${t.select} ${lead.businessName || ''}`} onChange={e => does.check(lead.id, e.nativeEvent.shiftKey)} />
			</label>
			<div role="cell" className="ls-row__name">
				<button type="button" tabIndex={-1} dir="auto" title={lead.businessName}>{lead.businessName || '—'}</button>
				<span dir="auto">{[lead.businessType, lead.neighborhood].filter(Boolean).join(t.comma)}</span>
			</div>
			<div role="cell" className="ls-row__phone">
				{lead.phone ? <bdi dir="ltr">{lead.phone}</bdi> : <span className="is-none">{t.noPhone}</span>}
			</div>
			<div role="cell" className="ls-row__city" dir="auto">{lead.city}</div>
			<div role="cell" className="ls-row__links">
				{links.map(({ id, href, value, icon: Icon }) => (
					<a key={id} href={href} target={id === 'email' ? undefined : '_blank'} rel="noreferrer" title={value} aria-label={t.links[id]} onClick={e => e.stopPropagation()}><Icon /></a>
				))}
			</div>
			<div role="cell" className="ls-row__marks"><ContactMarks count={sendCount} t={t} /></div>
			<div role="cell" className="ls-row__acts" onClick={e => e.stopPropagation()}>
				<button type="button" className="ls-icon" disabled={!phoneOk} title={t.copyPhone} aria-label={t.copyPhone} onClick={() => does.copyPhone(lead)}><Copy /></button>
				<button type="button" className="ls-icon is-wa" disabled={!phoneOk} title={t.waCompose} aria-label={t.waCompose} onClick={() => does.compose('whatsapp', lead)}><FaWhatsapp /></button>
			</div>
		</div>
	);
});

/** Rows drawn at a time; the next ones come as the list is scrolled. */
const CHUNK = 300;

export default function LeadList({ leads, openId, checkedIds, sendCounts, does, t }) {
	const listRef = useRef(null);
	const endRef = useRef(null);
	const [limit, setLimit] = useState(CHUNK);
	const openAt = openId ? leads.findIndex(lead => lead.id === openId) : -1;
	const drawn = leads.slice(0, Math.max(limit, openAt + 20));
	const more = drawn.length < leads.length;
	const selectable = leads.filter(canContact);
	const checkedHere = selectable.filter(lead => checkedIds.has(lead.id)).length;
	const all = selectable.length > 0 && checkedHere === selectable.length;

	useEffect(() => {
		if (openId) listRef.current?.querySelector(`[data-lead="${CSS.escape(String(openId))}"]`)?.scrollIntoView({ block: 'nearest' });
	}, [openId]);

	useEffect(() => {
		if (!more || !endRef.current) return undefined;
		const seen = new IntersectionObserver(([entry]) => entry.isIntersecting && setLimit(drawn.length + CHUNK), { root: listRef.current, rootMargin: '600px' });
		seen.observe(endRef.current);
		return () => seen.disconnect();
	}, [more, drawn.length]);

	function onKeyDown(e) {
		if (e.target.closest('a, input') || e.ctrlKey || e.metaKey || e.altKey) return;
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			e.preventDefault();
			does.step(e.key === 'ArrowDown' ? 1 : -1);
		} else if (e.key === ' ' && openId && !e.target.closest('button')) {
			e.preventDefault();
			does.check(openId);
		} else if (e.key === 'Escape') {
			does.open(null);
		}
	}

	return (
		<div className="ls-list ls-scroll" role="table" aria-label={t.results} tabIndex={0} ref={listRef} onKeyDown={onKeyDown}>
			<div role="row" className="ls-row is-head">
				<label role="columnheader" className="ls-check">
					<input
						type="checkbox"
						checked={all}
						disabled={!selectable.length}
						ref={el => {
							if (el) el.indeterminate = checkedHere > 0 && !all;
						}}
						title={t.selectShown}
						aria-label={t.selectShown}
						onChange={() => does.checkMany(selectable.map(lead => lead.id), !all)}
					/>
				</label>
				<span role="columnheader">{t.colBusiness}</span>
				<span role="columnheader">{t.docPhone}</span>
				<span role="columnheader">{t.colCity}</span>
				<span role="columnheader">{t.colLinks}</span>
				<span role="columnheader">{t.colContacted}</span>
				<span role="columnheader" />
			</div>
			{drawn.map(lead => (
				<Row key={lead.id} lead={lead} isOpen={lead.id === openId} isChecked={checkedIds.has(lead.id)} sendCount={getLeadSendCount(sendCounts, lead)} does={does} t={t} />
			))}
			{more ? <div ref={endRef} className="ls-list__more"><LoaderCircle className="animate-spin" /></div> : null}
		</div>
	);
}

export function RunStatus({ job, isAr, t, onStop, stopping }) {
	const steps = job.steps || [];
	const now = steps.find(step => step.status === 'running');
	return (
		<div className="ls-run" role="status">
			<div className="ls-run__top">
				<strong>{job.progressPercent || 0}%</strong>
				<div>
					<b>{now ? (isAr ? now.labelAr : now.labelEn) : t.running}</b>
					<span>
						{t.runFound.replace('{n}', job.leadsCount || 0)}
						{job.googleRequests ? `${t.comma}${t.runRequests.replace('{n}', job.googleRequests)}` : ''}
					</span>
					{now?.message ? <span dir="auto">{now.message}</span> : null}
				</div>
				<button type="button" className="ls-btn is-small is-stop" disabled={stopping} title={t.stopHint} onClick={onStop}>
					{stopping ? <LoaderCircle className="animate-spin" /> : <CircleStop />}
					{t.stop}
				</button>
			</div>
			<ol className="ls-steps">
				{steps.map(step => (
					<li key={step.id} className={`is-${step.status}`} title={step.message || undefined}>
						{step.status === 'done' ? <Check /> : null}
						{isAr ? step.labelAr : step.labelEn}
					</li>
				))}
			</ol>
		</div>
	);
}

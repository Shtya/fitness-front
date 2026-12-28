import { useEffect, useMemo, useState } from 'react';
import { CircleCheck, CircleX, LoaderCircle } from 'lucide-react';
import BulkList from './BulkList';
import { durationText } from './bulk-utils';

const BAR = ['sent', 'failed', 'before', 'cancelled'];
const STATES = ['sending', 'sent', 'failed', 'queued', 'before', 'cancelled'];
const RANK = Object.fromEntries(STATES.map((id, i) => [id, i]));

/** The server marks both as skipped; only the reason tells them apart. */
const itemState = item => (item.status !== 'skipped' ? item.status : /already sent/i.test(item.errorMessage || '') ? 'before' : 'cancelled');

/** A running or finished bulk send. */
export default function BulkProgress({ job, live, activeKey, onPick, leads, isAr, t }) {
	const rows = useMemo(() => {
		const byId = new Map(leads.map(lead => [lead.id, lead]));
		return (job.items || [])
			.map(item => {
				const lead = byId.get(item.leadId) || { businessName: item.displayName, phone: `+${item.waId}` };
				const state = itemState(item);
				return { key: item.waId, name: item.displayName || item.waId, phone: `+${item.waId}`, city: lead.city, state, note: state === 'failed' ? item.errorMessage : '', lead };
			})
			.sort((a, b) => RANK[a.state] - RANK[b.state]);
	}, [job.items, leads]);

	const counts = job.itemCounts || {};
	// Only a stopped send leaves people out for another reason.
	const before = job.status === 'cancelled' ? rows.filter(row => row.state === 'before').length : counts.skipped || 0;
	const numbers = { sent: counts.sent || 0, failed: counts.failed || 0, before, cancelled: Math.max(0, (counts.skipped || 0) - before) };
	const left = (counts.queued || 0) + (counts.sending || 0);
	const title = live ? t.sending : t.ended[job.status] || t.ended.done;

	return (
		<>
			<section className="ls-send" aria-live="polite">
				<h3>
					{live ? <LoaderCircle className="animate-spin" /> : job.status === 'done' ? <CircleCheck className="is-ok" /> : <CircleX className="is-bad" />}
					{title}
				</h3>
				<p className="ls-send__n"><b>{numbers.sent}</b>{t.sentOf.replace('{n}', job.totalCount)}</p>
				<div className="ls-send__bar" aria-hidden>
					{BAR.map(id => (numbers[id] ? <i key={id} className={`is-${id}`} style={{ width: `${(numbers[id] / job.totalCount) * 100}%` }} /> : null))}
				</div>
				{live ? (
					<p className="ls-send__next">
						<NextIn job={job} t={t} />
						{left > 1 ? <span>{t.leftTime.replace('{time}', durationText((left * job.delayMs) / 1000, isAr))}</span> : null}
					</p>
				) : null}
				{job.errorMessage ? <p className="ls-alert" role="alert" dir="auto">{job.errorMessage}</p> : null}
				{live ? <p className="ls-hint">{t.canClose}</p> : numbers.sent ? <p className="ls-hint">{t.repliesHint}</p> : null}
			</section>
			<BulkList rows={rows} states={STATES} activeKey={activeKey} onPick={onPick} t={t} />
		</>
	);
}

/** Its own component, so the clock does not draw the list again every half second. */
function NextIn({ job, t }) {
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		const timer = setInterval(() => setNow(Date.now()), 500);
		return () => clearInterval(timer);
	}, []);
	const skew = Number(job.serverNow || 0) - job.fetchedAt;
	const seconds = job.nextSendAt ? Math.ceil((Number(job.nextSendAt) - now - skew) / 1000) : 0;
	if (job.pacePhase === 'waiting' && seconds > 0) return <span>{t.nextIn} <bdi dir="ltr">{`${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`}</bdi></span>;
	return <span>{t.sendingTo} <bdi>{job.currentDisplayName || '…'}</bdi></span>;
}

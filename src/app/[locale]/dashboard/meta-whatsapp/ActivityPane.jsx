import { useCallback, useEffect, useState } from 'react';
import { CircleAlert, History, LayoutTemplate, Megaphone, MessageSquareText, PlugZap, RefreshCw, SlidersHorizontal } from 'lucide-react';
import { metaWhatsAppApi } from './meta-whatsapp-api';
import { formatDay, formatTime } from './mw-helpers';
import { Btn, Empty, Spinner } from './mw-ui';

function look(row) {
	const action = String(row.action || '');
	const bad = /failed/.test(action) || Boolean(row.details?.error) || Number(row.details?.failed) > 0;
	const icon = bad
		? CircleAlert
		: action.startsWith('message.')
			? MessageSquareText
			: action.startsWith('bulk.')
				? Megaphone
				: action.startsWith('template.')
					? LayoutTemplate
					: action.startsWith('config.')
						? SlidersHorizontal
						: PlugZap;
	const ok = /^(message\.sent|bulk\.completed|integration\.enabled|credentials\.validated)/.test(action);
	return { icon, tone: bad ? 'is-bad' : ok ? 'is-ok' : '' };
}

/** Only the details a person can read; ids and flags stay out. */
function facts(details, t) {
	return Object.keys(t.detailLabels)
		.filter(key => details?.[key] !== undefined && details[key] !== null && details[key] !== '')
		.map(key => {
			const value = String(details[key]);
			const nice = key === 'status' ? t.statusLabels[value] : key === 'category' ? t.categoryLabels[value] : null;
			return [t.detailLabels[key], nice || value];
		});
}

export default function ActivityPane({ t, locale }) {
	const [rows, setRows] = useState(null);
	const [failed, setFailed] = useState(false);
	const [busy, setBusy] = useState(false);

	const load = useCallback(async () => {
		setBusy(true);
		try {
			const data = await metaWhatsAppApi.activity(100);
			setRows(Array.isArray(data) ? data : []);
			setFailed(false);
		} catch {
			setFailed(true);
			setRows(prev => prev || []);
		} finally {
			setBusy(false);
		}
	}, []);

	useEffect(() => {
		void load();
	}, [load]);

	const days = [];
	for (const row of rows || []) {
		const label = formatDay(row.createdAt, locale, t);
		if (days.at(-1)?.label !== label) days.push({ label, rows: [] });
		days.at(-1).rows.push(row);
	}

	return (
		<div className="mw-page mw-scroll">
			<div className="mw-page__in">
				<header className="mw-page__top">
					<div>
						<h2>{t.activity}</h2>
						<p>{t.activityHint}</p>
					</div>
					<Btn icon={RefreshCw} busy={busy} onClick={() => void load()}>{t.refreshLog}</Btn>
				</header>
				{rows === null ? (
					<div className="mw-empty"><Spinner /></div>
				) : failed && !rows.length ? (
					<Empty icon={CircleAlert} title={t.activityLoadError} />
				) : !rows.length ? (
					<Empty icon={History}>{t.activityEmpty}</Empty>
				) : (
					<div className="mw-log">
						{days.map(day => (
							<section key={day.label}>
								<h3>{day.label}</h3>
								<ul>
									{day.rows.map(row => {
										const { icon: Icon, tone } = look(row);
										const list = facts(row.details, t);
										return (
											<li key={row.id}>
												<span className={`mw-log__icon ${tone}`}><Icon /></span>
												<div className="min-w-0 self-center">
													<div className="mw-log__title">{t.actions[row.action] || row.action}</div>
													{list.length ? (
														<div className="mw-log__facts">
															{list.map(([label, value]) => (
																<span key={label}>{label}: <b><bdi>{value}</bdi></b></span>
															))}
														</div>
													) : null}
												</div>
												<time className="self-center" dateTime={row.createdAt}>{formatTime(row.createdAt, locale)}</time>
											</li>
										);
									})}
								</ul>
							</section>
						))}
					</div>
				)}
			</div>
		</div>
	);
}

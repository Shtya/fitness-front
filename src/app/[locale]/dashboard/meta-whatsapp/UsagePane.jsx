import { useState } from 'react';
import { ReceiptText, RefreshCw } from 'lucide-react';
import { formatDay, formatMoneyEgp, formatMoneyUsd, formatRateUsd } from './mw-helpers';
import { Btn, Empty, Spinner } from './mw-ui';

const PREFERRED_MARKETS = ['EGYPT', 'SAUDI', 'UAE', 'QATAR', 'KUWAIT', 'BAHRAIN', 'OMAN'];

function marketOrder(a, b) {
	const rank = r => {
		const i = PREFERRED_MARKETS.indexOf(r.market);
		return i === -1 ? PREFERRED_MARKETS.length : i;
	};
	return rank(a) - rank(b) || String(a.label || '').localeCompare(String(b.label || ''));
}

function Money({ usd, egp }) {
	return (
		<>
			<bdi>{formatMoneyUsd(usd)}</bdi>
			<small><bdi>{formatMoneyEgp(egp)}</bdi></small>
		</>
	);
}

export default function UsagePane({ t, locale, data, loading, onRefresh }) {
	const [market, setMarket] = useState('EGYPT');
	const s = data?.summary || {};
	const fx = Number(data?.fx?.usdToEgp || 50.7);
	const toEgp = (usd, egp) => egp ?? Number(usd || 0) * fx;
	const categories = Object.entries(s.byCategory || {});
	const maxCategory = Math.max(1, ...categories.map(([, n]) => Number(n) || 0));
	const daily = data?.daily || [];
	const maxSent = Math.max(1, ...daily.map(d => Number(d.sent) || 0));
	const vsPrev = Number(s.vsPreviousMonthPct || 0);
	const countries = data?.byCountry || [];
	const templates = data?.templates || [];
	const rateCard = [...(data?.rateCardSample || [])].sort(marketOrder);
	const rate = rateCard.find(r => r.market === market) || rateCard[0];
	const label = cat => t.categoryLabels[String(cat || '').toUpperCase()] || cat;

	return (
		<div className="mw-page mw-scroll">
			<div className="mw-page__in">
				<header className="mw-page__top">
					<div>
						<h2>{t.usageBillingTitle}</h2>
						<p>{t.usageThisMonth} (<bdi>1 USD ≈ {fx.toFixed(1)} EGP</bdi>)</p>
					</div>
					<Btn icon={RefreshCw} busy={loading} onClick={onRefresh}>{t.usageRefresh}</Btn>
				</header>
				{!data ? (
					loading ? <div className="mw-empty"><Spinner /></div> : <Empty icon={ReceiptText}>{t.usageEmpty}</Empty>
				) : (
					<div className="mw-bill">
						<section className="is-wide mw-bill__sum">
							<div>
								<div className="text-[14px]" style={{ color: 'var(--mw-ink-2)' }}>{t.usageEstimated}</div>
								<div className="mw-bill__cost"><bdi>{formatMoneyEgp(toEgp(s.estimatedCostUsd, s.estimatedCostEgp))}</bdi></div>
								<div className="mt-1 text-[14px]" style={{ color: 'var(--mw-ink-2)' }}>
									<bdi>{formatMoneyUsd(s.estimatedCostUsd)}</bdi>
									<span className="ms-3"><bdi>{vsPrev > 0 ? '+' : ''}{vsPrev.toFixed(0)}%</bdi> {t.usageVsPrev}</span>
								</div>
							</div>
							<dl className="mw-bill__stats">
								{[
									[t.usageSent, s.sent],
									[t.usageDelivered, s.delivered],
									[t.usageRead, s.read],
									[t.usageFailed, s.failed],
									[t.usageBillable, s.billableDelivered],
								].map(([name, value]) => (
									<div key={name}><dt>{name}</dt><dd>{value ?? 0}</dd></div>
								))}
							</dl>
						</section>

						<section className="is-wide">
							<h3>{t.usageDaily}</h3>
							{daily.length ? (
								<div className="mw-bill__days mw-scroll" dir="ltr">
									{daily.map(day => (
										<div key={day.date} title={`${formatDay(day.date, locale, t)}: ${day.sent} (${formatMoneyUsd(day.estimatedCostUsd)})`}>
											{day.sent}
											<i style={{ height: `${Math.round((Number(day.sent) / maxSent) * 112)}px` }} />
											{Number(String(day.date).slice(8, 10))}
										</div>
									))}
								</div>
							) : <p className="mw-hint">{t.usageEmpty}</p>}
						</section>

						<section>
							<h3>{t.usageByCategory}</h3>
							<table className="mw-table">
								<thead><tr><th>{t.usageTplType}</th><th className="is-num">{t.usageCatMsgs}</th><th className="is-num">{t.usageCatCost}</th></tr></thead>
								<tbody>
									{categories.map(([cat, count]) => (
										<tr key={cat}>
											<td>{label(cat)}<span className="mw-table__bar" style={{ width: `${(Number(count) / maxCategory) * 100}%` }} /></td>
											<td className="is-num">{count}</td>
											<td className="is-num"><Money usd={data.byCategoryCost?.[cat]} egp={toEgp(data.byCategoryCost?.[cat], data.byCategoryCostEgp?.[cat])} /></td>
										</tr>
									))}
								</tbody>
							</table>
						</section>

						<section>
							<h3>{t.usageByCountry}</h3>
							<table className="mw-table">
								<thead><tr><th>{t.usageSelectCountry}</th><th className="is-num">{t.usageCatMsgs}</th><th className="is-num">{t.usageCatCost}</th></tr></thead>
								<tbody>
									{countries.map(row => (
										<tr key={row.country}>
											<td>{row.label || row.country}</td>
											<td className="is-num">{row.count}</td>
											<td className="is-num"><Money usd={row.estimatedCostUsd} egp={toEgp(row.estimatedCostUsd, row.estimatedCostEgp)} /></td>
										</tr>
									))}
								</tbody>
							</table>
						</section>

						<section className="is-wide">
							<h3>{t.usageTemplates}</h3>
							<div className="overflow-x-auto">
								<table className="mw-table">
									<thead>
										<tr><th>{t.templateColName}</th><th>{t.usageTplType}</th><th className="is-num">{t.usageSent}</th><th className="is-num">{t.usageDelivered}</th><th className="is-num">{t.usageTplCost}</th></tr>
									</thead>
									<tbody>
										{templates.map(tpl => (
											<tr key={tpl.name}>
												<td className="font-semibold"><bdi>{tpl.name}</bdi></td>
												<td>{label(tpl.category)}</td>
												<td className="is-num">{tpl.sent}</td>
												<td className="is-num">{tpl.delivered}</td>
												<td className="is-num"><Money usd={tpl.estimatedCostUsd} egp={toEgp(tpl.estimatedCostUsd, tpl.estimatedCostEgp)} /></td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
						</section>

						{rate ? (
							<section className="is-wide">
								<div className="flex flex-wrap items-center justify-between gap-3">
									<div>
										<h3>{t.usageCountryRates}</h3>
										<p className="text-[13px]" style={{ color: 'var(--mw-ink-3)' }}>{t.usagePerMessage}</p>
									</div>
									<select className="mw-input" style={{ width: 200 }} value={rate.market} onChange={e => setMarket(e.target.value)} aria-label={t.usageSelectCountry}>
										{rateCard.map(r => <option key={r.market} value={r.market}>{r.label}</option>)}
									</select>
								</div>
								<table className="mw-table">
									<thead><tr><th>{t.usageTplType}</th><th className="is-num">{t.usageRatePerMsg}</th><th className="is-num">{t.usageRatePer100}</th></tr></thead>
									<tbody>
										{[
											[t.usageRateMarketing, rate.marketing],
											[t.usageRateUtility, rate.utility],
											[t.usageRateAuth, rate.authentication],
											[t.usageRateService, rate.service],
										].map(([name, usd]) => (
											<tr key={name}>
												<td>{name}</td>
												<td className="is-num"><bdi>{formatRateUsd(usd)}</bdi></td>
												<td className="is-num"><bdi>{formatMoneyEgp(Number(usd || 0) * fx * 100)}</bdi></td>
											</tr>
										))}
									</tbody>
								</table>
							</section>
						) : null}

						<p className="is-wide mw-hint" style={{ gridColumn: '1 / -1' }}>{data.disclaimer || t.usageDisclaimer} {data.invoiceNote || ''}</p>
					</div>
				)}
			</div>
		</div>
	);
}

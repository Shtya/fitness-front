import { useState } from 'react';
import { Download, LoaderCircle, Search, Star, Trash2 } from 'lucide-react';
import { formatWhen, isLiveJob, placesText } from './lead-utils';

/** `busy` is { id, what } for the search an action is running on. */
export default function LeadHistoryPanel({ history, loading, activeJobId, busy, onOpen, onDownload, onToggleFavorite, onDelete, options, locale, t }) {
	const [query, setQuery] = useState('');
	const q = query.trim().toLowerCase();
	const items = q ? history.filter(item => [...(item.categories || []), ...(item.cities || []), placesText(item, options, locale === 'ar', t)].join(' ').toLowerCase().includes(q)) : history;
	const comma = locale === 'ar' ? '، ' : ', ';

	return (
		<div className="ls-side__body ls-scroll">
			{history.length > 6 ? (
				<label className="ls-search">
					<Search />
					<input className="ls-input" value={query} onChange={e => setQuery(e.target.value)} placeholder={t.historySearch} aria-label={t.historySearch} />
				</label>
			) : null}
			{loading && !history.length ? <div className="ls-wait"><LoaderCircle className="animate-spin" /></div> : null}
			{!loading && !items.length ? <p className="ls-none">{q ? t.historyNoMatch : t.historyEmpty}</p> : null}
			<ul className="ls-saved">
				{items.map(item => {
					const mine = busy?.id === item.jobId ? busy.what : '';
					const words = item.categories?.length ? item.categories : [item.jobId.slice(0, 8)];
					const icon = (what, Icon) => (mine === what ? <LoaderCircle className="animate-spin" /> : <Icon />);
					return (
						<li key={item.jobId} className={activeJobId === item.jobId ? 'is-active' : ''}>
							<button type="button" className="ls-saved__open" disabled={Boolean(mine)} onClick={() => onOpen(item.jobId)}>
								<b dir="auto">
									{words.slice(0, 3).join(comma)}
									{words.length > 3 ? ` +${words.length - 3}` : ''}
								</b>
								<span dir="auto">{placesText(item, options, locale === 'ar', t)}</span>
								<small>
									<span>{formatWhen(item.createdAt, locale)}</span>
									{isLiveJob(item) ? <em className="is-live">{t.running}</em> : null}
									{item.status === 'failed' ? <em className="is-bad">{t.statusFailed}</em> : null}
								</small>
							</button>
							<div className="ls-saved__side">
								<strong>{mine === 'open' ? <LoaderCircle className="animate-spin" /> : item.leadsCount || 0}</strong>
								<div>
									<button type="button" className="ls-icon" disabled={Boolean(mine) || !item.leadsCount} title={t.downloadCsv} aria-label={t.downloadCsv} onClick={() => onDownload(item)}>{icon('download', Download)}</button>
									<button type="button" className="ls-icon is-danger" disabled={Boolean(mine)} title={t.historyDelete} aria-label={t.historyDelete} onClick={() => onDelete(item)}>{icon('delete', Trash2)}</button>
									<button
										type="button"
										className={`ls-icon ${item.isFavorite ? 'is-star' : ''}`}
										aria-pressed={Boolean(item.isFavorite)}
										disabled={Boolean(mine)}
										title={item.isFavorite ? t.historyUnfavorite : t.historyFavorite}
										aria-label={item.isFavorite ? t.historyUnfavorite : t.historyFavorite}
										onClick={() => onToggleFavorite(item)}
									>
										{icon('favorite', Star)}
									</button>
								</div>
							</div>
						</li>
					);
				})}
			</ul>
		</div>
	);
}

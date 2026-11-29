'use client';

/*
 * The Stories tab grid (filters + My status / Recent / Viewed). Its own memoised component:
 * opening a story, typing in the composer or any other workspace update no longer rebuilds
 * every card (with 150 people that re-render took most of a second). Cards with a video
 * mount the <video> preview only near the screen, instead of 150 videos loading at once.
 */

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { FileText, Image as ImageIcon, Play, Search, Sparkles, Video } from 'lucide-react';
import { foldWhatsAppSearchText, formatWhatsAppPhone, relativeTime } from '../whatsapp-utils';
import { Avatar } from './WaAvatar';

const FIRST_CARDS = 24;
const NEXT_CARDS = 24;

function storyName(story, ownLabel) {
	const rawName = story.latest.contactName || (story.latest.isOwn ? ownLabel : '');
	const digits = String(rawName || story.senderWaId || '')
		.replace(/@.*$/, '')
		.replace(/\D/g, '');
	return rawName || formatWhatsAppPhone(digits) || String(story.senderWaId || '').replace(/@.*$/, '');
}

function kindOf(story) {
	const type = String(story.latest.type || '').toLowerCase();
	if (type === 'video') return 'video';
	if (type === 'text' || type === 'chat') return 'text';
	return 'photo';
}

// Deep, per-person gradient behind text stories and cards still loading media.
function storyTone(seed) {
	let hash = 0;
	for (const ch of String(seed || '')) hash = (hash * 31 + ch.codePointAt(0)) % 360;
	return { background: `linear-gradient(160deg, hsl(${hash} 52% 38%), hsl(${(hash + 48) % 360} 58% 20%))` };
}

/** True once the element has come within a screen of the viewport (then stays true). */
function useNearViewport(ref) {
	const [near, setNear] = useState(false);
	useEffect(() => {
		const node = ref.current;
		if (!node || near) return undefined;
		if (typeof IntersectionObserver === 'undefined') {
			setNear(true);
			return undefined;
		}
		const observer = new IntersectionObserver(
			entries => {
				if (entries.some(entry => entry.isIntersecting)) setNear(true);
			},
			{ rootMargin: '600px 0px' },
		);
		observer.observe(node);
		return () => observer.disconnect();
	}, [ref, near]);
	return near;
}

const StoryCard = memo(function StoryCard({ story, name, kind, thumb, featured, index, seenIds, now, locale, onOpen }) {
	const ar = locale === 'ar';
	const viewed = story.isViewed;
	const caption = String(story.latest.caption || '').trim();
	const avatarUrl = story.latest.contactAvatarUrl || '';
	const total = story.items.length;
	const ref = useRef(null);
	const near = useNearViewport(ref);
	const when = relativeTime(story.latest.publishedAt, now, locale);
	return (
		<button
			ref={ref}
			type="button"
			onClick={() => onOpen(story)}
			className={`wa-st-card ${viewed ? 'is-viewed' : 'is-unseen'}${featured ? ' is-featured' : ''}`}
			aria-label={`${name}, ${when}`}
		>
			<span className="wa-st-card__media" style={storyTone(name)}>
				{thumb?.url ? (
					thumb.type === 'video' ? (
						near ? <video src={`${thumb.url}#t=0.1`} muted playsInline preload="metadata" /> : null
					) : (
						<img src={thumb.url} alt="" loading={index < 12 ? 'eager' : 'lazy'} decoding="async" />
					)
				) : kind === 'text' ? (
					<span className="wa-st-card__text" dir="auto">
						{caption || name}
					</span>
				) : avatarUrl ? (
					<img src={avatarUrl} alt="" className="is-blurred" loading="lazy" referrerPolicy="no-referrer" />
				) : (
					<span className="wa-st-card__initials" aria-hidden="true">
						{String(name || '?').trim().charAt(0).toUpperCase()}
					</span>
				)}
			</span>
			<span className="wa-st-card__shade" aria-hidden="true" />
			<span className="wa-st-card__bars" aria-hidden="true">
				{story.items.slice(0, 12).map(item => (
					<i key={item.id} className={seenIds.has(item.id) ? 'is-seen' : ''} />
				))}
			</span>
			<span className="wa-st-card__top">
				<span className="wa-st-card__avatar">
					<Avatar label={name} size={featured ? 11 : 9} src={avatarUrl} />
				</span>
				{featured ? (
					<span className="wa-st-card__flag">
						<Sparkles size={12} strokeWidth={2.4} />
						{ar ? 'الأحدث' : 'Latest'}
					</span>
				) : null}
				{kind === 'video' ? (
					<span className="wa-st-card__kind" aria-hidden="true">
						<Play size={12} strokeWidth={2.6} fill="currentColor" />
					</span>
				) : null}
			</span>
			<span className="wa-st-card__foot">
				<b className="wa-privacy-identity" dir="auto">
					{name}
				</b>
				<small>
					{when}
					{total > 1 ? ` · ${total} ${ar ? 'ستوري' : 'stories'}` : ''}
				</small>
				{featured && caption && kind !== 'text' ? (
					<span className="wa-st-card__caption" dir="auto">
						{caption}
					</span>
				) : null}
			</span>
			{!viewed && story.unviewedCount ? <span className="wa-st-card__new">{story.unviewedCount}</span> : null}
		</button>
	);
});

export const WaStoryGrid = memo(function WaStoryGrid({
	groupedStatuses,
	storySearch,
	storyFilter,
	onFilterChange,
	storyThumbs,
	viewedStatusIds,
	now,
	locale,
	ownLabel,
	onOpen,
}) {
	const ar = locale === 'ar';
	const term = foldWhatsAppSearchText(storySearch);

	const { filtered, counts, sections } = useMemo(() => {
		const named = groupedStatuses.map(story => ({ story, name: storyName(story, ownLabel), kind: kindOf(story) }));
		const searched = term ? named.filter(entry => foldWhatsAppSearchText(entry.name).includes(term)) : named;
		const passes = entry => {
			if (storyFilter === 'all') return true;
			if (storyFilter === 'new') return !entry.story.isViewed;
			return entry.kind === storyFilter;
		};
		const list = searched.filter(passes);
		return {
			filtered: list,
			counts: {
				all: searched.length,
				new: searched.filter(entry => !entry.story.isViewed).length,
				photo: searched.filter(entry => entry.kind === 'photo').length,
				video: searched.filter(entry => entry.kind === 'video').length,
				text: searched.filter(entry => entry.kind === 'text').length,
			},
			sections: [
				{ id: 'own', title: ar ? 'حالتي' : 'My status', items: list.filter(entry => entry.story.isOwn) },
				{ id: 'recent', title: ar ? 'تحديثات جديدة' : 'Recent updates', items: list.filter(entry => !entry.story.isOwn && !entry.story.isViewed) },
				{ id: 'seen', title: ar ? 'تمت مشاهدتها' : 'Viewed', items: list.filter(entry => !entry.story.isOwn && entry.story.isViewed) },
			],
		};
	}, [groupedStatuses, term, storyFilter, ownLabel, ar]);

	const filters = [
		{ id: 'all', label: ar ? 'الكل' : 'All' },
		{ id: 'new', label: ar ? 'جديد' : 'New' },
		{ id: 'photo', label: ar ? 'صور' : 'Photos', icon: <ImageIcon size={14} strokeWidth={2.2} /> },
		{ id: 'video', label: ar ? 'فيديو' : 'Videos', icon: <Video size={14} strokeWidth={2.2} /> },
		{ id: 'text', label: ar ? 'نص' : 'Text', icon: <FileText size={14} strokeWidth={2.2} /> },
	];

	// first a screenful, then the rest in idle batches: one long mount of every card froze the tab
	const total = filtered.length;
	const [budget, setBudget] = useState(FIRST_CARDS);
	useEffect(() => setBudget(FIRST_CARDS), [term, storyFilter]);
	useEffect(() => {
		if (budget >= total) return undefined;
		const grow = () => setBudget(current => current + NEXT_CARDS);
		if (typeof window.requestIdleCallback === 'function') {
			const handle = window.requestIdleCallback(grow, { timeout: 200 });
			return () => window.cancelIdleCallback(handle);
		}
		const timer = window.setTimeout(grow, 50);
		return () => window.clearTimeout(timer);
	}, [budget, total]);

	let cardIndex = 0;
	return (
		<div className="wa-st">
			<div className="wa-st-chips" role="tablist" aria-label={ar ? 'تصفية' : 'Filter'}>
				{filters.map(filter => (
					<button
						key={filter.id}
						type="button"
						role="tab"
						aria-selected={storyFilter === filter.id}
						disabled={filter.id !== 'all' && !counts[filter.id]}
						onClick={() => onFilterChange(filter.id)}
						className={`wa-st-chip${storyFilter === filter.id ? ' is-active' : ''}`}
					>
						{filter.icon || null}
						{filter.label}
						<span>{counts[filter.id]}</span>
					</button>
				))}
			</div>
			{filtered.length ? (
				sections.map(section =>
					section.items.length ? (
						<section key={section.id} className={`wa-st__section is-${section.id}`}>
							<h3 className="wa-st__title">
								{section.title}
								<span>{section.items.length}</span>
							</h3>
							<div className="wa-st__grid">
								{section.items.map((entry, position) => (cardIndex >= budget ? (cardIndex++, null) : (
									<StoryCard
										key={entry.story.senderWaId}
										story={entry.story}
										name={entry.name}
										kind={entry.kind}
										thumb={storyThumbs[entry.story.latest.id]}
										featured={section.id === 'recent' && position === 0 && !term && storyFilter !== 'text'}
										index={cardIndex++}
										seenIds={viewedStatusIds}
										now={now}
										locale={locale}
										onOpen={onOpen}
									/>
								)))}
							</div>
						</section>
					) : null,
				)
			) : (
				<div className="wa-dx__empty">
					<Search size={22} strokeWidth={1.8} aria-hidden="true" />
					<p>{ar ? 'مفيش ستوريز بالفلتر ده' : 'No stories match this filter'}</p>
				</div>
			)}
		</div>
	);
});

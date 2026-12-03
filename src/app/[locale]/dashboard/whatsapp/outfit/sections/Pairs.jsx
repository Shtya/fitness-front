'use client';

/**
 * Pairs: pick one piece you own and see, for every other kind of piece, what goes with it best
 * (by colour harmony, contrast and formality: the same engine as the Stylist), plus the best full
 * outfits built around it. "These trousers: these tops, these shoes."
 */
import { useEffect, useMemo, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight, Eye, Maximize2, Shirt, Sparkles, X } from 'lucide-react';
import { createPortal } from 'react-dom';
import CutoutImage from '../ui/CutoutImage.jsx';
import { buildOutfits, isActive, itemHex } from '../engine/stylist.js';
import { colorName } from '../outfit-ui.js';
import { useOutfit } from '../OutfitContext.jsx';
import OutfitCard from '../ui/OutfitCard.jsx';
import { EmptyState, ItemImage, ScoreRing, Swatch } from '../ui/primitives.jsx';

const KINDS = [
	{ id: 'bottom', cats: ['bottom'] },
	{ id: 'top', cats: ['top'] },
	{ id: 'outerwear', cats: ['outerwear'] },
	{ id: 'shoes', cats: ['shoes'] },
];
const KIND_OF = { top: 'top', bottom: 'bottom', outerwear: 'outerwear', onepiece: 'top', shoes: 'shoes' };
const CTX = { occasion: 'casual', weather: 'mild' };

/** How well `candidate` goes with `anchor`: the best owned outfit holding both (30–99), or null. */
function pairScore(anchor, candidate, items, ctx) {
	const best = buildOutfits(items, ctx, { anchors: [anchor, candidate], limit: 1, requireClean: false, maxPerTop: 1 })[0];
	return best ? best.score : null;
}

/** Engine scores run ~55–95 on real closets (navy on navy ≈ 61, white over black jeans ≈ 94). */
function verdict(score) {
	if (score >= 85) return 'great';
	if (score >= 72) return 'good';
	return 'weak';
}

export default function Pairs() {
	const t = useTranslations('outfitMatcher');
	const { items, loaded, locale, colorBlind, nameOf, scoringProfile, previewOutfit } = useOutfit();
	const ctx = useMemo(() => ({ ...CTX, profile: scoringProfile }), [scoringProfile]);
	const usable = useMemo(() => items.filter(item => isActive(item) && KIND_OF[item.category]), [items]);
	const [kind, setKind] = useState('bottom');
	const [anchorId, setAnchorId] = useState(null);
	const [allChoices, setAllChoices] = useState(false);
	const [expanded, setExpanded] = useState(false);

	// Start on the first kind that has pieces (trousers first: "what goes with these trousers").
	useEffect(() => {
		if (!usable.length) return;
		if (!usable.some(item => KIND_OF[item.category] === kind)) {
			const first = KINDS.find(k => usable.some(item => k.cats.includes(item.category)));
			if (first) setKind(first.id);
		}
	}, [usable, kind]);
	const choices = useMemo(() => usable.filter(item => KIND_OF[item.category] === kind || (kind === 'top' && item.category === 'onepiece')), [usable, kind]);
	const anchor = useMemo(() => choices.find(item => item.id === anchorId) || choices[0] || null, [choices, anchorId]);

	const groups = useMemo(() => {
		if (!anchor) return [];
		const own = KIND_OF[anchor.category];
		return KINDS.filter(k => k.id !== own)
			.map(k => {
				const pieces = usable
					.filter(item => k.cats.includes(item.category))
					.map(item => ({ item, score: pairScore(anchor, item, usable, ctx) }))
					.filter(entry => entry.score != null)
					.sort((a, b) => b.score - a.score);
				return { id: k.id, pieces };
			})
			.filter(g => g.pieces.length);
	}, [anchor, usable, ctx]);

	const outfits = useMemo(
		() => (anchor ? buildOutfits(usable, ctx, { anchors: [anchor], limit: 3, requireClean: false, maxPerTop: 1 }) : []),
		[anchor, usable, ctx],
	);

	/*
	 * The outfit board: the chosen piece plus one of each other kind, stacked like it is worn
	 * (layer, top, trousers, shoes). Starts with the best of each; tapping a card swaps it in.
	 */
	const [picked, setPicked] = useState({}); // kind → item id
	useEffect(() => setPicked({}), [anchor?.id]);
	const board = useMemo(() => {
		if (!anchor) return {};
		const slots = { [KIND_OF[anchor.category]]: anchor };
		for (const group of groups) {
			const chosen = picked[group.id] === null ? null : group.pieces.find(entry => entry.item.id === picked[group.id])?.item;
			// layers are optional: only when you pick one, or the best one clearly helps
			if (chosen !== undefined) slots[group.id] = chosen;
			else if (group.id !== 'outerwear') slots[group.id] = group.pieces[0]?.item || null;
		}
		return slots;
	}, [anchor, groups, picked]);
	const boardScore = useMemo(() => {
		const pieces = Object.values(board).filter(Boolean);
		if (pieces.length < 2) return null;
		return buildOutfits(usable, ctx, { anchors: pieces, limit: 1, requireClean: false, maxPerTop: 1 })[0]?.score ?? null;
	}, [board, usable, ctx]);
	const pickInto = (kindId, item) => setPicked(prev => ({ ...prev, [kindId]: prev[kindId] === item.id && kindId === 'outerwear' ? null : item.id }));

	if (loaded && !usable.length) {
		return (
			<div className="wa-of-pairs">
				<EmptyState icon={Shirt} title={t('pairs.emptyTitle')} text={t('pairs.emptyText')} />
			</div>
		);
	}

	const boardView = anchor ? (
		<div className="wa-of-board" aria-label={t('pairs.board')}>
			<div className="wa-of-board-top">
				<div className="wa-of-pairs-hero-text">
					<span className="wa-of-pairs-eyebrow">{t('pairs.goesWith')}</span>
					<b>{nameOf(anchor)}</b>
				</div>
				{boardScore != null ? (
					<span className="wa-of-board-score" data-verdict={verdict(boardScore)}>
						<ScoreRing score={boardScore} size="sm" label={t('suggestions.scoreLabel', { score: boardScore })} />
						<b>{t(`pairs.verdict.${verdict(boardScore)}`)}</b>
					</span>
				) : null}
			</div>
			<div className="wa-of-board-stack">
				{['outerwear', 'top', 'bottom', 'shoes'].map(slot => {
					const piece = board[slot];
					if (!piece) {
						if (slot === 'outerwear') return null;
						return (
							<div key={slot} className="wa-of-board-slot is-empty" data-slot={slot}>
								<span>{t(`pairs.kinds.${slot}`)}</span>
							</div>
						);
					}
					return (
						<div key={slot} className="wa-of-board-slot" data-slot={slot} data-anchor={piece.id === anchor.id || undefined} title={nameOf(piece)}>
							<CutoutImage item={piece} colorBlind={colorBlind} />
						</div>
					);
				})}
			</div>
			<ul className="wa-of-board-list">
				{['outerwear', 'top', 'bottom', 'shoes'].map(slot =>
					board[slot] ? (
						<li key={slot}>
							<Swatch hex={itemHex(board[slot])} size="xs" colorBlind={colorBlind} />
							<span>{nameOf(board[slot])}</span>
						</li>
					) : null,
				)}
			</ul>
			<button type="button" className="wa-of-board-expand" onClick={() => setExpanded(true)} aria-label={t('pairs.expand')} title={t('pairs.expand')}>
				<Maximize2 size={17} aria-hidden="true" />
			</button>
			<button type="button" className="wa-of-btn wa-of-btn-primary wa-of-btn-block" onClick={() => previewOutfit({ items: Object.fromEntries(Object.values(board).filter(Boolean).map(p => [p.category, p])), score: boardScore })}>
				<Eye size={17} aria-hidden="true" /> {t('pairs.tryOn')}
			</button>
		</div>
	) : null;

	return (
		<div className="wa-of-pairs is-split">
			{/* one side: the outfit, stacked as worn; the other: everything you choose from */}
			<aside className="wa-of-pairs-board-col">{boardView}</aside>
			{expanded && anchor ? (
				<OutfitStage
					anchor={anchor}
					board={board}
					groups={groups}
					score={boardScore}
					onPick={pickInto}
					onClose={() => setExpanded(false)}
					onTryOn={() => previewOutfit({ items: Object.fromEntries(Object.values(board).filter(Boolean).map(p => [p.category, p])), score: boardScore })}
					t={t}
					nameOf={nameOf}
					colorBlind={colorBlind}
					dir={String(locale).startsWith('ar') ? 'rtl' : 'ltr'}
				/>
			) : null}

			<div className="wa-of-pairs-main">
				<section className="wa-of-pairs-pick" aria-label={t('pairs.pick')}>
					<div className="wa-of-pairs-head">
						<h2 className="wa-of-subtitle">{t('pairs.pick')}</h2>
						<div className="wa-of-seg" role="tablist" aria-label={t('closet.categories')}>
							{KINDS.map(k => {
								const count = usable.filter(item => k.cats.includes(item.category) || (k.id === 'top' && item.category === 'onepiece')).length;
								return (
									<button
										key={k.id}
										type="button"
										role="tab"
										aria-selected={kind === k.id}
										data-active={kind === k.id || undefined}
										disabled={!count}
										onClick={() => {
											setKind(k.id);
											setAnchorId(null);
											setAllChoices(false);
										}}
									>
										{t(`pairs.kinds.${k.id}`)}
										<span>{count}</span>
									</button>
								);
							})}
						</div>
					</div>
					<ul className="wa-of-pairs-choices">
						{(allChoices ? choices : choices.slice(0, CHOICE_PEEK)).map(item => (
							<li key={item.id}>
								<button
									type="button"
									className="wa-of-pairs-choice"
									aria-pressed={anchor?.id === item.id}
									data-active={anchor?.id === item.id || undefined}
									onClick={() => setAnchorId(item.id)}
									title={nameOf(item)}
								>
									<ItemImage item={item} colorBlind={colorBlind} />
								</button>
							</li>
						))}
						{choices.length > CHOICE_PEEK ? (
							<li>
								<button type="button" className="wa-of-pairs-more" onClick={() => setAllChoices(v => !v)}>
									{allChoices ? t('pairs.less') : t('pairs.more', { count: choices.length - CHOICE_PEEK })}
								</button>
							</li>
						) : null}
					</ul>
				</section>

				{anchor && !groups.length ? <p className="wa-of-note">{t('pairs.nothingElse')}</p> : null}
				{groups.map(group => (
					<PartnerRow
						key={group.id}
						group={group}
						picked={board[group.id]?.id}
						onPick={item => pickInto(group.id, item)}
						t={t}
						nameOf={nameOf}
						colorBlind={colorBlind}
					/>
				))}

				{outfits.length ? (
					<div className="wa-of-pairs-group">
						<h3 className="wa-of-pairs-group-title">
							<Sparkles size={16} aria-hidden="true" /> {t('pairs.outfits')}
						</h3>
						<div className="wa-of-pairs-outfits">
							{outfits.map((outfit, index) => (
								<OutfitCard key={outfit.id} outfit={outfit} locale={locale} colorBlind={colorBlind} rank={index + 1} compact onPreview={() => previewOutfit(outfit)} />
							))}
						</div>
					</div>
				) : null}
			</div>
		</div>
	);
}

const CHOICE_PEEK = 13;
const PARTNER_PEEK = 8;

/** One kind of piece that goes with the chosen one: best first; tap a photo to put it on the board. */
function PartnerRow({ group, picked, onPick, t, nameOf, colorBlind }) {
	const [all, setAll] = useState(false);
	const shown = all ? group.pieces : group.pieces.slice(0, PARTNER_PEEK);
	return (
		<div className="wa-of-pairs-group">
			<h3 className="wa-of-pairs-group-title">
				{t(`pairs.with.${group.id}`)}
				<span className="wa-of-muted">{t('pairs.count', { count: group.pieces.length })}</span>
				{group.pieces.length > PARTNER_PEEK ? (
					<button type="button" className="wa-of-link-btn" onClick={() => setAll(v => !v)}>
						{all ? t('pairs.less') : t('pairs.more', { count: group.pieces.length - PARTNER_PEEK })}
					</button>
				) : null}
			</h3>
			<ul className="wa-of-pairs-row">
				{shown.map(({ item, score }) => (
					<li key={item.id}>
						<button
							type="button"
							className="wa-of-pairs-card"
							data-verdict={verdict(score)}
							data-picked={picked === item.id || undefined}
							aria-pressed={picked === item.id}
							onClick={() => onPick(item)}
							title={`${t('pairs.putOn')}: ${nameOf(item)}`}
						>
							<ItemImage item={item} colorBlind={colorBlind} />
							<span className="wa-of-pairs-badge">
								{score} · {t(`pairs.verdict.${verdict(score)}`)}
							</span>
							<span className="wa-of-pairs-name">{nameOf(item)}</span>
						</button>
					</li>
				))}
			</ul>
		</div>
	);
}

const SLOTS = ['outerwear', 'top', 'bottom', 'shoes'];

/** Full screen: the outfit big, and a row per kind underneath to swap pieces (‹ › or tap). */
function OutfitStage({ anchor, board, groups, score, onPick, onClose, onTryOn, t, nameOf, colorBlind, dir }) {
	useEffect(() => {
		const onKey = event => event.key === 'Escape' && onClose();
		document.addEventListener('keydown', onKey);
		const overflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		return () => {
			document.removeEventListener('keydown', onKey);
			document.body.style.overflow = overflow;
		};
	}, [onClose]);
	const step = (group, delta) => {
		const list = group.pieces;
		const at = list.findIndex(entry => entry.item.id === board[group.id]?.id);
		const next = list[(at + delta + list.length) % list.length];
		if (next) onPick(group.id, next.item);
	};
	return createPortal(
		<div className="wa-of wa-of-stage-full" dir={dir} role="dialog" aria-modal="true" aria-label={t('pairs.board')}>
			<header className="wa-of-stage-full-head">
				<div className="wa-of-pairs-hero-text">
					<span className="wa-of-pairs-eyebrow">{t('pairs.goesWith')}</span>
					<b>{nameOf(anchor)}</b>
				</div>
				{score != null ? (
					<span className="wa-of-board-score" data-verdict={verdict(score)}>
						<ScoreRing score={score} size="sm" label={t('suggestions.scoreLabel', { score })} />
						<b>{t(`pairs.verdict.${verdict(score)}`)}</b>
					</span>
				) : null}
				<button type="button" className="wa-of-btn wa-of-btn-sm" onClick={onTryOn}>
					<Eye size={16} aria-hidden="true" /> {t('pairs.tryOn')}
				</button>
				<button type="button" className="wa-of-icon-btn" onClick={onClose} aria-label={t('common.close')} title={t('common.close')}>
					<X size={20} aria-hidden="true" />
				</button>
			</header>
			<div className="wa-of-stage-full-body">
				<div className="wa-of-stage-full-outfit">
					{SLOTS.map(slot =>
						board[slot] ? (
							<div key={slot} className="wa-of-stage-full-slot" data-slot={slot}>
								<CutoutImage item={board[slot]} colorBlind={colorBlind} />
							</div>
						) : null,
					)}
				</div>
				<div className="wa-of-stage-full-rows">
					{groups.map(group => (
						<div key={group.id} className="wa-of-stage-row">
							<span className="wa-of-stage-row-label">{t(`pairs.kinds.${group.id}`)}</span>
							<button type="button" className="wa-of-icon-btn" onClick={() => step(group, -1)} aria-label={t('pairs.prev')}>
								<ChevronLeft size={18} aria-hidden="true" className="wa-of-flip-rtl" />
							</button>
							<ul className="wa-of-stage-row-list">
								{group.pieces.map(({ item, score: s }) => (
									<li key={item.id}>
										<button
											type="button"
											className="wa-of-stage-thumb"
											data-picked={board[group.id]?.id === item.id || undefined}
											data-verdict={verdict(s)}
											onClick={() => onPick(group.id, item)}
											title={`${nameOf(item)} · ${s}`}
										>
											<ItemImage item={item} colorBlind={colorBlind} />
											<b className="wa-of-stage-thumb-score">{s}</b>
										</button>
									</li>
								))}
							</ul>
							<button type="button" className="wa-of-icon-btn" onClick={() => step(group, 1)} aria-label={t('pairs.next')}>
								<ChevronRight size={18} aria-hidden="true" className="wa-of-flip-rtl" />
							</button>
						</div>
					))}
				</div>
			</div>
		</div>,
		document.body,
	);
}

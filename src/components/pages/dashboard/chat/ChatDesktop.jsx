'use client';

import { Loader2, MessageCircle, Mic, Paperclip, Phone, Search, Send, Smile, User, X } from 'lucide-react';

import MultiLangText from '@/components/atoms/MultiLangText';
import { ErrorBox, RowSkeleton } from '@/components/atoms/GmStates';
import { IntakeHero } from '@/components/pages/dashboard/intake/IntakeChrome';
import { AttachPreview, ChatAvatar, UnreadBadge } from './ChatParts';
import { cls, formatDuration, peerOf, previewOf, timeHHMM } from './chatUtils';

const iconBtn = 'grid size-10 shrink-0 place-items-center rounded-[11px] gm-muted transition-colors hover:bg-[color-mix(in_srgb,var(--color-primary-500)_10%,transparent)] hover:text-(--color-primary-600) disabled:opacity-50';

function PersonRow({ user, title, preview, time, unread, active, onClick }) {
	return (
		<li>
			<button
				type='button'
				onClick={onClick}
				aria-current={active ? 'true' : undefined}
				className={cls(
					'flex w-full items-center gap-3 rounded-[13px] px-3 py-2.5 text-start transition-colors',
					active
						? 'bg-[color-mix(in_srgb,var(--color-primary-500)_13%,transparent)]'
						: 'hover:bg-[color-mix(in_srgb,var(--color-primary-500)_6%,transparent)]',
				)}
			>
				<ChatAvatar user={user} size={42} />
				<span className='min-w-0 flex-1'>
					<span className='flex items-baseline justify-between gap-2'>
						<MultiLangText className='min-w-0 flex-1 truncate text-[13.5px] font-bold gm-ink'>{title}</MultiLangText>
						{time ? <span className={cls('shrink-0 text-[11px] tabular-nums', unread ? 'font-semibold text-(--color-primary-600)' : 'gm-muted')}>{time}</span> : null}
					</span>
					<span className='mt-0.5 flex items-center justify-between gap-2'>
						<MultiLangText className={cls('min-w-0 flex-1 truncate text-[12.5px]', unread ? 'font-semibold gm-ink-soft' : 'gm-muted')}>{preview}</MultiLangText>
						<UnreadBadge count={unread} />
					</span>
				</span>
			</button>
		</li>
	);
}

function Sidebar({ c }) {
	const { t, locale, me, search, setSearch } = c;
	const searchingPeople = Boolean(search.trim());

	return (
		<aside className='flex min-h-0 flex-col border-e border-(--gm-line)'>
			<div className='shrink-0 space-y-3 border-b border-(--gm-line) p-3'>
				<label className='rs-search max-w-none! flex-none!'>
					<span className='rs-search__icon'><Search className='size-4' /></span>
					<input
						type='search'
						value={search}
						placeholder={t('search.placeholder')}
						aria-label={t('search.placeholder')}
						onChange={e => setSearch(e.target.value)}
						onKeyDown={e => { if (e.key === 'Escape') setSearch(''); }}
						className='rs-search__input'
					/>
					<span className='rs-search__end'>
						{c.searching ? <span className='rs-search__spin' /> : null}
						{search ? <button type='button' className='rs-search__clear' aria-label={t('search.clear')} onClick={() => setSearch('')}><X className='size-3.5' /></button> : null}
					</span>
				</label>
				{searchingPeople ? null : (
					<div className='rs-seg flex!'>
						{c.filterTabs.map(({ id, icon: Icon }) => {
							const on = c.filterTab === id;
							return (
								<button key={id} type='button' aria-pressed={on} onClick={() => c.setFilterTab(id)} className={cls('rs-seg__btn flex-1 justify-center', on && 'is-on')}>
									{on ? <span className='rs-seg__pill' /> : null}
									<Icon className='size-3.5' />
									{t(`tabs.${id}`)}
								</button>
							);
						})}
					</div>
				)}
				{c.role === 'client' && !searchingPeople ? (
					<div className='flex gap-2'>
						<button type='button' onClick={c.contactCoach} className='rs-btn flex-1 justify-center'><Phone className='size-4' />{t('quick.coach')}</button>
						{me?.adminId ? <button type='button' onClick={c.contactAdmin} className='rs-btn flex-1 justify-center'><User className='size-4' />{t('quick.admin')}</button> : null}
					</div>
				) : null}
			</div>

			<div className='min-h-0 flex-1 overflow-y-auto p-2'>
				{searchingPeople ? (
					c.searchErr ? <ErrorBox message={c.searchErr} />
						: c.results.length ? (
							<ul className='space-y-0.5'>
								{c.results.map(u => (
									<PersonRow key={u.id} user={u} title={u.name || u.email} preview={u.email} onClick={() => c.openDirectWith(u.id)} />
								))}
							</ul>
						) : c.searching ? <RowSkeleton rows={4} />
							: <p className='px-3 py-10 text-center text-[12.5px] gm-muted'>{t('search.noResultsTitle')}</p>
				) : c.loadingConvos && !c.convos.length ? (
					<RowSkeleton rows={6} />
				) : c.convoErr ? (
					<ErrorBox message={c.convoErr} onRetry={() => c.refreshConvos()} retryLabel={t('common.retry')} busy={c.loadingConvos} />
				) : c.convos.length ? (
					<ul className='space-y-0.5'>
						{c.convos.map(conv => {
							const peer = peerOf(conv, me?.id);
							return (
								<PersonRow
									key={conv.id}
									user={peer}
									title={conv.isGroup ? conv.name || t('list.group') : peer?.name || peer?.email || t('list.direct')}
									preview={previewOf(conv.lastMessage, t)}
									time={conv.lastMessage?.created_at ? timeHHMM(conv.lastMessage.created_at, locale) : ''}
									unread={Number(conv.unreadCount) || 0}
									active={conv.id === c.activeId}
									onClick={() => c.onSelectConversation(conv.id)}
								/>
							);
						})}
					</ul>
				) : (
					<div className='px-5 py-12 text-center'>
						<p className='text-[13px] font-bold gm-ink'>{c.filterTab === 'unread' ? t('list.emptyUnread') : t('list.empty')}</p>
						{c.filterTab === 'all' ? <p className='mt-1 text-[12px] gm-muted'>{t('list.startHint')}</p> : null}
					</div>
				)}
			</div>
		</aside>
	);
}

function Composer({ c }) {
	const { t } = c;
	if (c.recording) {
		return (
			<div className='flex h-12 items-center gap-2 rounded-[13px] border border-[color-mix(in_srgb,var(--gm-danger)_35%,transparent)] bg-[color-mix(in_srgb,var(--gm-danger)_8%,transparent)] px-2'>
				<button type='button' onClick={c.cancelVoiceRecording} aria-label={t('composer.cancel')} title={t('composer.cancel')} className={iconBtn}><X className='size-4' /></button>
				<div className='flex min-w-0 flex-1 items-center justify-center gap-2 text-[13px] font-semibold text-(--gm-danger)'>
					<span className='size-2 shrink-0 animate-pulse rounded-full bg-(--gm-danger)' />
					<span className='font-en tabular-nums'>{formatDuration(c.recordSecs)}</span>
					<span className='truncate'>{t('composer.recording')}</span>
				</div>
				<button type='button' onClick={c.stopVoiceRecording} className='rs-cta h-9!'><Send className='size-4 rtl:-scale-x-100' />{t('composer.sendVoice')}</button>
			</div>
		);
	}
	return (
		<>
			<AttachPreview attaches={c.attaches} onRemove={c.removeAttach} t={t} />
			<div className='relative flex items-end gap-1 rounded-[14px] border border-(--gm-line) bg-(--gm-paper) p-1.5 transition-shadow focus-within:border-(--color-primary-500) focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-primary-500)_15%,transparent)]'>
				{c.emojiOpen ? (
					<div className='gm-float absolute bottom-[calc(100%+8px)] end-0 z-20 grid grid-cols-6 gap-1 p-2!'>
						{c.quickEmoji.map(emoji => (
							<button key={emoji} type='button' onClick={() => c.addEmoji(emoji)} className='grid size-9 place-items-center rounded-[9px] text-lg hover:bg-[color-mix(in_srgb,var(--color-primary-500)_10%,transparent)]'>{emoji}</button>
						))}
					</div>
				) : null}
				<button type='button' onClick={c.pickFiles} aria-label={t('composer.attach')} title={t('composer.attach')} className={iconBtn}><Paperclip className='size-[18px]' /></button>
				<textarea
					ref={c.textAreaRef}
					value={c.text}
					rows={1}
					placeholder={t('composer.placeholder')}
					aria-label={t('composer.placeholder')}
					onChange={c.onComposerChange}
					onKeyDown={c.onComposerKeyDown}
					onBlur={c.onComposerBlur}
					className='max-h-[110px] min-h-10 min-w-0 flex-1 resize-none border-0 bg-transparent px-1 py-2.5 text-[14px] leading-5 gm-ink outline-none placeholder:text-(--gm-muted)'
				/>
				<button type='button' onClick={c.toggleEmoji} aria-label='emoji' aria-expanded={c.emojiOpen} className={cls(iconBtn, c.emojiOpen && 'text-(--color-primary-600)!')}><Smile className='size-[18px]' /></button>
				{c.canSend ? (
					<button type='button' onClick={c.send} disabled={c.sending} aria-label={t('composer.send')} title={t('composer.send')} className='rs-cta size-10! w-10! p-0! disabled:opacity-50'>
						{c.sending ? <Loader2 className='size-4 animate-spin' /> : <Send className='size-4 rtl:-scale-x-100' />}
					</button>
				) : (
					<button type='button' onClick={c.startVoiceRecording} disabled={c.sending} aria-label={t('composer.voice')} title={t('composer.voice')} className={iconBtn}><Mic className='size-[18px]' /></button>
				)}
			</div>
			<p className='mt-1.5 text-center text-[11px] gm-muted'>{t('composer.hint')}</p>
		</>
	);
}

/** Messages on a web screen: the list and the open chat side by side. State and sending live in the page and arrive in `c`. */
export default function ChatDesktop({ c }) {
	const { t, conversation, otherUser } = c;
	const title = conversation?.isGroup ? conversation.name || t('list.group') : otherUser?.name || otherUser?.email || t('list.direct');
	const isOnline = Boolean(otherUser && c.onlineIds.has(otherUser.id));
	const status = c.typing ? t('header.typing') : isOnline ? t('header.online') : otherUser?.name ? otherUser.email : '';

	return (
		<div className='gm-surface rs-scope flex min-h-0 w-full flex-1 flex-col gap-4'>
			<IntakeHero
				icon={MessageCircle}
				title={t('appbar.title')}
				subtitle={c.unreadTotal > 0 ? t('appbar.unreadCount', { count: c.unreadTotal }) : t('appbar.subtitle')}
			/>
			<div className='gm-panel grid min-h-0 flex-1 grid-cols-[minmax(260px,340px)_minmax(0,1fr)] overflow-hidden'>
				<Sidebar c={c} />
				{c.activeId ? (
					<section className='flex min-h-0 min-w-0 flex-col'>
						<header className='flex shrink-0 items-center gap-3 border-b border-(--gm-line) px-4 py-3'>
							<ChatAvatar user={otherUser} size={40} online={isOnline} />
							<div className='min-w-0 flex-1'>
								<MultiLangText className='block truncate text-[14.5px] font-bold gm-ink'>{title}</MultiLangText>
								{status ? <p className={cls('truncate text-[12px]', c.typing || isOnline ? 'font-semibold text-(--color-primary-600)' : 'gm-muted')}>{status}</p> : null}
							</div>
							<button type='button' onClick={c.closeThread} aria-label={t('actions.close')} title={t('actions.close')} className={iconBtn}><X className='size-[18px]' /></button>
						</header>
						{c.thread}
						<div className='shrink-0 border-t border-(--gm-line) px-4 pb-2.5 pt-3'><Composer c={c} /></div>
					</section>
				) : (
					<section className='grid min-h-0 place-items-center p-8 text-center'>
						<div>
							<span className='mx-auto grid size-14 place-items-center rounded-[16px] bg-[color-mix(in_srgb,var(--color-primary-500)_12%,transparent)] text-(--color-primary-600)'><MessageCircle className='size-6' /></span>
							<p className='mt-4 text-[15px] font-bold gm-ink'>{t('empty.pick')}</p>
							<p className='mx-auto mt-1 max-w-xs text-[12.5px] leading-relaxed gm-muted'>{t('empty.hint')}</p>
						</div>
					</section>
				)}
			</div>
			{c.fileInputs}
		</div>
	);
}

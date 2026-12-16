'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Menu, LogOut, AlertCircle, Bell, CheckCheck, ChevronDown, UserRound } from 'lucide-react';
import { useUser } from '@/hooks/useUser';
import { setStoredUser } from '@/app/role-access';
import { clearClientSession } from '@/lib/session-cleanup';
import { useRouter } from '@/i18n/navigation';
import LanguageToggle from '../atoms/LanguageToggle';
import { useLocale, useTranslations } from 'next-intl';
import api from '@/utils/axios';
import './header-glass.css';

function initialsFrom(name, email) {
	const src = (name && name.trim()) || (email && email.split('@')[0]) || 'G';
	const parts = src.trim().split(/\s+/);
	if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
	return src.slice(0, 2).toUpperCase();
}

function SkeletonBox({ width, height, className = '', style = {} }) {
	return (
		<div
			className={`animate-pulse rounded-lg bg-slate-200/80 ${className}`}
			style={{ width, height, ...style }}
		/>
	);
}

function HeaderSkeleton({ onMenu }) {
	return (
		<header className="dash-header">
			<div className="dash-header-bar">
				<div className="dash-header-side">
					<button
						type="button"
						onClick={onMenu}
						className="dash-header-btn lg:hidden"
						aria-label="Menu"
					>
						<Menu className="w-[18px] h-[18px]" strokeWidth={2.5} />
					</button>
					<SkeletonBox width={36} height={36} style={{ borderRadius: 999 }} />
					<div className="dash-header-meta gap-1.5">
						<SkeletonBox width={110} height={12} style={{ borderRadius: 4 }} />
						<SkeletonBox width={64} height={9} style={{ borderRadius: 4 }} />
					</div>
				</div>
				<div className="dash-header-spacer" />
				<div className="dash-header-side is-end">
					<SkeletonBox width={40} height={40} style={{ borderRadius: 12 }} />
					<SkeletonBox width={40} height={40} style={{ borderRadius: 12 }} />
				</div>
			</div>
		</header>
	);
}

export default function Header({ onMenu }) {
	const t = useTranslations('header');
	const t_myProfile = useTranslations('');
	const locale = useLocale();
	const user = useUser?.();
	const router = useRouter();
	const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
	const [confirmingSignOut, setConfirmingSignOut] = useState(false);
	const [notifOpen, setNotifOpen] = useState(false);
	const [notifItems, setNotifItems] = useState([]);
	const [notifUnread, setNotifUnread] = useState(0);
	const logoutRef = useRef(null);
	const logoutBtnRef = useRef(null);
	const notifRef = useRef(null);
	const notifBtnRef = useRef(null);
	const notifPanelRef = useRef(null);
	const logoutPanelRef = useRef(null);
	const [notifPos, setNotifPos] = useState(null);
	const [logoutPos, setLogoutPos] = useState(null);

	const handleLogout = async () => {
		try {
			// Tokens go first: if the request below fails, /auth must not sign this session back in.
			setStoredUser(null);
			localStorage.removeItem('accessToken');
			localStorage.removeItem('refreshToken');
			// Also drops the WhatsApp message cache and unsent texts kept on this device.
			await clearClientSession();
			await fetch('/api/auth/logout', { method: 'POST' });
		} catch (err) {
			console.error('Logout failed:', err);
		} finally {
			router.push('/auth');
		}
	};

	/** Keep popovers fully inside the viewport (esp. phone + RTL). */
	const placeFromBtn = useCallback((btn, preferredWidth) => {
		if (!btn || typeof window === 'undefined') return null;
		const vv = window.visualViewport;
		const vw = Math.round(vv?.width || document.documentElement.clientWidth || window.innerWidth);
		const vh = Math.round(vv?.height || window.innerHeight);
		const ox = vv?.offsetLeft || 0;
		const oy = vv?.offsetTop || 0;
		const pad = 8;
		const r = btn.getBoundingClientRect();
		const narrow = vw < 640;

		// Phones: edge-to-edge sheet so RTL never clips the title
		const width = narrow
			? Math.max(240, vw - pad * 2)
			: Math.min(preferredWidth, vw - pad * 2);

		const spaceBelow = vh - (r.bottom - oy) - pad;
		const spaceAbove = (r.top - oy) - pad;
		const preferBelow = spaceBelow >= 200 || spaceBelow >= spaceAbove;
		const maxHeight = Math.max(160, Math.min(narrow ? 420 : 360, preferBelow ? spaceBelow : spaceAbove));
		const top = preferBelow
			? Math.min(r.bottom + 6, oy + vh - Math.min(maxHeight, 180) - pad)
			: Math.max(oy + pad, r.top - maxHeight - 6);

		let left;
		if (narrow) {
			left = ox + pad;
		} else {
			left = r.left + r.width / 2 - width / 2;
			left = Math.max(ox + pad, Math.min(left, ox + vw - width - pad));
		}

		return { top, left, width, maxHeight };
	}, []);

	useEffect(() => {
		if (!showLogoutConfirm) {
			setConfirmingSignOut(false);
			return;
		}
		const sync = () => setLogoutPos(placeFromBtn(logoutBtnRef.current, 300));
		sync();
		const handler = (e) => {
			const inBtn = logoutRef.current?.contains(e.target);
			const inPanel = logoutPanelRef.current?.contains(e.target);
			if (!inBtn && !inPanel) setShowLogoutConfirm(false);
		};
		window.addEventListener('resize', sync);
		window.addEventListener('scroll', sync, true);
		document.addEventListener('mousedown', handler);
		return () => {
			window.removeEventListener('resize', sync);
			window.removeEventListener('scroll', sync, true);
			document.removeEventListener('mousedown', handler);
		};
	}, [showLogoutConfirm, placeFromBtn]);

	useEffect(() => {
		const load = async () => {
			try {
				const [{ data: listRes }, { data: unreadRes }] = await Promise.all([
					api.get('/notifications', { params: { page: 1, limit: 6 } }),
					api.get('/notifications/unread-count'),
				]);
				const list = Array.isArray(listRes?.items) ? listRes.items : Array.isArray(listRes) ? listRes : [];
				setNotifItems(list);
				setNotifUnread(Number(unreadRes?.count || 0));
			} catch { /* ignore */ }
		};
		load();
	}, []);

	useEffect(() => {
		if (!notifOpen) return;
		const sync = () => setNotifPos(placeFromBtn(notifBtnRef.current, 340));
		sync();
		const handler = (e) => {
			const inBtn = notifRef.current?.contains(e.target);
			const inPanel = notifPanelRef.current?.contains(e.target);
			if (!inBtn && !inPanel) setNotifOpen(false);
		};
		window.addEventListener('resize', sync);
		window.addEventListener('scroll', sync, true);
		document.addEventListener('mousedown', handler);
		return () => {
			window.removeEventListener('resize', sync);
			window.removeEventListener('scroll', sync, true);
			document.removeEventListener('mousedown', handler);
		};
	}, [notifOpen, placeFromBtn]);

	const markAllRead = async () => {
		try {
			await api.patch('/notifications/read-all');
			setNotifItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
			setNotifUnread(0);
		} catch { /* ignore */ }
	};

	if (!user) return <HeaderSkeleton onMenu={onMenu} />;

	const avatarText = initialsFrom(user?.name, user?.email);
	const isActive = (user?.status || '').toLowerCase() === 'active';

	const roleLabel = user?.role ? t_myProfile(`myProfile.roles.${user.role}`) : '';

	return (
		<header className="dash-header">
			<div className="dash-header-bar">
				<div className="dash-header-side">
					<button
						type="button"
						onClick={onMenu}
						className="dash-header-btn lg:hidden"
						aria-label={t('actions.openMenu')}
					>
						<Menu className="w-5 h-5" strokeWidth={2.2} />
					</button>

					{/* Who is signed in; opens the account menu (profile, language, sign out). */}
					<div className="relative min-w-0" ref={logoutRef}>
						<button
							ref={logoutBtnRef}
							type="button"
							onClick={() => setShowLogoutConfirm(v => !v)}
							className="dash-header-me"
							aria-haspopup="dialog"
							aria-expanded={showLogoutConfirm}
							aria-label={t('account.open')}
						>
							<span className="dash-header-avatar" aria-hidden>
								{avatarText}
								<span className={isActive ? 'dash-header-status' : 'dash-header-status is-off'} />
							</span>
							<span className="dash-header-meta">
								<span className="dash-header-name">{user?.name || user?.email}</span>
								{roleLabel ? <span className="dash-header-role">{roleLabel}</span> : null}
							</span>
							<ChevronDown className="dash-header-caret" aria-hidden />
						</button>
					</div>
				</div>

				<div className="dash-header-side is-end">
					<div className="dash-header-lang">
						<LanguageToggle variant="pill" />
					</div>

					<div className="relative dash-header-bell" ref={notifRef}>
						<button
							ref={notifBtnRef}
							type="button"
							onClick={() => setNotifOpen((v) => !v)}
							className="dash-header-btn"
							aria-label={t('notifications.title')}
						>
							<Bell className="w-[18px] h-[18px]" strokeWidth={2.2} />
						</button>
						{notifUnread > 0 ? (
							<span className="dash-header-badge">
								{notifUnread > 99 ? '99+' : notifUnread}
							</span>
						) : null}
					</div>
				</div>
			</div>

			{typeof document !== 'undefined' && createPortal(
				<AnimatePresence>
					{notifOpen && notifPos ? (
						<motion.div
							key="notif-panel"
							ref={notifPanelRef}
							initial={{ opacity: 0, y: -8 }}
							animate={{ opacity: 1, y: 0 }}
							exit={{ opacity: 0, y: -8 }}
							className="dash-notif-panel fixed"
							dir={typeof document !== 'undefined' && document.documentElement.dir === 'rtl' ? 'rtl' : 'ltr'}
							style={{
								top: notifPos.top,
								left: notifPos.left,
								width: notifPos.width,
								maxHeight: notifPos.maxHeight,
								zIndex: 130000,
								borderRadius: '0.9rem',
							}}
						>
							<div className="dash-notif-head">
								<span className="dash-notif-title">{t('notifications.title')}</span>
								<button
									type="button"
									onClick={markAllRead}
									className="dash-notif-mark text-xs inline-flex items-center gap-1 font-semibold"
									style={{ color: 'var(--color-primary-600)' }}
								>
									<CheckCheck className="w-3.5 h-3.5" /> {t('notifications.markAll')}
								</button>
							</div>
							<div
								className="overflow-y-auto overscroll-contain divide-y divide-(--dh-border) min-h-0"
								style={{ maxHeight: `calc(${notifPos.maxHeight}px - 6.5rem)` }}
							>
								{notifItems.length ? notifItems.map((n) => (
									<div
										key={n.id}
										className="px-3 py-2.5"
										style={n.isRead ? undefined : {
											background: 'color-mix(in srgb, var(--color-primary-500) 7%, transparent)',
										}}
									>
										<div dir="auto" className="dash-notif-item-title line-clamp-1">{n.title || t('notifications.title')}</div>
										<div dir="auto" className="dash-notif-item-text line-clamp-2">{n.message || ''}</div>
									</div>
								)) : (
									<div className="dash-notif-item-text px-3 py-5 text-center">{t('notifications.empty')}</div>
								)}
							</div>
							<div className="px-3 py-2 border-t border-(--dh-border) shrink-0">
								<button
									type="button"
									onClick={() => { setNotifOpen(false); router.push('/dashboard/notifications'); }}
									className="w-full h-8 text-xs font-semibold"
									style={{
										borderRadius: 'var(--tenant-radius-button, 12px)',
										color: 'var(--color-primary-700)',
										background: 'color-mix(in srgb, var(--color-primary-500) 10%, transparent)',
									}}
								>
									{t('notifications.showAll')}
								</button>
							</div>
						</motion.div>
					) : null}

					{showLogoutConfirm && logoutPos ? (
						<motion.div
							key="account-panel"
							ref={logoutPanelRef}
							role="dialog"
							aria-label={t('account.open')}
							initial={{ opacity: 0, y: -8 }}
							animate={{ opacity: 1, y: 0 }}
							exit={{ opacity: 0, y: -8 }}
							className="dash-account-panel fixed"
							dir={locale === 'ar' ? 'rtl' : 'ltr'}
							style={{ top: logoutPos.top, left: logoutPos.left, width: logoutPos.width, zIndex: 130000 }}
						>
							<div className="dash-account-head">
								<span className="dash-header-avatar is-lg" aria-hidden>
									{avatarText}
									<span className={isActive ? 'dash-header-status' : 'dash-header-status is-off'} />
								</span>
								<span className="min-w-0 flex-1">
									<span className="dash-account-name">{user?.name || user?.email}</span>
									{user?.email ? <span dir="ltr" className="dash-account-email">{user.email}</span> : null}
								</span>
								{roleLabel ? <span className="dash-account-role">{roleLabel}</span> : null}
							</div>

							{confirmingSignOut ? (
								<div className="dash-account-confirm">
									<div className="flex items-start gap-2.5">
										<AlertCircle className="mt-0.5 size-4 shrink-0 text-(--dh-danger)" strokeWidth={2.5} />
										<span className="min-w-0">
											<span className="block text-[13px] font-bold text-(--dh-ink)">{t('logout.confirmTitle')}</span>
											<span className="block text-[12px] leading-relaxed text-(--dh-ink-dim)">{t('logout.confirmMessage')}</span>
										</span>
									</div>
									<div className="mt-3 flex gap-2">
										<button type="button" onClick={() => setConfirmingSignOut(false)} className="dash-account-btn">{t('logout.cancel')}</button>
										<button type="button" onClick={handleLogout} className="dash-account-btn is-danger">{t('actions.signOut')}</button>
									</div>
								</div>
							) : (
								<div className="dash-account-list">
									<button type="button" className="dash-account-row" onClick={() => { setShowLogoutConfirm(false); router.push('/dashboard/my-account'); }}>
										<UserRound className="size-4" aria-hidden />
										<span>{t('actions.profile')}</span>
									</button>
									<button type="button" className="dash-account-row is-danger" onClick={() => setConfirmingSignOut(true)}>
										<LogOut className="size-4 rtl:scale-x-[-1]" aria-hidden />
										<span>{t('actions.signOut')}</span>
									</button>
								</div>
							)}
						</motion.div>
					) : null}
				</AnimatePresence>,
				document.body,
			)}
		</header>
	);
}

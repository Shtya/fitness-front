"use client";

import { useTranslations, useLocale } from "next-intl";
import { motion, AnimatePresence, MotionConfig } from "framer-motion";
import { Building2, CalendarDays, Dumbbell, MessageCircle, Moon, Sun, User, Wallet } from "lucide-react";
import { useState, useEffect, useRef, useTransition, useMemo } from "react";
import { Link } from "@/i18n/navigation";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BRAND_LOGO_SRC } from "@/lib/brand";
import { resolvePostLoginPath } from "@/lib/nav-access";
import { clearClientSession } from "@/lib/session-cleanup";
import { useTheme } from "@/app/[locale]/theme";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function setDocumentLangDir(locale) {
	if (typeof document === "undefined") return;
	document.documentElement.lang = locale;
	document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
}

function setLocaleCookie(locale) {
	if (typeof document === "undefined") return;
	document.cookie = `NEXT_LOCALE=${locale}; path=/; max-age=${60 * 60 * 24 * 365}`;
}

function showGlobalLoader(label) {
	if (typeof document === "undefined") return;
	document.getElementById("lang-switch-loader")?.remove();
	const root = document.createElement("div");
	root.id = "lang-switch-loader";
	root.style.cssText = "position:fixed;inset:0;z-index:9999;display:grid;place-items:center;backdrop-filter:blur(8px);background:rgba(8,8,20,0.8)";
	root.innerHTML = `
    <div style="display:flex;flex-direction:column;align-items:center;gap:14px;">
      <div style="position:relative;height:48px;width:48px;">
        <div style="position:absolute;inset:0;border-radius:50%;border:2.5px solid rgba(99,102,241,0.2);border-top-color:var(--color-gradient-from,#6366f1);animation:_sp 0.8s linear infinite;"></div>
        <div style="position:absolute;inset:7px;border-radius:50%;border:2px solid rgba(168,85,247,0.15);border-bottom-color:var(--color-gradient-to,#a855f7);animation:_sp 1.2s linear infinite reverse;"></div>
      </div>
      <span style="font-size:10px;font-weight:800;letter-spacing:0.18em;text-transform:uppercase;color:var(--color-primary-400,#818cf8);">${label}</span>
    </div>
    <style>@keyframes _sp{to{transform:rotate(360deg)}}</style>`;
	document.body.appendChild(root);
	setTimeout(() => root.remove(), 1100);
}

function swapLocaleInPath(pathname, nextLocale) {
	const segs = pathname.split("/").filter(Boolean);
	if (segs.length && (segs[0] === "en" || segs[0] === "ar")) {
		segs[0] = nextLocale;
		return "/" + segs.join("/");
	}
	return "/" + [nextLocale, ...segs].join("/");
}

function getInitials(name) {
	if (!name) return "?";
	return name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2);
}

function getDashboardPath(userOrRole) {
	if (userOrRole && typeof userOrRole === "object") return resolvePostLoginPath(userOrRole);
	return resolvePostLoginPath({ role: userOrRole });
}

function getRoleLabel(role, t) {
	try { return t(`roles.${role}`); } catch { return role; }
}

function getRoleQuickLinks(role, t) {
	const isTeam = ["admin", "super_admin", "coach"].includes(role);
	const link = (key, href, Icon) => ({ href, Icon, label: t(`quickLinks.${key}`), hint: t(`quickLinks.hints.${key}`) });
	return [
		isTeam ? link("workspace", "/dashboard/workspace", Building2) : link("myExercise", "/dashboard/my/workouts", Dumbbell),
		link("myCalendar", "/workspace?tab=calendar", CalendarDays),
		link("whatsapp", "/dashboard/whatsapp", MessageCircle),
		link("money", "/money", Wallet),
	];
}

// ─── LangSwitch ───────────────────────────────────────────────────────────────

export function LangSwitch({ tone = "surface" }) {
	const t = useTranslations("home.navbar");
	const locale = useLocale();
	const router = useRouter();
	const pathname = usePathname();
	const search = useSearchParams();
	const [isPending, startTransition] = useTransition();

	const isEN = locale === "en";
	const nextLocale = isEN ? "ar" : "en";
	const nextHref = useMemo(() => {
		const base = swapLocaleInPath(pathname || "/", nextLocale);
		const qs = search?.toString();
		return qs ? `${base}?${qs}` : base;
	}, [pathname, search, nextLocale]);

	function toggle() {
		startTransition(() => {
			showGlobalLoader(isEN ? t("langSwitch.switchingToAr") : t("langSwitch.switchingToEn"));
			setLocaleCookie(nextLocale);
			setDocumentLangDir(nextLocale);
			router.replace(nextHref);
			router.refresh();
		});
	}

	useEffect(() => { setDocumentLangDir(locale); }, [locale]);

	const onPhoto = tone === "photo";

	return (
		<button
			type="button"
			onClick={toggle}
			disabled={isPending}
			aria-label={isEN ? t("langSwitch.ariaToAr") : t("langSwitch.ariaToEn")}
			className={tone === "nav" ? "hm-nav__lang" : [
				"inline-flex h-10 items-center justify-center rounded-full px-3 text-[13px] font-semibold transition-colors disabled:cursor-wait disabled:opacity-50",
				onPhoto ? "text-white hover:bg-white/15" : "text-[var(--hm-ink,#161616)] hover:bg-[var(--hm-chalk,rgba(0,0,0,0.05))]",
			].join(" ")}
			style={isEN ? { fontFamily: "var(--font-arabic), sans-serif" } : undefined}
		>
			{isPending ? "…" : isEN ? "عربي" : "EN"}
		</button>
	);
}

// ─── Account menu ─────────────────────────────────────────────────────────────

const menuItems = root => [...(root?.querySelectorAll("[data-um-item]") || [])].filter(el => el.offsetParent);

function AccountMenu({ user, onClose, onSignOut, triggerRef }) {
	const t = useTranslations("home.navbar");
	const { mode, setMode } = useTheme();
	const menuRef = useRef(null);

	// Focus the first item on open; arrows / Home / End move between items.
	useEffect(() => {
		menuItems(menuRef.current)[0]?.focus({ preventScroll: true });
	}, []);

	const onKeyDown = event => {
		const items = menuItems(menuRef.current);
		const index = items.indexOf(document.activeElement);
		const go = next => {
			event.preventDefault();
			items[(next + items.length) % items.length]?.focus();
		};
		if (event.key === "ArrowDown") go(index + 1);
		else if (event.key === "ArrowUp") go(index - 1);
		else if (event.key === "Home") go(0);
		else if (event.key === "End") go(items.length - 1);
		else if (event.key === "Escape") {
			event.preventDefault();
			onClose();
			triggerRef.current?.focus();
		} else if (event.key === "Tab") onClose();
	};

	return (
		<motion.div
			ref={menuRef}
			role="menu"
			aria-label={t("dropdown.openMenu")}
			onKeyDown={onKeyDown}
			initial={{ opacity: 0, scale: 0.9 }}
			animate={{ opacity: 1, scale: 1 }}
			exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.12 } }}
			transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
			className="hm-um"
		>
			<div className="hm-um__head">
				<p className="hm-um__name"><bdi>{user.name}</bdi></p>
				<p className="hm-um__meta">
					<span>{getRoleLabel(user.role, t)}</span>
					{user.email ? <bdi dir="ltr">{user.email}</bdi> : null}
				</p>
				<Link href={getDashboardPath(user)} onClick={onClose} role="menuitem" data-um-item className="hm-btn hm-um__go">
					{t("dropdown.openDashboard")}
				</Link>
			</div>

			<div className="hm-um__list">
				{getRoleQuickLinks(user.role, t).map(({ href, Icon, label, hint }) => (
					<Link key={href} href={href} onClick={onClose} role="menuitem" data-um-item className="hm-um__row">
						<Icon aria-hidden="true" />
						<b>{label}</b>
						<small>{hint}</small>
					</Link>
				))}
				<Link href="/profile" onClick={onClose} role="menuitem" data-um-item className="hm-um__row">
					<User aria-hidden="true" />
					<b>{t("dropdown.myProfile")}</b>
				</Link>
			</div>

			<div className="hm-um__foot">
				<div className="hm-um__modes" role="group" aria-label={t("dropdown.theme")}>
					{[["light", Sun], ["dark", Moon]].map(([value, Icon]) => (
						<button
							key={value}
							type="button"
							role="menuitemradio"
							aria-checked={mode === value}
							data-um-item
							onClick={() => setMode(value)}
						>
							<Icon aria-hidden="true" />
							{t(`dropdown.${value}`)}
						</button>
					))}
				</div>
				<button type="button" role="menuitem" data-um-item onClick={onSignOut} className="hm-um__out">
					{t("dropdown.signOut")}
				</button>
			</div>
		</motion.div>
	);
}

function AvatarButton({ user, onOpen, onSignOut }) {
	const t = useTranslations("home.navbar");
	const [open, setOpen] = useState(false);
	const ref = useRef(null);
	const triggerRef = useRef(null);

	useEffect(() => {
		if (!open) return undefined;
		const onDown = e => {
			if (ref.current && !ref.current.contains(e.target)) setOpen(false);
		};
		document.addEventListener("pointerdown", onDown);
		return () => document.removeEventListener("pointerdown", onDown);
	}, [open]);

	const show = next => {
		if (next) onOpen();
		setOpen(next);
	};

	return (
		<div ref={ref} className="hm-um-anchor">
			<button
				ref={triggerRef}
				type="button"
				onClick={() => show(!open)}
				onKeyDown={e => {
					if (e.key === "ArrowDown" && !open) {
						e.preventDefault();
						show(true);
					}
				}}
				aria-label={t("dropdown.openMenu")}
				aria-haspopup="menu"
				aria-expanded={open}
				className={`hm-um-trigger${open ? " is-open" : ""}`}
			>
				{getInitials(user.name)}
			</button>
			<AnimatePresence>
				{open && (
					<AccountMenu
						user={user}
						triggerRef={triggerRef}
						onClose={() => setOpen(false)}
						onSignOut={() => {
							setOpen(false);
							onSignOut();
						}}
					/>
				)}
			</AnimatePresence>
		</div>
	);
}

// ─── Header ───────────────────────────────────────────────────────────────────

const SECTIONS = [
	["video", "video"],
	["week", "steps-section"],
	["app", "app-section"],
	["pricing", "pricing-section"],
	["faqs", "faqs-section"],
];

export default function Navbar() {
	const t = useTranslations("home.navbar");
	const page = useTranslations("home.page");
	const locale = useLocale();

	const headerRef = useRef(null);
	const [atTop, setAtTop] = useState(true);
	const [away, setAway] = useState(false);
	const [menuOpen, setMenuOpen] = useState(false);
	const [activeId, setActiveId] = useState("hero");
	const [hoverId, setHoverId] = useState(null);
	const [user, setUser] = useState(null);
	const pillId = hoverId ?? activeId;

	useEffect(() => {
		try {
			const raw = localStorage.getItem("user");
			if (raw) setUser(JSON.parse(raw));
		} catch (_) {}
	}, []);

	// Blue over the hero's top; --week (0 to 7) fills the day marks under the bar. The bar steps
	// away while the visitor scrolls down and is back as soon as they turn up again.
	useEffect(() => {
		let frame = 0;
		let last = window.scrollY;
		let turn = last;
		let down = false;
		const read = () => {
			frame = 0;
			const room = document.documentElement.scrollHeight - window.innerHeight;
			// Clamped: iPhones report a turn while the page bounces at either end.
			const y = Math.min(Math.max(window.scrollY, 0), Math.max(room, 0));
			if (y !== last && y > last !== down) {
				down = y > last;
				turn = last;
			}
			// A leap in one frame is a shared link or a reload, not scrolling: keep the bar in sight.
			if (y < 160 || Math.abs(y - last) > window.innerHeight) setAway(false);
			else if (Math.abs(y - turn) > 10) setAway(down);
			last = y;
			setAtTop(y < 24);
			headerRef.current?.style.setProperty("--week", room > 0 ? ((window.scrollY / room) * 7).toFixed(3) : "0");
		};
		const onScroll = () => {
			frame ||= requestAnimationFrame(read);
		};
		read();
		window.addEventListener("scroll", onScroll, { passive: true });
		window.addEventListener("resize", onScroll);
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener("scroll", onScroll);
			window.removeEventListener("resize", onScroll);
		};
	}, []);

	// A shared link (/ar#video): fonts and the hero change the page's height after the browser
	// has picked its spot, so keep the section in place until things settle or the visitor moves.
	useEffect(() => {
		const target = SECTIONS.some(([, id]) => `#${id}` === window.location.hash) && document.getElementById(window.location.hash.slice(1));
		if (!target) return undefined;
		const align = () => target.scrollIntoView({ behavior: "instant", block: "start" });
		const observer = new ResizeObserver(align);
		const inputs = ["wheel", "touchstart", "pointerdown", "keydown"];
		const stop = () => {
			observer.disconnect();
			clearTimeout(timer);
			inputs.forEach(name => window.removeEventListener(name, stop));
		};
		const timer = setTimeout(() => {
			align();
			stop();
		}, 3000);
		align();
		observer.observe(document.body);
		inputs.forEach(name => window.addEventListener(name, stop, { passive: true }));
		return stop;
	}, []);

	// The open phone menu covers the page: hold the scroll and keep focus out of what is under it.
	useEffect(() => {
		if (!menuOpen) return undefined;
		const under = [...headerRef.current.parentElement.children].filter(el => el !== headerRef.current);
		const onKey = event => {
			if (event.key !== "Escape") return;
			setMenuOpen(false);
			headerRef.current?.querySelector(".hm-nav__burger")?.focus();
		};
		const wide = window.matchMedia("(min-width: 1024px)");
		const onWide = () => wide.matches && setMenuOpen(false);
		document.body.style.overflow = "hidden";
		under.forEach(el => { el.inert = true; });
		document.addEventListener("keydown", onKey);
		wide.addEventListener("change", onWide);
		return () => {
			document.body.style.overflow = "";
			under.forEach(el => { el.inert = false; });
			document.removeEventListener("keydown", onKey);
			wide.removeEventListener("change", onWide);
		};
	}, [menuOpen]);

	useEffect(() => {
		const nodes = ["hero", ...SECTIONS.map(([, id]) => id)].map(id => document.getElementById(id)).filter(Boolean);
		const observer = new IntersectionObserver(
			entries => {
				const hit = entries.find(entry => entry.isIntersecting);
				if (hit) setActiveId(hit.target.id);
			},
			{ rootMargin: "-45% 0px -54% 0px" },
		);
		nodes.forEach(node => observer.observe(node));
		return () => observer.disconnect();
	}, []);

	// End the server session too, not just the cached user.
	const signOut = async () => {
		try {
			await fetch("/api/auth/logout", { method: "POST" });
		} catch {
			/* still clear this device */
		}
		await clearClientSession();
		setUser(null);
	};

	const close = () => setMenuOpen(false);

	return (
		<MotionConfig reducedMotion="user">
			<header
				ref={headerRef}
				className={`hm-nav${atTop ? " is-top" : ""}${menuOpen ? " is-open" : away ? " is-away" : ""}`}
				dir={locale === "ar" ? "rtl" : "ltr"}
			>
				<a href="#hero-title" className="hm-skip">
					{t("mobile.skipToContent")}
				</a>
				<div className="hm-wrap hm-nav__bar">
					<Link href="/" className="hm-nav__brand" aria-label={t("brand.name")}>
						<img src={BRAND_LOGO_SRC} alt="" />
						<span>{t("brand.name")}</span>
					</Link>

					<nav className="hm-nav__links" aria-label={t("mobile.sectionNav")} onMouseLeave={() => setHoverId(null)}>
						{SECTIONS.map(([key, id]) => (
							<a
								key={id}
								href={`#${id}`}
								onMouseEnter={() => setHoverId(id)}
								aria-current={activeId === id ? "true" : undefined}
								className="hm-nav__link"
							>
								{pillId === id ? (
									<motion.span
										layoutId="hm-nav-pill"
										className="hm-nav__pill"
										transition={{ type: "spring", stiffness: 480, damping: 38 }}
									/>
								) : null}
								<span>{page(`nav.${key}`)}</span>
							</a>
						))}
					</nav>

					<div className="hm-nav__actions">
						<LangSwitch tone="nav" />
						{user ? (
							<>
								<Link href={getDashboardPath(user)} className="hm-btn hm-nav__cta is-account">
									{t("dropdown.dashboard")}
								</Link>
								<AvatarButton user={user} onOpen={close} onSignOut={signOut} />
							</>
						) : (
							<>
								<Link href="/auth" className="hm-nav__login">
									{page("login")}
								</Link>
								<a href="#contact-section" onClick={close} className="hm-btn hm-nav__cta">
									{page("cta")}
								</a>
							</>
						)}
						<button
							type="button"
							onClick={() => setMenuOpen(open => !open)}
							aria-expanded={menuOpen}
							aria-controls="hm-mobile-menu"
							aria-label={menuOpen ? t("mobile.close") : t("mobile.open")}
							className="hm-nav__burger"
						>
							<i aria-hidden="true" />
						</button>
					</div>
				</div>

				<div className="hm-nav__week" aria-hidden="true">
					{[0, 1, 2, 3, 4, 5, 6].map(day => (
						<i key={day} style={{ "--day": day }} />
					))}
				</div>

				<AnimatePresence>
					{menuOpen && (
						<motion.div
							id="hm-mobile-menu"
							initial={{ clipPath: "inset(0 0 100% 0)" }}
							animate={{ clipPath: "inset(0 0 0% 0)" }}
							exit={{ clipPath: "inset(0 0 100% 0)", transition: { duration: 0.2 } }}
							transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}
							className="hm-nav__sheet"
						>
							<nav aria-label={t("mobile.sectionNav")}>
								{SECTIONS.map(([key, id]) => (
									<a key={id} href={`#${id}`} onClick={close} aria-current={activeId === id ? "true" : undefined}>
										{page(`nav.${key}`)}
									</a>
								))}
							</nav>
							<div className="hm-nav__sheet-end">
								{user ? (
									<Link href={getDashboardPath(user)} onClick={close} className="hm-btn">
										{t("dropdown.openDashboard")}
									</Link>
								) : (
									<>
										<a href="#contact-section" onClick={close} className="hm-btn">
											{page("cta")}
										</a>
										<Link href="/auth" onClick={close} className="hm-nav__sheet-login">
											{page("login")}
										</Link>
									</>
								)}
							</div>
						</motion.div>
					)}
				</AnimatePresence>
			</header>
		</MotionConfig>
	);
}

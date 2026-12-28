"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
	ArrowLeft,
	ArrowRight,
	CalendarDays,
	Check,
	Dumbbell,
	Eye,
	Headphones,
	Lock,
	Mail,
	Menu,
	MessageCircle,
	Minus,
	Pause,
	PencilLine,
	Play,
	Plus,
	Repeat,
	StickyNote,
	Timer,
	UtensilsCrossed,
	X,
} from "lucide-react";
import { BRAND_LOGO_SRC } from "@/lib/brand";
import { readex } from "./fonts";
import "./phone.css";

/**
 * The client's app, drawn from the real one (mobile/): MyWorkoutsScreen.js and SignInFlow.jsx.
 * Sizes in phone.css are the app's own, in dp, so when a screen changes there, change it here.
 */

export const clock = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

const REST = 90;
// File, kg, reps and number of sets, in the order of messages `phone.exercises`.
const EXERCISES = [
	["00431101-Barbell-Full-Squat_Thighs_small", 90, 8, 4],
	["07391101-Sled-45-Leg-Press_Hips_small", 165, 10, 3],
	["05851101-Lever-Leg-Extension_Thighs_small", 50, 12, 3],
	["05861101-Lever-Lying-Leg-Curl_Thighs_small", 40, 12, 3],
	["04631101-Front-Plank_waist-FIX_small", 0, 60, 3],
].map(([file, kg, reps, sets]) => ({ src: `/uploads/exercises/${file}.png`, kg, reps, sets }));
const TABS = [Dumbbell, MessageCircle, Menu, CalendarDays, UtensilsCrossed];

export function Frame({ className = "", light = false, children }) {
	return (
		<div className={`hm-phone ${readex.variable}`}>
			<div className={`hm-phone__screen ${className}`}>
				{children}
				<div className={`hm-phone__status${light ? " is-light" : ""}`} dir="ltr" aria-hidden="true">
					<span>9:41</span>
					<svg viewBox="0 0 16 12">
						<path d="M8 11.5 5.6 8.6a3.7 3.7 0 0 1 4.8 0zM3.3 5.9a7.3 7.3 0 0 1 9.4 0l-1.2 1.4a5.5 5.5 0 0 0-7 0zM1 3.2a10.9 10.9 0 0 1 14 0l-1.2 1.4a9.1 9.1 0 0 0-11.6 0z" />
					</svg>
					<i />
				</div>
				<div className="hm-phone__home" aria-hidden="true" />
			</div>
		</div>
	);
}

/** As in the app: the coach's logo, or the initials of the name until there is one. */
function Logo({ name }) {
	if (!name) return <img src={BRAND_LOGO_SRC} alt="" />;
	const initials = name
		.split(/\s+/)
		.slice(0, 2)
		.map(word => word[0])
		.join("")
		.toUpperCase();
	return <b>{initials}</b>;
}

function Stepper({ value, step, onChange, label, t }) {
	return (
		<div className="hm-ph-step" role="group" aria-label={label}>
			<button type="button" className="hm-ph-soft" aria-label={t("less", { what: label })} disabled={value <= 0} onClick={() => onChange(Math.max(0, value - step))}>
				<Minus strokeWidth={2.6} />
			</button>
			<b className={value ? undefined : "is-empty"}>{value}</b>
			<button type="button" className="hm-ph-soft" aria-label={t("more", { what: label })} onClick={() => onChange(value + step)}>
				<Plus strokeWidth={2.6} />
			</button>
		</div>
	);
}

/** The workout screen, working: pick an exercise, change a set, tick it, run the rest timer. */
export default function Phone({ name }) {
	const t = useTranslations("home.page.phone");
	const [at, setAt] = useState(0);
	const [sets, setSets] = useState(() =>
		EXERCISES.map(({ kg, reps, sets: count }, e) => Array.from({ length: count }, (_, i) => ({ kg, reps, done: e === 0 && i === 0 }))),
	);
	const [total, setTotal] = useState(REST);
	const [rest, setRest] = useState(null);
	const [paused, setPaused] = useState(false);
	const active = rest !== null;
	const running = active && !paused;

	useEffect(() => {
		if (!running) return undefined;
		const id = setInterval(() => setRest(s => (s > 1 ? s - 1 : null)), 1000);
		return () => clearInterval(id);
	}, [running]);

	const change = (i, patch) => setSets(all => all.map((list, e) => (e === at ? list.map((s, j) => (j === i ? { ...s, ...patch } : s)) : list)));
	const exercise = EXERCISES[at];
	const names = t.raw("exercises");

	return (
		<Frame>
			<header className="hm-ph-head">
				<div className="hm-ph-head__top">
					<span className="hm-ph-glass hm-ph-logo">
						<Logo name={name} />
					</span>
					<p>
						<b>{t("title")}</b>
						<span>
							<bdi>{name || "So7ba"}</bdi> · {t("subtitle")}
						</span>
					</p>
					<span className="hm-ph-glass">
						<Headphones />
					</span>
					<span className="hm-ph-glass">
						<StickyNote />
					</span>
				</div>
				<ol>
					{t.raw("days").map((day, i) => (
						<li key={day} className={i === 2 ? "is-on" : "hm-ph-glass"}>
							<span>{day}</span>
							<b>{26 + i}</b>
						</li>
					))}
				</ol>
			</header>

			<div className="hm-ph-card hm-ph-media">
				<div className="hm-ph-pic">
					<img key={`${at}-blur`} className="is-blur" src={exercise.src} alt="" />
					<img key={at} src={exercise.src} alt="" />
					<p>
						<span className="hm-ph-chip">
							<Repeat /> {exercise.reps}
						</span>
						<span className="hm-ph-chip">
							<Timer /> <bdi dir="ltr">2/1/1</bdi>
						</span>
					</p>
					<b>{names[at]}</b>
				</div>
				<div className="hm-ph-thumbs">
					{EXERCISES.map(({ src }, e) => {
						const done = sets[e].filter(s => s.done).length;
						return (
							<button key={src} type="button" className="hm-ph-soft" aria-pressed={e === at} aria-label={names[e]} onClick={() => setAt(e)}>
								<img src={src} alt="" />
								<i dir="ltr">{done ? `${done}/${sets[e].length}` : sets[e].length}</i>
							</button>
						);
					})}
				</div>
			</div>

			<div className="hm-ph-card hm-ph-rest" dir="ltr">
				{active ? (
					<button
						type="button"
						className="hm-ph-soft is-stop"
						aria-label={t("stop")}
						onClick={() => {
							setRest(null);
							setPaused(false);
						}}
					>
						<X strokeWidth={2.5} />
					</button>
				) : (
					<button type="button" className="hm-ph-soft" aria-label={t("less", { what: t("rest") })} disabled={total <= 5} onClick={() => setTotal(total - 5)}>
						<Minus strokeWidth={2.6} />
					</button>
				)}
				<p style={{ "--fill": active ? rest / total : total / 300 }}>
					<b>{active ? rest : total}</b>
					<span>{t("sec")}</span>
				</p>
				{active ? null : (
					<button type="button" className="hm-ph-soft" aria-label={t("more", { what: t("rest") })} disabled={total >= 300} onClick={() => setTotal(total + 5)}>
						<Plus strokeWidth={2.6} />
					</button>
				)}
				<button
					type="button"
					className={`hm-ph-go ${running ? "hm-ph-soft" : "hm-ph-brand"}`}
					onClick={() => (active ? setPaused(!paused) : setRest(total))}
				>
					{running ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
					{running ? t("pause") : active ? t("resume") : t("start")}
				</button>
			</div>

			<div className="hm-ph-card hm-ph-sets">
				<p>
					<b>{t("set")}</b>
					<b>
						{t("weight")} <span>({t("kg")})</span>
					</b>
					<b>{t("reps")}</b>
					<b>{t("done")}</b>
				</p>
				{/* The tab bar covers the rest, as on the phone. */}
				{sets[at].slice(0, 2).map((s, i) => (
					<div key={i} className={s.done ? "is-done" : undefined}>
						<i>{i + 1}</i>
						<Stepper value={s.kg} step={1} label={`${t("weight")} ${i + 1}`} t={t} onChange={kg => change(i, { kg })} />
						<Stepper value={s.reps} step={1} label={`${t("reps")} ${i + 1}`} t={t} onChange={reps => change(i, { reps })} />
						<button
							type="button"
							className={s.done ? "hm-ph-brand" : "hm-ph-soft"}
							aria-pressed={s.done}
							aria-label={t("tick", { n: i + 1 })}
							onClick={() => change(i, { done: !s.done })}
						>
							<Check strokeWidth={3.2} />
						</button>
					</div>
				))}
			</div>

			<ul className="hm-ph-card hm-ph-tabs">
				{TABS.map((Icon, i) => (
					<li key={i} className={i === 0 ? "is-on" : undefined}>
						<i className={i === 2 ? "hm-ph-brand" : i === 0 ? undefined : "hm-ph-soft"}>
							<Icon />
						</i>
						{i === 2 ? null : t.raw("tabs")[i > 2 ? i - 1 : i]}
					</li>
				))}
			</ul>
		</Frame>
	);
}

const TICKS = Array.from({ length: 48 }, (_, i) => i * 7.5);

/** The sign-in screen's second step, where the client first meets the coach's name and logo. */
export function SignInPhone({ name }) {
	const t = useTranslations("home.page.phone.signIn");
	const rtl = useLocale() === "ar";
	const Forward = rtl ? ArrowLeft : ArrowRight;
	return (
		<Frame className="hm-ph-in" light>
			<svg className="hm-ph-plate" viewBox="0 0 200 200" aria-hidden="true">
				<circle cx="100" cy="100" r="97" strokeWidth="3" />
				<circle cx="100" cy="100" r="84" />
				<circle cx="100" cy="100" r="30" />
				<circle cx="100" cy="100" r="13" strokeWidth="3" />
				{[0, 120, 240].map(a => (
					<rect key={a} x="87" y="30" width="26" height="30" rx="13" transform={`rotate(${a} 100 100)`} />
				))}
			</svg>
			<p className="hm-ph-lang" dir="ltr">
				<span className={rtl ? undefined : "is-on"}>EN</span>
				<span className={rtl ? "is-on" : undefined}>عربي</span>
			</p>
			<div className="hm-ph-emblem">
				<svg viewBox="0 0 128 128" aria-hidden="true">
					<circle cx="64" cy="64" r="62" />
					{TICKS.map(a => (
						<line key={a} x1="64" y1="7" x2="64" y2={a % 30 ? 12 : 15} strokeWidth={a % 30 ? 1.3 : 2.2} opacity={a % 30 ? 0.5 : 0.9} transform={`rotate(${a} 64 64)`} />
					))}
				</svg>
				<span>
					<Logo name={name} />
				</span>
			</div>
			<p className="hm-ph-hello">
				<b>
					<bdi>{name || "So7baFit"}</bdi>
				</b>
				<span>{t("tagline")}</span>
			</p>
			<div className="hm-ph-sheet">
				<p className="hm-ph-stepno">
					<i />
					<i />
					{t("step")}
				</p>
				<b className="hm-ph-sheet__title">{t("title")}</b>
				<span className="hm-ph-sheet__lead">{t("lead")}</span>
				<p className="hm-ph-mail hm-ph-soft">
					<i>
						<Mail />
					</i>
					<bdi dir="ltr">salim@example.com</bdi>
					<span>
						<PencilLine /> {t("change")}
					</span>
				</p>
				<b className="hm-ph-sheet__label">{t("password")}</b>
				<p className="hm-ph-pass">
					<Lock />
					<span>••••••••</span>
					<i className="hm-ph-soft">
						<Eye />
					</i>
				</p>
				<span className="hm-ph-sheet__link">{t("forgot")}</span>
				<p className="hm-ph-brand hm-ph-enter">
					{t("enter")} <Forward strokeWidth={2.4} />
				</p>
				<p className="hm-ph-help">
					{t("none")} <b>{t("contact")}</b>
				</p>
				<p>{t("legal")}</p>
			</div>
		</Frame>
	);
}

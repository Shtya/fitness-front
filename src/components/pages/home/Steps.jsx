"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Laptop, Smartphone } from "lucide-react";
import Heading from "./Heading";
import { reducedMotion } from "./motion";

/**
 * How the system works, following one client. Every line has a real screen, cut from the same
 * recordings as the coach's film (demo data): public/film/steps/<shot>.webp. `mob` are the
 * client's phone, the rest the coach's site. Same order as messages `steps.list`.
 */
const STEPS = [
	{ look: "", shots: ["form-build", "form-fill", "form-read"] },
	{ look: "is-chalk", shots: ["plan-pick", "plan-day", "plan-meal"] },
	{ look: "is-ink", shots: ["add-account", "add-plans", "add-send"] },
	{ look: "", shots: ["day-sets", "day-meals", "day-file", "day-edit", "day-note"] },
	{ look: "is-chalk", shots: ["rep-when", "rep-send", "rep-reply", "rep-late"] },
	{ look: "is-lime", shots: ["pay-plans", "pay-save", "pay-list"] },
	{ look: "is-ink", shots: ["wa-link", "wa-reply", "wa-assign"] },
];
const MOB = new Set(["form-fill", "day-sets", "day-meals", "day-note", "rep-send"]);
// Phones show part of a wide screen: where to look, when it is not its right-hand side.
const LOOK = { "day-edit": "15%", "pay-save": "70%", "add-send": "95%", "wa-reply": "30%", "wa-assign": "24%" };
const HOLD = "5s";

function Step({ step, i, on, names, onJump, t }) {
	const { shots, look } = STEPS[i];
	const [at, setAt] = useState(0);
	// Walks through its screens until somebody picks one.
	const [auto, setAuto] = useState(true);
	const mob = MOB.has(shots[at]);
	const screens = kind =>
		shots.map((shot, j) =>
			MOB.has(shot) === kind ? (
				<img key={shot} src={`/film/steps/${shot}.webp`} alt={j === at ? step.points[j][0] : ""} loading="lazy" decoding="async" className={j === at ? "is-on" : undefined} style={{ "--at": LOOK[shot] }} />
			) : null,
		);

	return (
		<li className={`hm-step ${look}`}>
			<div className="hm-step__in">
				<div className="hm-wrap">
					<nav className="hm-step__tabs" aria-label={t("steps.nav")}>
						{names.map((name, j) => (
							<button key={name} type="button" aria-current={j === i ? "step" : undefined} onClick={() => onJump(j)}>
								{name}
							</button>
						))}
					</nav>
					<div>
						<p className="hm-step__name">{step.name}</p>
						<h3>{step.title}</h3>
						{step.note ? <p className="hm-small">{step.note}</p> : null}
					</div>
					<div className="hm-step__stage">
						<div className={`hm-step__web${mob ? "" : " is-on"}`}>{screens(false)}</div>
						{shots.some(shot => MOB.has(shot)) ? <div className={`hm-step__mob${mob ? " is-on" : ""}`}>{screens(true)}</div> : null}
					</div>
					<ol className="hm-step__points" style={{ "--hold": HOLD }}>
						{step.points.map(([title, text], j) => {
							const Icon = MOB.has(shots[j]) ? Smartphone : Laptop;
							return (
								<li key={title}>
									<button
										type="button"
										aria-pressed={j === at}
										className={on && auto && j === at ? "is-running" : undefined}
										onAnimationEnd={() => setAt((at + 1) % shots.length)}
										onClick={() => {
											setAuto(false);
											setAt(j);
										}}
									>
										<b>{title}</b>
										<i>
											<Icon size={15} aria-hidden="true" />
											{t(MOB.has(shots[j]) ? "steps.client" : "steps.coach")}
										</i>
										<span>{text}</span>
									</button>
								</li>
							);
						})}
					</ol>
				</div>
			</div>
		</li>
	);
}

export default function Steps() {
	const t = useTranslations("home.page");
	const root = useRef(null);
	const list = useRef(null);
	const [now, setNow] = useState(-1);
	const steps = t.raw("steps.list");
	const names = steps.map(step => step.name);

	// The step being read is the last one that has come far enough up: earlier ones may still
	// be on screen, pinned underneath it.
	useEffect(() => {
		let frame = 0;
		const read = () => {
			frame = 0;
			const line = window.innerHeight * 0.55;
			const tops = [...list.current.children].map(panel => panel.getBoundingClientRect().top);
			setNow(list.current.getBoundingClientRect().bottom < line ? -1 : tops.findLastIndex(top => top < line));
		};
		const onScroll = () => {
			if (!frame) frame = requestAnimationFrame(read);
		};
		read();
		window.addEventListener("scroll", onScroll, { passive: true });
		return () => {
			window.removeEventListener("scroll", onScroll);
			cancelAnimationFrame(frame);
		};
	}, []);

	// Panels are pinned, so their place comes from the list and the heights before them.
	const jump = to => {
		const panels = [...list.current.children].slice(0, to);
		const top = list.current.getBoundingClientRect().top + window.scrollY + panels.reduce((sum, panel) => sum + panel.offsetHeight, 0);
		window.scrollTo({ top, behavior: reducedMotion() ? "auto" : "smooth" });
	};

	useEffect(() => {
		gsap.registerPlugin(ScrollTrigger);
		const media = gsap.matchMedia(root);
		// Steps pile up like cards: the one underneath sinks back as the next covers it.
		media.add("(min-width: 960px) and (min-height: 680px) and (prefers-reduced-motion: no-preference)", self => {
			const panels = self.selector(".hm-step");
			panels.slice(0, -1).forEach((panel, i) => {
				gsap.to(panel.firstElementChild, {
					scale: 0.92,
					ease: "none",
					scrollTrigger: { trigger: panels[i + 1], start: "top bottom", end: "top top", scrub: true },
				});
			});
		});
		// Friday opens from a small block to the whole screen.
		media.add("(prefers-reduced-motion: no-preference)", () => {
			gsap.fromTo(
				".hm-friday__field",
				{ clipPath: "inset(34% 32% 34% 32% round 28px)" },
				{
					clipPath: "inset(0% 0% 0% 0% round 0px)",
					ease: "none",
					scrollTrigger: { trigger: ".hm-friday", start: "top 70%", end: "top top", scrub: 0.4 },
				},
			);
			gsap.fromTo(
				".hm-friday__name",
				{ scale: 0.3 },
				{ scale: 1, ease: "none", scrollTrigger: { trigger: ".hm-friday", start: "top 70%", end: "top top", scrub: 0.4 } },
			);
		});
		const refresh = () => ScrollTrigger.refresh();
		document.fonts?.ready.then(refresh);
		return () => media.revert();
	}, []);

	return (
		<section id="steps-section" ref={root} aria-labelledby="steps-title">
			<div className="hm-wrap hm-steps__head">
				<Heading id="steps-title">{t("steps.title")}</Heading>
				<p className="hm-lead">{t("steps.lead")}</p>
			</div>
			<ol ref={list}>
				{steps.map((step, i) => (
					<Step key={step.name} step={step} i={i} on={i === now} names={names} onJump={jump} t={t} />
				))}
			</ol>
			<div className="hm-friday">
				<div className="hm-friday__field">
					<p className="hm-friday__name">{t("friday.day")}</p>
					<p className="hm-friday__say">
						{t("friday.title")} <span>{t("friday.text")}</span>
					</p>
				</div>
			</div>
		</section>
	);
}

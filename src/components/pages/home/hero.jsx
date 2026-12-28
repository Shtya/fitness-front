"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import gsap from "gsap";
import { Check, FileText, Images, Play, RotateCcw, Scale } from "lucide-react";
import Phone from "./Phone";
import { reducedMotion, useTilt } from "./motion";

/**
 * Friday gets buried under the week's messages, then each one flies to its own day and the
 * headline springs back. The server renders the sorted state, so that is what shows without
 * JavaScript or with reduced motion.
 */

// Where each message lands on the headline: inline-start %, top %, tilt. m*: phone.
const MESS = [
	{ x: 3, y: 4, r: -6, mx: 0, my: 2, kind: "text" },
	{ x: 27, y: 30, r: 5, mx: 30, my: 14, kind: "file" },
	{ x: 60, y: 2, r: -4, mx: 52, my: -4, kind: "text" },
	{ x: 72, y: 56, r: 7, mx: 34, my: 44, kind: "text" },
	{ x: 8, y: 58, r: 4, mx: -2, my: 32, kind: "voice" },
	{ x: 47, y: 16, r: -9, mx: 60, my: 30, kind: "text" },
	{ x: 45, y: 66, r: -5, mx: 4, my: 62, kind: "text" },
	{ x: 24, y: 80, r: 6, mx: 40, my: 78, kind: "photo" },
	{ x: 80, y: 24, r: -7, mx: 2, my: 88, kind: "weight" },
];
const ICONS = { file: FileText, photo: Images, weight: Scale, voice: Play };
const WAVE = [5, 9, 14, 8, 17, 12, 6, 15, 10, 18, 7, 12, 5];

function Message({ kind, text }) {
	const Icon = ICONS[kind];
	return (
		<>
			{Icon ? (
				<i className={`is-${kind}`}>
					<Icon size={18} strokeWidth={2.4} aria-hidden="true" />
				</i>
			) : null}
			{kind === "voice" ? (
				<svg width="66" height="20" aria-hidden="true">
					{WAVE.map((h, i) => (
						<rect key={i} x={i * 5} y={10 - h / 2} width="2.5" height={h} rx="1.25" fill="currentColor" />
					))}
				</svg>
			) : null}
			<bdi>{kind === "voice" ? text.match(/[\d:]+$/)[0] : text}</bdi>
		</>
	);
}

export default function Hero() {
	const t = useTranslations("home.page");
	const root = useRef(null);
	const play = useRef(() => {});
	const tilt = useTilt(8);
	const [first, second] = t.raw("hero.title");
	const days = t.raw("hero.days");
	const messages = days.flatMap(({ items }, day) => items.map(text => ({ text, day })));

	useEffect(() => {
		let timeline;
		const context = gsap.context(self => {
			const chips = self.selector(".hm-msg");
			const cells = self.selector(".hm-days li");
			const title = self.selector(".hm-hero__title");
			const card = self.selector(".hm-hero__card");

			play.current = () => {
				timeline?.kill();
				gsap.set(chips, { clearProps: "transform,opacity,visibility" });
				const targets = chips.map(chip => {
					const a = chip.getBoundingClientRect();
					const b = cells[chip.dataset.day].getBoundingClientRect();
					return { x: b.left + b.width / 2 - a.left - a.width / 2, y: b.top + b.height / 2 - a.top - a.height / 2 };
				});
				cells.forEach(cell => cell.classList.remove("is-done"));
				gsap.set(card, { autoAlpha: 0, scale: 0.6 });

				timeline = gsap.timeline({ delay: 0.35 });
				timeline.to(title, { scale: 0.93, duration: 1, ease: "power2.out" }, 0);
				chips.forEach((chip, i) => {
					const last = i === chips.length - 1 || chips[i + 1].dataset.day !== chip.dataset.day;
					const at = 1.8 + i * 0.12;
					timeline
						.fromTo(
							chip,
							{ autoAlpha: 0, scale: 0.3, y: 60, rotation: MESS[i].r * 4 },
							{ autoAlpha: 1, scale: 1, y: 0, rotation: MESS[i].r, duration: 0.55, ease: "back.out(1.9)" },
							i * 0.11,
						)
						.to(chip, { x: targets[i].x, duration: 0.7, ease: "power1.inOut" }, at)
						.to(chip, { y: targets[i].y, duration: 0.7, ease: "back.in(1.3)" }, at)
						.to(chip, { scale: 0.35, rotation: 0, duration: 0.7, ease: "power2.in" }, at)
						.to(chip, { autoAlpha: 0, duration: 0.12 }, at + 0.62);
					if (last) timeline.call(() => cells[chip.dataset.day].classList.add("is-done"), null, at + 0.68);
				});
				timeline
					.to(title, { scale: 1, duration: 1.3, ease: "elastic.out(1, 0.45)" }, 2.5)
					.to(card, { autoAlpha: 1, scale: 1, duration: 0.6, ease: "back.out(2)" }, 3.5);
			};
			if (!reducedMotion()) play.current();
		}, root);
		return () => {
			timeline?.kill();
			context.revert();
		};
	}, []);

	let n = -1;
	return (
		<section id="hero" ref={root} className="hm-hero" aria-labelledby="hero-title">
			<div className="hm-hero__head">
				<h1 id="hero-title" className="hm-hero__title">
					<span>{first}</span> <span>{second}</span>
				</h1>
				<div className="hm-hero__mess" aria-hidden="true">
					{messages.map(({ text, day }) => {
						const m = MESS[(n += 1)];
						return (
							<span
								key={text}
								className="hm-msg"
								data-day={day}
								style={{ "--x": `${m.x}%`, "--y": `${m.y}%`, "--mx": `${m.mx}%`, "--my": `${m.my}%` }}
							>
								<Message kind={m.kind} text={text} />
							</span>
						);
					})}
				</div>
			</div>

			<div className="hm-hero__body">
				<div className="hm-hero__say">
					<p>{t("hero.lead")}</p>
					<div className="hm-hero__act">
						<a href="#contact-section" className="hm-btn">
							{t("cta")}
						</a>
						<a href="#week-section" className="hm-textlink">
							{t("hero.more")}
						</a>
					</div>
				</div>
				<div className="hm-hero__stage" aria-hidden="true" inert>
					<div ref={tilt} className="hm-tilt">
						<Phone name={t("app.nameDefault")} />
					</div>
					<p className="hm-hero__card">
						<b>{t.raw("hero.card")[1]}</b>
						{t.raw("hero.card")[0]}
					</p>
				</div>
			</div>

			<div className="hm-hero__foot">
				<ol className="hm-days" aria-label={t("hero.weekLabel")}>
					{days.map(({ day, job }) => (
						<li key={day} className="is-done">
							<b>{day}</b>
							<span>{job}</span>
							<i>
								<Check size={16} strokeWidth={3.5} aria-hidden="true" />
							</i>
						</li>
					))}
				</ol>
				<button type="button" className="hm-hero__replay" onClick={() => play.current()}>
					<RotateCcw size={18} aria-hidden="true" />
					{t("hero.replay")}
				</button>
			</div>
		</section>
	);
}

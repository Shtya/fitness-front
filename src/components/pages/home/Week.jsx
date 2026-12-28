"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowLeftRight, Check, Minus, Plus } from "lucide-react";
import Heading from "./Heading";
import { clock } from "./Phone";
import { useRoll, useSeen } from "./motion";

/* One working example per day. `state` is "is-wait" then "is-in" as the day comes into view. */

function FormArt({ a, state }) {
	return (
		<dl className={`hm-art hm-art--form ${state}`}>
			<div className="hm-art__title">{a.title}</div>
			{a.rows.map(([q, v], i) => (
				<div key={q} style={{ "--i": i }}>
					<dt>{q}</dt>
					<dd>{v}</dd>
				</div>
			))}
		</dl>
	);
}

function MealArt({ a, state }) {
	const [grams, setGrams] = useState(200);
	const shown = state === "is-wait" ? 0 : grams;
	const kcal = useRoll(shown * 1.65, 700);
	const protein = useRoll(shown * 0.31, 700);
	return (
		<div className={`hm-art hm-art--meal ${state}`}>
			<div className="hm-art__title">{a.title}</div>
			<div className="hm-meal__input">
				<button type="button" aria-label={a.less} disabled={grams <= 50} onClick={() => setGrams(g => g - 50)}>
					<Minus size={20} strokeWidth={3} aria-hidden="true" />
				</button>
				<p aria-live="polite">
					<b>
						{grams} {a.gram}
					</b>{" "}
					{a.food}
				</p>
				<button type="button" aria-label={a.more} disabled={grams >= 400} onClick={() => setGrams(g => g + 50)}>
					<Plus size={20} strokeWidth={3} aria-hidden="true" />
				</button>
			</div>
			<p className="hm-meal__sum">
				<span>
					<b>{kcal}</b> {a.kcal}
				</span>
				<span>
					<b>{protein}</b> {a.protein}
				</span>
			</p>
			<ul>
				{a.ex.map(([name, sets, rest], i) => (
					<li key={name} style={{ "--i": i + 3 }}>
						<span>{name}</span>
						<bdi dir="ltr">{sets}</bdi>
						<span>{rest}</span>
					</li>
				))}
			</ul>
		</div>
	);
}

function SetsArt({ a, state }) {
	const [left, setLeft] = useState(47);
	useEffect(() => {
		if (state !== "is-in") return undefined;
		const id = setInterval(() => setLeft(s => (s > 0 ? s - 1 : 90)), 1000);
		return () => clearInterval(id);
	}, [state]);
	return (
		<div className={`hm-art hm-art--sets ${state}`}>
			<table>
				<caption>{a.title}</caption>
				<thead>
					<tr>
						{a.head.map(h => (
							<th key={h} scope="col">
								{h}
							</th>
						))}
						<td />
					</tr>
				</thead>
				<tbody>
					{a.rows.map((row, i) => (
						<tr key={row[0]} style={{ "--i": i }}>
							{row.map((cell, j) => (
								<td key={j}>{cell}</td>
							))}
							<td>
								<i>
									<Check size={18} strokeWidth={3.5} aria-hidden="true" />
								</i>
							</td>
						</tr>
					))}
				</tbody>
			</table>
			<p className="hm-art__rest" style={{ "--p": left / 90 }}>
				<span>{a.rest}</span>
				<b>{clock(left)}</b>
			</p>
		</div>
	);
}

function ChatArt({ a, state }) {
	const [owner, setOwner] = useState([0, 1]);
	return (
		<ul className={`hm-art hm-art--chat ${state}`}>
			{a.list.map((m, i) => (
				<li key={m.who} style={{ "--i": i }}>
					<p>
						<b>{m.who}</b>
						{m.text}
					</p>
					<button
						key={owner[i]}
						type="button"
						aria-label={`${a.swap}: ${a.people[owner[i]]}`}
						onClick={() => setOwner(o => o.map((v, j) => (j === i ? 1 - v : v)))}
					>
						{a.people[owner[i]]}
						<ArrowLeftRight size={15} aria-hidden="true" />
					</button>
				</li>
			))}
		</ul>
	);
}

function RenewRow({ row: [who, days, unit], a, i }) {
	const [paid, setPaid] = useState(false);
	const left = useRoll(paid ? days + 30 : days, 900);
	const soon = days < 7 && !paid;
	return (
		<li className={soon ? "is-soon" : undefined} style={{ "--i": i, "--left": Math.min(1, left / 34) }}>
			<b>{who}</b>
			<span>
				<strong>{left}</strong> {paid ? a.day : unit}
			</span>
			<i aria-hidden="true" />
			{days < 7 ? (
				<button type="button" onClick={() => setPaid(!paid)} aria-pressed={paid}>
					{paid ? (
						<>
							<Check size={18} strokeWidth={3} aria-hidden="true" /> {a.paid}
						</>
					) : (
						a.pay
					)}
				</button>
			) : null}
		</li>
	);
}

function RenewArt({ a, state }) {
	return (
		<ul className={`hm-art hm-art--renew ${state}`}>
			{a.rows.map((row, i) => (
				<RenewRow key={row[0]} row={row} a={a} i={i} />
			))}
		</ul>
	);
}

const REPORTS = [...Array(17).fill("sent"), ...Array(4).fill("waiting"), "late"];

function ReportArt({ a, state }) {
	return (
		<div className={`hm-art hm-art--report ${state}`} role="img" aria-label={a.label}>
			<div>
				{REPORTS.map((kind, i) => (
					<i key={i} className={`is-${kind}`} style={{ "--i": i }} />
				))}
			</div>
			<p>
				{[["sent", 17], ["waiting", 4], ["late", 1]].map(([kind, count]) => (
					<span key={kind}>
						<i className={`is-${kind}`} />
						<b>{count}</b> {a[kind]}
					</span>
				))}
			</p>
		</div>
	);
}

const DAYS = [
	{ art: "form", Art: FormArt, look: "" },
	{ art: "meal", Art: MealArt, look: "is-chalk" },
	{ art: "sets", Art: SetsArt, look: "is-ink" },
	{ art: "chat", Art: ChatArt, look: "" },
	{ art: "renew", Art: RenewArt, look: "is-lime" },
	{ art: "report", Art: ReportArt, look: "is-ink" },
];

function Day({ d, i, names, t }) {
	const { art, Art, look } = DAYS[i];
	const [ref, state] = useSeen(0.4);
	return (
		<li ref={ref} className={`hm-day ${look} ${state}`}>
			<div className="hm-day__in">
				<div className="hm-wrap">
					<p className="hm-day__tabs" aria-hidden="true">
						{names.map((name, j) => (
							<span key={name} className={j === i ? "is-on" : undefined}>
								{name}
							</span>
						))}
					</p>
					<div className="hm-day__say">
						<p className="hm-day__name">{d.day}</p>
						<h3>{d.title}</h3>
						<p>{d.text}</p>
						{d.note ? <p className="hm-small">{d.note}</p> : null}
					</div>
					<Art a={t.raw(`week.art.${art}`)} state={state} />
				</div>
			</div>
		</li>
	);
}

export default function Week() {
	const t = useTranslations("home.page");
	const root = useRef(null);
	const days = t.raw("week.days");
	const names = [...days.map(d => d.day), t("friday.day")];

	useEffect(() => {
		gsap.registerPlugin(ScrollTrigger);
		const media = gsap.matchMedia(root);
		// Days pile up like cards: the one underneath sinks back as the next covers it.
		media.add("(min-width: 960px) and (min-height: 680px) and (prefers-reduced-motion: no-preference)", self => {
			const panels = self.selector(".hm-day");
			panels.slice(0, -1).forEach((panel, i) => {
				gsap.to(panel.firstElementChild, {
					scale: 0.92,
					ease: "none",
					scrollTrigger: { trigger: panels[i + 1], start: "top bottom", end: "top top+=68", scrub: true },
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
		<section id="week-section" ref={root} className="hm-week" aria-labelledby="week-title">
			<div className="hm-wrap hm-week__head">
				<Heading id="week-title">{t("week.title")}</Heading>
				<p className="hm-small">{t("example")}</p>
			</div>
			<ol>
				{days.map((d, i) => (
					<Day key={d.day} d={d} i={i} names={names} t={t} />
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

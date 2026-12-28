"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ClipboardList, Dumbbell, MessageCircle, Utensils } from "lucide-react";

const TAB_ICONS = [Dumbbell, Utensils, MessageCircle, ClipboardList];
const ROWS = [["60", "10"], ["60", "10"], ["62.5", "8"]];
const REST = 90;

export const clock = seconds => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/** The client's workout screen. Ticking a set starts the rest timer, as in the app. */
export default function Phone({ name }) {
	const t = useTranslations("home.page.app");
	const [done, setDone] = useState([true, true, false]);
	const [rest, setRest] = useState(0);
	const running = rest > 0;

	useEffect(() => {
		if (!running) return undefined;
		const id = setInterval(() => setRest(s => Math.max(0, s - 1)), 1000);
		return () => clearInterval(id);
	}, [running]);

	const toggle = i => {
		setRest(done[i] ? 0 : REST);
		setDone(done.map((v, j) => (j === i ? !v : v)));
	};

	return (
		<div className="hm-phone">
			<div className="hm-phone__bar">
				<bdi>{name}</bdi>
				<span>{t("today")}</span>
			</div>
			<div className="hm-phone__ex">
				<img src="/uploads/exercises/00431101-Barbell-Full-Squat_Thighs_small.png" alt="" width="256" height="256" />
				<p>
					<b>{t("exercise")}</b>
					<span>{t("detail")}</span>
				</p>
			</div>
			<div className="hm-phone__sets">
				<p>
					{t.raw("head").map(h => (
						<span key={h}>{h}</span>
					))}
				</p>
				{ROWS.map(([kg, reps], i) => (
					<button key={i} type="button" aria-pressed={done[i]} aria-label={t("set", { n: i + 1 })} onClick={() => toggle(i)}>
						<span>{i + 1}</span>
						<b>{kg}</b>
						<b>{reps}</b>
						<i>
							<Check size={16} strokeWidth={3.5} aria-hidden="true" />
						</i>
					</button>
				))}
			</div>
			<div className={`hm-phone__rest${running ? " is-on" : ""}`} style={{ "--p": rest / REST }}>
				<span>{t("rest")}</span>
				<b>{clock(rest || REST)}</b>
			</div>
			<p className="hm-phone__note">
				<b>
					{t("noteFrom")} <bdi>{name}</bdi>
				</b>
				{t("note")}
			</p>
			<ul className="hm-phone__tabs">
				{t.raw("tabs").map((label, i) => {
					const Icon = TAB_ICONS[i];
					return (
						<li key={label} className={i === 0 ? "is-on" : undefined}>
							<Icon size={20} aria-hidden="true" />
							{label}
						</li>
					);
				})}
			</ul>
		</div>
	);
}

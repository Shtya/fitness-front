"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CLIENTS_EVENT } from "./clients";
import Heading from "./Heading";
import { useRoll } from "./motion";

/**
 * Coach price list, in EGP. Plans differ by how many active clients a coach has.
 * Quarterly is 3 months less ~7%; yearly is 10 months for 12.
 */
const PLANS = [
	{ id: "starter", name: "Starter", clients: 15, price: { month: 750, quarter: 2100, year: 7500 } },
	{ id: "pro", name: "Pro", clients: 40, price: { month: 1500, quarter: 4200, year: 15000 } },
	{ id: "elite", name: "Elite", clients: 100, price: { month: 2800, quarter: 7800, year: 28000 } },
];
const MONTHS = { month: 1, quarter: 3, year: 12 };
const money = value => new Intl.NumberFormat("en-US").format(Math.round(value));

export default function Pricing() {
	const t = useTranslations("home.page.price");
	const page = useTranslations("home.page");
	const [count, setCount] = useState(22);
	const [cycle, setCycle] = useState("month");

	const monthly = plan => plan.price[cycle] / MONTHS[cycle];
	const fit = PLANS.find(plan => count <= plan.clients);
	const total = fit.price[cycle];
	const shownPrice = useRoll(monthly(fit));
	const saved = fit.price.month * MONTHS[cycle] - total;

	const pick = value => {
		setCount(value);
		window.dispatchEvent(new CustomEvent(CLIENTS_EVENT, { detail: value }));
	};

	return (
		<section id="pricing-section" className="hm-price" aria-labelledby="price-title">
			<div className="hm-wrap">
				<div className="hm-price__ask">
					<div>
						<Heading id="price-title">{t("title")}</Heading>
						<p className="hm-lead">{t("lead")}</p>
					</div>
					<output htmlFor="price-count" className="hm-price__count">
						<b>{count}</b> {t("unit")}
					</output>
					<input
						id="price-count"
						type="range"
						min="1"
						max="100"
						value={count}
						aria-label={t("slider")}
						onChange={e => pick(Number(e.target.value))}
						style={{ "--at": (count - 1) / 99 }}
					/>
					<div className="hm-price__answer" aria-live="polite">
						<p>
							{t("fits")} <strong>{fit.name}</strong>
						</p>
						<p className="hm-price__sum">
							<b>{money(shownPrice)}</b> {t("currency")} {t("perMonth")}
						</p>
						<p>{t("perClient", { amount: money(monthly(fit) / count) })}</p>
						<p className="hm-small">{t(`billed.${cycle}`, { total: money(total), saved: money(saved) })}</p>
					</div>
					<div className="hm-price__act">
						<fieldset className="hm-cycle">
							<legend className="sr-only">{t("cycleLabel")}</legend>
							{Object.keys(MONTHS).map(id => (
								<label key={id}>
									<input type="radio" name="cycle" checked={cycle === id} onChange={() => setCycle(id)} />
									<span>{t(`cycles.${id}`)}</span>
								</label>
							))}
						</fieldset>
						<a href="#contact-section" className="hm-btn">
							{page("cta")}
						</a>
					</div>
				</div>

				<div className="hm-plans" style={{ "--fit": PLANS.indexOf(fit) }}>
					{PLANS.map(plan => (
						<article key={plan.id} className={plan === fit ? "is-fit" : undefined}>
							<h3>{plan.name}</h3>
							<p className="hm-plans__cap">{t("upTo", { count: plan.clients })}</p>
							<p className="hm-plans__price">
								<b>{money(monthly(plan))}</b> {t("currency")} {t("perMonth")}
							</p>
							<ul>
								{t.raw(`plans.${plan.id}`).map(feature => (
									<li key={feature}>{feature}</li>
								))}
							</ul>
						</article>
					))}
				</div>

				<dl className="hm-extras">
					{t.raw("extras").map(([title, text]) => (
						<div key={title}>
							<dt>{title}</dt>
							<dd>{text}</dd>
						</div>
					))}
				</dl>
			</div>
		</section>
	);
}

"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { CLIENTS_EVENT } from "./clients";
import Heading from "./Heading";
import { useRoll } from "./motion";
import { MONTHS, PLANS, money } from "./plans";

/** The usual price, crossed out. Said in words for screen readers. */
function Was({ amount, label }) {
	return (
		<del>
			<span className="sr-only">{label} </span>
			{money(amount)}
		</del>
	);
}

export default function Pricing() {
	const t = useTranslations("home.page.price");
	const page = useTranslations("home.page");
	/* Opens on a full Starter plan: the lowest price, and the lowest cost per client. */
	const [count, setCount] = useState(PLANS[0].clients);
	const [cycle, setCycle] = useState("month");

	const now = plan => (plan.offer || plan.price)[cycle];
	const monthly = plan => now(plan) / MONTHS[cycle];
	const usual = plan => plan.price[cycle] / MONTHS[cycle];
	const fit = PLANS.find(plan => count <= plan.clients);
	const total = now(fit);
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
							{t("fits")} <strong>{fit.name}</strong> {fit.offer ? <span className="hm-offer">{t(`offer.${cycle}`)}</span> : null}
						</p>
						<p className="hm-price__sum">
							<b>{money(shownPrice)}</b> {fit.offer ? <Was amount={usual(fit)} label={t("insteadOf")} /> : null} {t("currency")} {t("perMonth")}
						</p>
						<p className="hm-price__each">{t("perClient", { amount: money(monthly(fit) / count) })}</p>
						<p className="hm-small">
							{fit.offer
								? t(`offerBilled.${cycle}`, { total: money(total), after: money(fit.price[cycle]) })
								: t(`billed.${cycle}`, { total: money(total), saved: money(saved) })}
						</p>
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
							<h3>
								{plan.name} {plan.offer ? <span className="hm-offer">{t(`offer.${cycle}`)}</span> : null}
							</h3>
							<p className="hm-plans__cap">{t("upTo", { count: plan.clients })}</p>
							<p className="hm-plans__price">
								<b>{money(monthly(plan))}</b> {plan.offer ? <Was amount={usual(plan)} label={t("insteadOf")} /> : null} {t("currency")} {t("perMonth")}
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

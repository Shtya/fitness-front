"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { Check, MessageCircle, PauseCircle, Rocket, Users } from "lucide-react";
import { SectionHead, Tabs } from "./ui";

/**
 * Coach price list, in EGP. Plans differ by how many active clients a coach has.
 * Quarterly is 3 months less ~7%; yearly is 10 months for 12.
 */
const PLANS = [
	{ id: "starter", clients: 15, price: { month: 750, quarter: 2100, year: 7500 }, features: 5 },
	{ id: "pro", clients: 40, price: { month: 1500, quarter: 4200, year: 15000 }, features: 6, featured: true },
	{ id: "elite", clients: 100, price: { month: 2800, quarter: 7800, year: 28000 }, features: 5 },
];
const MONTHS = { month: 1, quarter: 3, year: 12 };
const EXTRAS = [
	{ id: "whatsapp", icon: MessageCircle },
	{ id: "setup", icon: Rocket },
	{ id: "pause", icon: PauseCircle },
	{ id: "more", icon: Users },
];

export default function Pricing() {
	const t = useTranslations("home.priceList");
	const locale = useLocale();
	const reduced = useReducedMotion();
	const [cycle, setCycle] = useState("month");
	const money = value => new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-US").format(Math.round(value));

	return (
		<section id="pricing-section" aria-labelledby="pricing-heading" className="hm-section hm-section--chalk">
			<div className="hm-container">
				<SectionHead
					id="pricing-heading"
					eyebrow={t("eyebrow")}
					title={t("title")}
					lead={t("lead")}
					aside={
						<Tabs
							group="price-cycle"
							label={t("cycleLabel")}
							value={cycle}
							onChange={setCycle}
							items={["month", "quarter", "year"].map(id => ({ id, label: t(`cycles.${id}`) }))}
						/>
					}
				/>

				<div id="price-cycle-panel" role="tabpanel" aria-labelledby={`price-cycle-tab-${cycle}`} className="hm-price__grid">
					{PLANS.map((plan, index) => {
						const total = plan.price[cycle];
						const perMonth = total / MONTHS[cycle];
						const saved = plan.price.month * MONTHS[cycle] - total;
						return (
							<motion.article
								key={plan.id}
								className={`hm-price__card${plan.featured ? " is-featured" : ""}`}
								initial={reduced ? false : { opacity: 0, y: 28 }}
								whileInView={{ opacity: 1, y: 0 }}
								viewport={{ once: true, margin: "0px 0px -10% 0px" }}
								transition={{ duration: 0.6, delay: reduced ? 0 : index * 0.08, ease: [0.2, 0.8, 0.2, 1] }}
								aria-labelledby={`plan-${plan.id}`}
							>
								{plan.featured ? <span className="hm-price__badge">{t("popular")}</span> : null}
								<header>
									<h3 id={`plan-${plan.id}`} className="hm-h3">
										{t(`plans.${plan.id}.name`)}
									</h3>
									<p className="hm-body mt-2">{t(`plans.${plan.id}.tagline`)}</p>
								</header>

								<div className="hm-price__amount">
									<span className="hm-price__value">{money(perMonth)}</span>
									<span className="hm-price__unit">
										{t("currency")}
										<br />
										{t("perMonth")}
									</span>
								</div>
								<p className="hm-price__billed">
									{cycle === "month"
										? t("billedMonthly")
										: t("billedTotal", { total: money(total), cycle: t(`billedEvery.${cycle}`) })}
									{saved > 0 ? <span className="hm-price__save">{t("save", { amount: money(saved) })}</span> : null}
								</p>

								<p className="hm-price__clients">
									<Users size={16} aria-hidden="true" />
									{t("clients", { count: money(plan.clients) })}
								</p>

								<ul className="hm-price__features">
									{Array.from({ length: plan.features }, (_, i) => (
										<li key={i}>
											<Check size={16} strokeWidth={2.5} aria-hidden="true" />
											<span>{t(`plans.${plan.id}.features.${i}`)}</span>
										</li>
									))}
								</ul>

								<Link
									href="/auth"
									className={`hm-btn ${plan.featured ? "hm-btn--accent" : "hm-btn--primary"} hm-price__cta`}
								>
									{t("cta")}
								</Link>
							</motion.article>
						);
					})}
				</div>

				<ul className="hm-price__extras">
					{EXTRAS.map(({ id, icon: Icon }) => (
						<li key={id}>
							<span className="hm-price__extra-icon" aria-hidden="true">
								<Icon size={18} />
							</span>
							<div>
								<p className="hm-price__extra-title">{t(`extras.${id}.title`)}</p>
								<p className="hm-body">{t(`extras.${id}.text`)}</p>
							</div>
						</li>
					))}
				</ul>

				<p className="hm-price__note">
					{t("note")}{" "}
					<a href="#contact-section" className="hm-link hm-focus">
						{t("talk")}
					</a>
				</p>
			</div>
		</section>
	);
}

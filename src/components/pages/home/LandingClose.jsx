import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { BRAND_LOGO_SRC } from "@/lib/brand";
import { LangSwitch } from "./Navbar";

export default function LandingClose() {
	const t = useTranslations("home.page");
	return (
		<footer className="hm-foot">
			<div className="hm-wrap">
				<p className="hm-foot__brand">
					<img src={BRAND_LOGO_SRC} alt="" width="44" height="44" loading="lazy" />
					<b>So7baFit</b>
					<span>{t("footer.line")}</span>
				</p>
				<nav aria-label="So7baFit">
					<a href="#steps-section">{t("nav.week")}</a>
					<a href="#pricing-section">{t("nav.pricing")}</a>
					<Link href="/auth">{t("login")}</Link>
					<Link href="/privacy">{t("footer.privacy")}</Link>
					<LangSwitch />
				</nav>
				<p className="hm-small">{t("footer.rights")}</p>
			</div>
			<p className="hm-foot__word" aria-hidden="true" dir="ltr">
				So7baFit
			</p>
		</footer>
	);
}

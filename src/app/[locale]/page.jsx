/**
 * So7baFit landing page: "Fridays are off".
 *
 * The page is a coach's week. The hero clears Friday, the middle walks Saturday to
 * Thursday (one job each), Friday is left empty, then the client app, prices and the
 * demo form. One call to action everywhere: book a demo (#contact-section).
 * Copy lives in messages/{ar,en}.json under home.page.
 */
import { useLocale } from "next-intl";
import { getTranslations } from "next-intl/server";
import Navbar from "@/components/pages/home/Navbar";
import Hero from "@/components/pages/home/hero";
import Film from "@/components/pages/home/Film";
import Where from "@/components/pages/home/Where";
import Week from "@/components/pages/home/Week";
import YourApp from "@/components/pages/home/YourApp";
import Pricing from "@/components/pages/home/Pricing";
import Faqs from "@/components/pages/home/Faqs";
import ContactUs from "@/components/pages/home/Contactus";
import LandingClose from "@/components/pages/home/LandingClose";
import { archivo, arefRuqaa, elMessiri } from "@/components/pages/home/fonts";
import "@/components/pages/home/home.css";

export async function generateMetadata({ params }) {
	const { locale } = await params;
	const t = await getTranslations({ locale, namespace: "home.page.meta" });
	const text = { title: t("title"), description: t("description") };
	return {
		...text,
		keywords: null,
		openGraph: { ...text, siteName: "So7baFit", type: "website", locale: locale === "ar" ? "ar_EG" : "en_US" },
	};
}

export default function Page() {
	const locale = useLocale();
	return (
		<div className={`hm ${archivo.variable} ${arefRuqaa.variable} ${elMessiri.variable}`} lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
			<Navbar />
			<div>
				<Hero />
				<Film />
				<Where />
				<Week />
				<YourApp />
				<Pricing />
				<Faqs />
				<ContactUs />
			</div>
			<LandingClose />
		</div>
	);
}

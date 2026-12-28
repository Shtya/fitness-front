import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import Heading from "./Heading";

export default function Faqs() {
	const t = useTranslations("home.page");
	return (
		<section id="faqs-section" className="hm-faq hm-wrap" aria-labelledby="faq-title">
			<Heading id="faq-title">{t("faqs.title")}</Heading>
			<div>
				{t.raw("faqs.items").map(([question, answer]) => (
					<details key={question} name="faq">
						<summary>
							{question}
							<Plus size={22} aria-hidden="true" />
						</summary>
						<p>{answer}</p>
					</details>
				))}
			</div>
		</section>
	);
}

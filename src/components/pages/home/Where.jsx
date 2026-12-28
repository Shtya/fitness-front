"use client";

import { useTranslations } from "next-intl";
import Heading from "./Heading";
import { useSeen } from "./motion";

/** The old place gets crossed out, the new one gets the highlighter. */
function Row({ row, t }) {
	const [ref, state] = useSeen(0.8);
	return (
		<tr ref={ref} className={state}>
			<th scope="row">{row.thing}</th>
			<td data-label={t("now")}>
				<s>{row.now}</s>
			</td>
			<td data-label={t("then")}>
				<mark>{row.then}</mark>
			</td>
		</tr>
	);
}

export default function Where() {
	const t = useTranslations("home.page.where");
	return (
		<section className="hm-where hm-wrap" aria-labelledby="where-title">
			<Heading id="where-title">{t("title")}</Heading>
			<table>
				<thead>
					<tr>
						<th scope="col">{t("thing")}</th>
						<th scope="col">{t("now")}</th>
						<th scope="col">{t("then")}</th>
					</tr>
				</thead>
				<tbody>
					{t.raw("rows").map(row => (
						<Row key={row.thing} row={row} t={t} />
					))}
				</tbody>
			</table>
		</section>
	);
}

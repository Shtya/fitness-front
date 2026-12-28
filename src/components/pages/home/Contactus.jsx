"use client";

import { useEffect, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import * as yup from "yup";
import { Check } from "lucide-react";
import api from "@/utils/axios";
import { BRAND_LOGO_SRC } from "@/lib/brand";
import Heading from "./Heading";
import { Frame } from "./Phone";
import { CLIENTS_EVENT, clientBand } from "./clients";

const COUNTRY_CODES = ["+20", "+966", "+971", "+1", "+44"];
/** Sales WhatsApp, 01551495772 in international form. */
const WHATSAPP = "201551495772";
const BANDS = ["b15", "b40", "b100", "more"];

/** Arabic keyboards type ٠١٢… ; the number is stored and checked as 012… */
const latinDigits = value => String(value || "").replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d));

export default function ContactUs() {
	const t = useTranslations("home.page.contact");
	const [code, setCode] = useState("+20");
	const [chat, setChat] = useState(null);

	const schema = useMemo(
		() =>
			yup.object({
				name: yup.string().trim().min(2, t("errors.name")).required(t("errors.name")),
				phone: yup
					.string()
					.transform(latinDigits)
					.matches(/^\d[\d\s\-()]{5,}$/, t("errors.phone")),
				email: yup.string().trim().email(t("errors.email")),
				clients: yup.string().oneOf(BANDS, t("errors.clients")).required(t("errors.clients")),
				tools: yup.string().trim().max(200),
			}),
		[t],
	);
	const {
		register,
		handleSubmit,
		setValue,
		watch,
		formState: { errors },
	} = useForm({
		resolver: yupResolver(schema),
		mode: "onTouched",
		defaultValues: { name: "", phone: "", email: "", clients: "", tools: "" },
	});

	// The three marks on the phone's header, one for each answer we need.
	const [name, phone, clients] = watch(["name", "phone", "clients"]);
	const filled = [name.trim().length > 1, /^\d[\d\s\-()]{5,}$/.test(latinDigits(phone)), Boolean(clients)];

	useEffect(() => {
		const onPick = event => setValue("clients", clientBand(event.detail), { shouldValidate: true });
		window.addEventListener(CLIENTS_EVENT, onPick);
		return () => window.removeEventListener(CLIENTS_EVENT, onPick);
	}, [setValue]);

	const onSubmit = data => {
		const phone = `${code} ${data.phone}`;
		const lines = [
			`${t("name")}: ${data.name}`,
			`${t("phone")}: ${phone}`,
			data.email ? `${t("email")}: ${data.email}` : null,
			`${t("clients")} ${t(`bands.${data.clients}`)}`,
			data.tools ? `${t("tools")} ${data.tools}` : null,
		].filter(Boolean);
		const url = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent([t("hello"), "", ...lines].join("\n"))}`;

		// WhatsApp first, while the click still allows a new tab.
		const tab = window.open(url, "_blank");
		if (tab) tab.opener = null;
		setChat(url);

		// Also kept in the dashboard's feedback list, in case they never press send there.
		api.post("/feedback", {
			type: "other",
			category: "contact",
			name: data.name,
			title: `${t("subject")}: ${data.name}`.slice(0, 255),
			description: lines.join("\n"),
			...(data.email ? { email: data.email } : {}),
			phone,
		}).catch(() => {});
	};

	const field = (name, props) => ({
		id: `demo-${name}`,
		"aria-invalid": Boolean(errors[name]),
		"aria-describedby": errors[name] ? `demo-${name}-error` : undefined,
		...props,
		...register(name),
	});
	const error = name =>
		errors[name] ? (
			<p id={`demo-${name}-error`} role="alert" className="hm-error">
				{errors[name].message}
			</p>
		) : null;

	return (
		<section id="contact-section" className="hm-demo" aria-labelledby="demo-title">
			<div className="hm-wrap">
				<div className="hm-demo__say">
					<Heading id="demo-title">{t("title")}</Heading>
					<p className="hm-lead">{t("text")}</p>
					<p className="hm-demo__mail">
						{t("whatsapp")}{" "}
						<a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener noreferrer" className="hm-textlink" dir="ltr">
							01551495772
						</a>
					</p>
					<p className="hm-demo__mail">
						{t("emailUs")}{" "}
						<a href="mailto:info@so7bafit.com" className="hm-textlink" dir="ltr">
							info@so7bafit.com
						</a>
					</p>
				</div>

				<Frame className="hm-ph-demo">
					<header>
						<span>
							<img src={BRAND_LOGO_SRC} alt="" />
						</span>
						<p>
							<b>{t("head")}</b>
							{t("sub")}
						</p>
						<ol aria-hidden="true">
							{filled.map((ok, i) => (
								<li key={i} className={ok || chat ? "is-on" : undefined} />
							))}
						</ol>
					</header>
					{chat ? (
						<div className="hm-ph-done" role="status">
							<i>
								<Check strokeWidth={3} aria-hidden="true" />
							</i>
							<h3>{t("doneTitle")}</h3>
							<p>{t("doneText")}</p>
							<a href={chat} target="_blank" rel="noopener noreferrer" className="hm-ph-brand hm-ph-send">
								{t("openWa")}
							</a>
						</div>
					) : (
						<form noValidate onSubmit={handleSubmit(onSubmit)} aria-labelledby="demo-title">
							<div>
								<label htmlFor="demo-name">{t("name")}</label>
								<input {...field("name", { type: "text", autoComplete: "name" })} />
								{error("name")}
							</div>
							<div>
								<label htmlFor="demo-phone">{t("phone")}</label>
								<div className="hm-ph-tel" dir="ltr">
									<select value={code} onChange={e => setCode(e.target.value)} aria-label={t("country")}>
										{COUNTRY_CODES.map(c => (
											<option key={c}>{c}</option>
										))}
									</select>
									<input {...field("phone", { type: "tel", autoComplete: "tel-national", placeholder: "10 1234 5678" })} />
								</div>
								{error("phone")}
							</div>
							<fieldset aria-describedby={errors.clients ? "demo-clients-error" : undefined}>
								<legend>{t("clients")}</legend>
								<div className="hm-ph-bands">
									{BANDS.map(id => (
										<label key={id}>
											<input type="radio" value={id} {...register("clients")} />
											<span>{t(`bands.${id}`)}</span>
										</label>
									))}
								</div>
								{error("clients")}
							</fieldset>
							<div>
								<label htmlFor="demo-email">
									{t("email")} <span>({t("optional")})</span>
								</label>
								<input {...field("email", { type: "email", autoComplete: "email", dir: "ltr" })} />
								{error("email")}
							</div>
							<div>
								<label htmlFor="demo-tools">
									{t("tools")} <span>({t("optional")})</span>
								</label>
								<input {...field("tools", { type: "text", placeholder: t("toolsHint"), maxLength: 200 })} />
							</div>
							<button type="submit" className="hm-ph-brand hm-ph-send">
								{t("submit")}
							</button>
						</form>
					)}
				</Frame>
			</div>
		</section>
	);
}

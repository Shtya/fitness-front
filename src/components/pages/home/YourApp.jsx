"use client";

import { useState } from "react";
import { flushSync } from "react-dom";
import { useTranslations } from "next-intl";
import { Check } from "lucide-react";
import { COLOR_PALETTES, useTheme } from "@/app/[locale]/theme";
import Heading from "./Heading";
import Phone, { SignInPhone } from "./Phone";
import { reducedMotion, useTilt } from "./motion";

/** White-label demo: the name and colour picked here re-skin the phone, and the colour the whole page. */
export default function YourApp() {
	const t = useTranslations("home.page.app");
	const { theme, setTheme } = useTheme();
	const [name, setName] = useState(t("nameDefault"));
	const shown = name.trim() || t("nameDefault");
	const tilt = useTilt(7);
	const palettes = Object.entries(COLOR_PALETTES);
	const anyOn = Boolean(COLOR_PALETTES[theme]);

	// The new colour spreads over the page from the swatch that was pressed.
	const paint = (key, el) => {
		if (key === theme) return;
		if (!document.startViewTransition || reducedMotion()) {
			setTheme(key);
			return;
		}
		const box = el.getBoundingClientRect();
		const html = document.documentElement;
		html.style.setProperty("--wipe-x", `${box.left + box.width / 2}px`);
		html.style.setProperty("--wipe-y", `${box.top + box.height / 2}px`);
		html.classList.add("hm-wipe");
		document
			.startViewTransition(() => flushSync(() => setTheme(key)))
			.finished.finally(() => html.classList.remove("hm-wipe"));
	};

	const move = event => {
		const rtl = document.documentElement.dir === "rtl";
		const forward = [rtl ? "ArrowLeft" : "ArrowRight", "ArrowDown"].includes(event.key);
		const back = [rtl ? "ArrowRight" : "ArrowLeft", "ArrowUp"].includes(event.key);
		if (!forward && !back) return;
		event.preventDefault();
		const at = palettes.findIndex(([key]) => key === theme);
		const [next] = palettes[(at + (forward ? 1 : -1) + palettes.length) % palettes.length];
		const el = document.getElementById(`swatch-${next}`);
		el.focus();
		paint(next, el);
	};

	return (
		<section id="app-section" className="hm-app" aria-labelledby="app-title">
			<div className="hm-wrap">
				<div className="hm-app__say">
					<Heading id="app-title">{t("title")}</Heading>
					<p className="hm-lead">{t("text")}</p>
					<div className="hm-field">
						<label htmlFor="app-name">{t("nameLabel")}</label>
						<input id="app-name" value={name} maxLength={22} autoComplete="off" onChange={e => setName(e.target.value)} />
					</div>
					<div className="hm-field">
						<span id="app-color">{t("colorLabel")}</span>
						<div role="radiogroup" aria-labelledby="app-color" className="hm-swatches" onKeyDown={move}>
							{palettes.map(([key, palette], i) => (
								<button
									key={key}
									id={`swatch-${key}`}
									type="button"
									role="radio"
									aria-checked={theme === key}
									aria-label={palette.name}
									tabIndex={theme === key || (!anyOn && i === 0) ? 0 : -1}
									onClick={e => paint(key, e.currentTarget)}
									style={{ background: palette.primary[600] }}
								>
									{theme === key ? <Check size={20} strokeWidth={3} aria-hidden="true" /> : null}
								</button>
							))}
						</div>
					</div>
				</div>
				<div className="hm-app__stage">
					<div ref={tilt} className="hm-tilt">
						<SignInPhone name={shown} />
						<Phone name={shown} />
					</div>
				</div>
			</div>
		</section>
	);
}

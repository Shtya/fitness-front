"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Play, X } from "lucide-react";
import Heading from "./Heading";
import { reducedMotion } from "./motion";
import "./film.css";

// Second each chapter starts at in public/film/guide-*.mp4. Titles: home.page.film.chapters.
const STARTS = [0, 12.07, 43.67, 65.4, 81.2, 134.7, 188.57, 221.33, 276.37, 325.43, 349.97, 381.97, 396.33];
const NAV = 68;

const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** The whole screen: the video with sound, and its chapters to jump between. */
function Player({ t, onClose }) {
	const dialog = useRef(null);
	const video = useRef(null);
	const list = useRef(null);
	const [now, setNow] = useState(0);
	const [src] = useState(() => (Math.min(window.innerWidth, window.innerHeight) < 600 ? "/film/guide-720.mp4" : "/film/guide-1080.mp4"));

	useEffect(() => {
		const el = dialog.current;
		const { overflow } = document.documentElement.style;
		document.documentElement.style.overflow = "hidden";
		el.showModal();
		video.current.focus();
		video.current.play().catch(() => {});
		return () => {
			document.documentElement.style.overflow = overflow;
		};
	}, []);

	// Keeps the running chapter in sight without moving the page behind.
	useEffect(() => {
		const box = list.current;
		const item = box.children[now];
		const a = box.getBoundingClientRect();
		const b = item.getBoundingClientRect();
		box.scrollBy({
			left: b.left + b.width / 2 - a.left - a.width / 2,
			top: b.top + b.height / 2 - a.top - a.height / 2,
			behavior: reducedMotion() ? "auto" : "smooth",
		});
	}, [now]);

	const jump = i => {
		video.current.currentTime = STARTS[i];
		video.current.play().catch(() => {});
	};

	return (
		<dialog ref={dialog} className="hm-player" aria-label={t("playerLabel")} onClose={onClose}>
			<button type="button" className="hm-player__close" onClick={() => dialog.current.close()}>
				<X size={22} aria-hidden="true" />
				{t("close")}
			</button>
			<video
				ref={video}
				src={src}
				poster="/film/poster.webp"
				controls
				playsInline
				onTimeUpdate={e => {
					const at = e.currentTarget.currentTime + 0.05;
					setNow(STARTS.findLastIndex(s => s <= at));
				}}
			/>
			<ol ref={list} aria-label={t("chaptersLabel")}>
				{t.raw("chapters").map((title, i) => (
					<li key={title}>
						<button type="button" aria-current={i === now ? "true" : undefined} onClick={() => jump(i)}>
							<span>{clock(STARTS[i])}</span>
							{title}
						</button>
					</li>
				))}
			</ol>
		</dialog>
	);
}

/**
 * The product video. On wide screens the frame grows with the scroll until it fills the
 * window, holds there, and one press opens the player. Only the short silent loop is
 * fetched while scrolling; the full video loads when somebody presses play.
 */
export default function Film() {
	const t = useTranslations("home.page.film");
	const track = useRef(null);
	const loop = useRef(null);
	const opener = useRef(null);
	const [open, setOpen] = useState(false);

	useEffect(() => {
		const el = track.current;
		if (reducedMotion()) return undefined;
		let frame = 0;
		const draw = () => {
			frame = 0;
			const left = (el.getBoundingClientRect().top - NAV) / (window.innerHeight * 0.75);
			el.style.setProperty("--p", Math.min(1, Math.max(0, 1 - left)).toFixed(4));
		};
		const queue = () => {
			frame ||= requestAnimationFrame(draw);
		};
		draw();
		window.addEventListener("scroll", queue, { passive: true });
		window.addEventListener("resize", queue);
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener("scroll", queue);
			window.removeEventListener("resize", queue);
		};
	}, []);

	useEffect(() => {
		const video = loop.current;
		if (open || reducedMotion()) {
			video.pause();
			return undefined;
		}
		const observer = new IntersectionObserver(([entry]) => {
			if (entry.isIntersecting) video.play().catch(() => {});
			else video.pause();
		});
		observer.observe(video);
		return () => observer.disconnect();
	}, [open]);

	return (
		<section className="hm-film" aria-labelledby="film-title">
			<div className="hm-wrap hm-film__head">
				<Heading id="film-title">{t("title")}</Heading>
				<p className="hm-lead">{t("text")}</p>
			</div>
			{/* #video is the link people share: it lands on the play button. */}
			<div ref={track} id="video" className="hm-film__track">
				<div className="hm-film__stage">
					<button ref={opener} type="button" className="hm-film__frame" onClick={() => setOpen(true)}>
						<video ref={loop} src="/film/teaser.mp4" poster="/film/poster.webp" muted loop playsInline preload="none" tabIndex={-1} aria-hidden="true" />
						<span className="hm-film__play">
							<i>
								<Play size={34} fill="currentColor" strokeWidth={0} aria-hidden="true" />
							</i>
							<b>{t("play")}</b>
							<small>{t("length")}</small>
						</span>
					</button>
				</div>
			</div>
			{open ? (
				<Player
					t={t}
					onClose={() => {
						setOpen(false);
						opener.current?.focus({ preventScroll: true });
					}}
				/>
			) : null}
		</section>
	);
}

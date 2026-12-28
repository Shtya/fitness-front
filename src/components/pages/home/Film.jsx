"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Play, X } from "lucide-react";
import Heading from "./Heading";
import { reducedMotion } from "./motion";
import "./film.css";

// Files are in public/film, wording in messages home.page.film.
// loop: the silent recording shown on the device; each of its parts lasts `part` seconds.
// video: the narrated film (-1080 and -720); `starts` is the second each chapter begins at.
const FILMS = [
	{
		id: "coach",
		loop: "/film/coach.mp4",
		still: "/film/coach.webp",
		part: 4,
		video: "/film/guide",
		seconds: 443,
		poster: "/film/poster.webp",
		starts: [0, 12.07, 43.67, 65.4, 81.2, 134.7, 188.57, 221.33, 276.37, 325.43, 349.97, 381.97, 396.33],
	},
	{
		id: "client",
		loop: "/film/client.mp4",
		still: "/film/client.webp",
		part: 3.5,
		video: "/film/tour",
		seconds: 206,
		poster: "/film/tour.webp",
		starts: [0, 14.8, 45.9, 88.6, 114.8, 140.1, 172.7],
	},
];
const NAV = 68;
// Keep in step with the same query in film.css: elsewhere the names are plain buttons.
const SCROLLS = "(min-height: 600px) and (prefers-reduced-motion: no-preference)";

const clamp = n => Math.min(1, Math.max(0, n));

const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** The whole screen: the video with sound, and its chapters to jump between. */
function Player({ film, t, onClose }) {
	const { starts } = film;
	const dialog = useRef(null);
	const video = useRef(null);
	const list = useRef(null);
	const [now, setNow] = useState(0);
	const [src] = useState(() => (Math.min(window.innerWidth, window.innerHeight) < 600 ? `${film.video}-720.mp4` : `${film.video}-1080.mp4`));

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
		video.current.currentTime = starts[i];
		video.current.play().catch(() => {});
	};

	return (
		<dialog ref={dialog} className="hm-player" aria-label={t(`${film.id}.playerLabel`)} onClose={onClose}>
			<button type="button" className="hm-player__close" onClick={() => dialog.current.close()}>
				<X size={22} aria-hidden="true" />
				{t("close")}
			</button>
			<video
				ref={video}
				src={src}
				poster={film.poster}
				controls
				playsInline
				onTimeUpdate={e => {
					const at = e.currentTarget.currentTime + 0.05;
					setNow(starts.findLastIndex(s => s <= at));
				}}
			/>
			<ol ref={list} aria-label={t("chaptersLabel")}>
				{t.raw(`${film.id}.chapters`).map((title, i) => (
					<li key={title}>
						<button type="button" aria-current={i === now ? "true" : undefined} onClick={() => jump(i)}>
							<span>{clock(starts[i])}</span>
							{title}
						</button>
					</li>
				))}
			</ol>
		</dialog>
	);
}

/**
 * The product, from both sides. One device on a pinned stage: the coach's laptop opens as it
 * arrives, then narrows into the client's phone as the page scrolls. Each side plays a short
 * silent recording; its narrated film loads only when somebody presses play.
 */
export default function Film() {
	const t = useTranslations("home.page.film");
	const track = useRef(null);
	const stage = useRef(null);
	const loops = useRef([]);
	const opener = useRef(null);
	const [side, setSide] = useState(0);
	const [at, setAt] = useState([0, 0]);
	const [seen, setSeen] = useState(false);
	const [film, setFilm] = useState(null);

	// --p: 0 laptop, 1 phone. --e: 0 lid closed, 1 open. Both glide after the scroll.
	useEffect(() => {
		const query = window.matchMedia(SCROLLS);
		const now = { p: 0, e: 1 };
		let frame = 0;
		const target = () => {
			const top = track.current.getBoundingClientRect().top - NAV;
			const travel = track.current.offsetHeight - stage.current.offsetHeight;
			const q = clamp((-top / travel - 0.25) / 0.5);
			return { p: q * q * (3 - 2 * q), e: clamp(1.1 - top / (window.innerHeight * 0.7)) };
		};
		const paint = () => {
			stage.current.style.setProperty("--p", now.p.toFixed(4));
			stage.current.style.setProperty("--e", now.e.toFixed(4));
			setSide(now.p > 0.5 ? 1 : 0);
		};
		const step = () => {
			const to = target();
			let moving = false;
			for (const key of ["p", "e"]) {
				const gap = to[key] - now[key];
				if (Math.abs(gap) > 0.0008) {
					now[key] += gap * 0.16;
					moving = true;
				} else now[key] = to[key];
			}
			paint();
			frame = moving ? requestAnimationFrame(step) : 0;
		};
		const queue = () => {
			if (query.matches) frame ||= requestAnimationFrame(step);
		};
		const start = () => {
			cancelAnimationFrame(frame);
			frame = 0;
			if (query.matches) {
				Object.assign(now, target());
				paint();
			} else {
				stage.current.style.removeProperty("--p");
				stage.current.style.removeProperty("--e");
			}
		};
		start();
		window.addEventListener("scroll", queue, { passive: true });
		window.addEventListener("resize", queue);
		query.addEventListener("change", start);
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener("scroll", queue);
			window.removeEventListener("resize", queue);
			query.removeEventListener("change", start);
		};
	}, []);

	useEffect(() => {
		const observer = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting));
		observer.observe(stage.current);
		return () => observer.disconnect();
	}, []);

	useEffect(() => {
		loops.current.forEach((video, i) => {
			if (seen && !film && i === side && !reducedMotion()) video.play().catch(() => {});
			else video.pause();
		});
	}, [seen, film, side]);

	const show = i => {
		if (!window.matchMedia(SCROLLS).matches) {
			setSide(i);
			return;
		}
		const top = track.current.getBoundingClientRect().top + window.scrollY - NAV;
		const travel = track.current.offsetHeight - stage.current.offsetHeight;
		window.scrollTo({ top: top + travel * (i ? 0.85 : 0), behavior: "smooth" });
	};

	const play = (i, event) => {
		opener.current = event.currentTarget;
		setFilm(FILMS[i]);
	};

	const tick = (i, time) => {
		const part = Math.floor(time / FILMS[i].part) % t.raw(`${FILMS[i].id}.parts`).length;
		setAt(old => (old[i] === part ? old : old.map((v, j) => (j === i ? part : v))));
	};

	const seek = (i, part) => {
		loops.current[i].currentTime = part * FILMS[i].part + 0.05;
		tick(i, part * FILMS[i].part + 0.05);
	};

	return (
		<section className="hm-film" aria-labelledby="film-title">
			<div className="hm-wrap hm-film__head">
				<Heading id="film-title">{t("title")}</Heading>
				<p className="hm-lead">{t("text")}</p>
			</div>
			{/* #video is the link people share: it lands on the stage. */}
			<div ref={track} id="video" className="hm-film__track">
				<div ref={stage} className="hm-film__stage" data-side={FILMS[side].id}>
					<div className="hm-wrap hm-film__grid">
						<div className="hm-film__sides">
							{FILMS.map((item, i) => (
								<div key={item.id} className="hm-film__side">
									<h3>
										<button type="button" aria-expanded={side === i} aria-controls={`film-${item.id}`} onClick={() => show(i)}>
											{t(`${item.id}.name`)}
										</button>
									</h3>
									<div id={`film-${item.id}`} className="hm-film__body" inert={side !== i}>
										<div>
											<p>{t(`${item.id}.text`)}</p>
											<ul style={{ "--part": `${item.part}s` }}>
												{t.raw(`${item.id}.parts`).map((name, part) => (
													<li key={name}>
														<button type="button" aria-current={at[i] === part ? "true" : undefined} onClick={() => seek(i, part)}>
															{name}
														</button>
													</li>
												))}
											</ul>
											<div className="hm-film__go">
												<button type="button" className="hm-btn" onClick={event => play(i, event)}>
													<Play size={18} fill="currentColor" strokeWidth={0} aria-hidden="true" />
													{t(`${item.id}.play`)}
												</button>
												<small>{t(`${item.id}.length`)}</small>
											</div>
										</div>
									</div>
								</div>
							))}
						</div>
						<div className="hm-film__desk">
							<div className="hm-device">
								<div className="hm-device__screen">
									{FILMS.map((item, i) => (
										<video
											key={item.id}
											ref={el => {
												loops.current[i] = el;
											}}
											src={item.loop}
											poster={item.still}
											muted
											loop
											playsInline
											preload="none"
											tabIndex={-1}
											aria-hidden="true"
											onTimeUpdate={event => tick(i, event.currentTarget.currentTime)}
										/>
									))}
								</div>
								{/* The same press as the button beside it, for people who go for the picture. */}
								<button type="button" className="hm-device__play" tabIndex={-1} aria-hidden="true" onClick={event => play(side, event)}>
									<i>
										<Play fill="currentColor" strokeWidth={0} />
									</i>
									<b>{t("watch")}</b>
									<span>
										<bdi>0:00</bdi>
										<u />
										<bdi>{clock(FILMS[side].seconds)}</bdi>
									</span>
								</button>
							</div>
							<div className="hm-device__base" aria-hidden="true" />
						</div>
					</div>
				</div>
			</div>
			{film ? (
				<Player
					film={film}
					t={t}
					onClose={() => {
						setFilm(null);
						opener.current?.focus({ preventScroll: true });
					}}
				/>
			) : null}
		</section>
	);
}

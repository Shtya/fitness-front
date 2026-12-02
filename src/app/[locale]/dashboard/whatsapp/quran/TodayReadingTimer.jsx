"use client";

/*
 * Today's reading time, live, small in the reader's bottom corner, with a red dot beside it when the
 * page you are on has a recorded mistake. It shows the same count the reader
 * already keeps (reading-time.js): what is saved for today plus the stretch being counted now.
 * Counting follows the existing rules — the page is open and visible, the bars are hidden,
 * and you touched / turned a page in the last few minutes (or audio is playing).
 * Bright with a pulsing dot while it counts, dimmed while paused.
 */

import { useEffect, useState } from "react";
import { Timer } from "lucide-react";
import { dayKey, readAllReading } from "./reading-time";

function clock(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}

/** `getLive()` → { running, pending }: whether the reader counts right now, and the seconds not saved yet. */
export default function TodayReadingTimer({ t, getLive, mistake = false }) {
  const [state, setState] = useState({ seconds: 0, running: false });
  useEffect(() => {
    const tick = () => {
      const saved = Number(readAllReading()?.[dayKey(Date.now())]) || 0;
      const live = getLive?.() || { running: false, pending: 0 };
      setState((current) => {
        const seconds = saved + (live.pending || 0);
        const running = Boolean(live.running);
        return Math.floor(current.seconds) === Math.floor(seconds) &&
          current.running === running
          ? current
          : { seconds, running };
      });
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [getLive]);

  return (
    <div className="mr-live-wrap" dir="ltr">
      <div
        className={`mr-live${state.running ? " is-running" : ""}`}
        role="timer"
        aria-live="off"
        aria-label={`${t.todayTimer}: ${clock(state.seconds)} · ${state.running ? t.timerOn : t.timerOff}`}
        title={`${t.todayTimer} · ${state.running ? t.timerOn : t.timerOff}`}
        dir="ltr"
      >
        <span className="mr-live__dot" aria-hidden="true" />
        <Timer size={11} strokeWidth={2.3} aria-hidden="true" />
        <b>{clock(state.seconds)}</b>
      </div>
      {/* the page you are on has a recorded mistake */}
      {mistake ? (
        <i
          className="mr-mistake-dot"
          role="img"
          aria-label={t.pageMistake}
          title={t.pageMistake}
        />
      ) : null}
    </div>
  );
}

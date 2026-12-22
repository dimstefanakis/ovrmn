"use client";

import { useEffect, useState } from "react";
import { trackLanding } from "@/lib/pt-analytics";
import { BRISK, MessagesScreen, Phone, prefersReducedMotion, useInView, useThread } from "./imessage";
import { DemoVideo } from "./demo-video";
import { WIDGET_CHAT } from "./threads";
import s from "../landing.module.css";

/* ─────────────────────────────────────────────────────────
 * WIDGET STORYBOARD
 *
 * Starts when the phone is half on screen. One phone, as it happens to a person:
 *
 *      0ms   the chat: they mention their laps, OVRMN offers a widget, they say yes
 *   +1400ms  after the last text, the Home Screen slides up over the chat (drawer curve)
 *            real simulator recording: the widget OVRMN designed for this chat, three taps
 *     end    holds on the widget; Replay starts again from the chat
 * Reduced motion: the finished chat, then the recording, without the slide.
 * ───────────────────────────────────────────────────────── */

const TIMING = {
  readLast: 1400,   // reading time for the last text before the Home Screen arrives
  recording: 6700,  // the recording, for the animated-image fallback that has no "ended"
};

const VIDEO = {
  src: "/pt/v3/widget.mp4",
  poster: "/pt/v3/widget-poster.webp",
  fallback: "/pt/v3/widget-anim.webp",
};

export function WidgetStory() {
  const { ref, seen } = useInView<HTMLDivElement>(0.5);
  const [run, setRun] = useState(0);
  const [home, setHome] = useState(false);
  const [ended, setEnded] = useState(false);
  const { shown, typing, done } = useThread(WIDGET_CHAT, seen, run, BRISK);

  useEffect(() => {
    if (!done || home) return;
    const timer = setTimeout(() => setHome(true), prefersReducedMotion() ? 0 : TIMING.readLast);
    return () => clearTimeout(timer);
  }, [done, home]);

  return (
    <div ref={ref} className={s.story}>
      <Phone label="An example conversation where OVRMN offers a lap counter widget, then a real recording of that widget on an iPhone Home Screen: tapping a circle fills it and the count goes down">
        <MessagesScreen messages={WIDGET_CHAT} shown={shown} typing={typing} />
        <div className={s.storyHome} data-on={home || undefined}>
          {home ? (
            <DemoVideo key={run} className={s.sceneShot} {...VIDEO} durationMs={TIMING.recording} onEnded={() => setEnded(true)} />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img className={s.sceneShot} src={VIDEO.poster} alt="" loading="lazy" />
          )}
        </div>
      </Phone>
      <div className={s.storyFoot}>
        <button
          type="button"
          className={s.replay}
          data-visible={ended || undefined}
          onClick={() => {
            setEnded(false);
            setHome(false);
            setRun((n) => n + 1);
            trackLanding("demo_replayed", { demo: "widget" });
          }}
        >
          <svg viewBox="0 0 16 16" aria-hidden="true">
            <path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9M13.5 2.5v3h-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Replay
        </button>
        <p className={s.footnote}>An example person. OVRMN wrote its own replies and designed this widget. Widgets need the iPhone app.</p>
      </div>
    </div>
  );
}

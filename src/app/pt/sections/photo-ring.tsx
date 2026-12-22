"use client";

import { Pause, Play } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { trackLanding } from "@/lib/pt-analytics";
import { MiniThread, prefersReducedMotion, useInView } from "./imessage";
import { PHOTOS_READ } from "./threads";
import s from "../landing.module.css";

/* ─────────────────────────────────────────────────────────
 * PHOTO RING STORYBOARD
 *
 * Photos orbit the headline and the Photos icon. The one at the front is the one OVRMN is talking about.
 *
 *      0ms   the front photo rests with its note pinned on
 *   2600ms   the note leaves, the ring turns by one photo (900ms, ease in and out)
 *   3500ms   the next photo is at the front, its note pops on; repeat
 *
 * Runs only while on screen. Keyboard focus holds it; tapping a photo brings it forward and stops the loop.
 * Reduced motion: no loop, a tapped photo moves to the front at once.
 * ───────────────────────────────────────────────────────── */

const TIMING = {
  hold: 2600,  // reading time for one note
  turn: 900,   // the ring moving by one photo
};

/* The founder's own photos, used with permission. Notes are the ones OVRMN keeps from the founder's camera roll, shortened. */
const PHOTOS = [
  { key: "note", w: 720, h: 468, tilt: -3, title: "Your upper day has a paper trail", note: "Bench, rows, pull-ups and presses", alt: "A handwritten workout on lined paper" },
  { key: "sea", w: 640, h: 768, tilt: 3, title: "Summer by the sea", note: "You return to the Greek coast", alt: "A turquoise bay with a sailing boat" },
  { key: "cat", w: 640, h: 768, tilt: -4, title: "Pets at the desk", note: "They turn up beside your computer", alt: "A tabby cat sitting in front of a computer screen" },
  { key: "tokyo", w: 600, h: 720, tilt: 3, title: "Tokyo sightseeing", note: "You explored it in October 2024", alt: "A garden with pine trees and a stream in Tokyo" },
  { key: "club", w: 600, h: 720, tilt: -3, title: "Local food break", note: "Laptop out for a sandwich and a drink", alt: "A club sandwich with potatoes on a wooden board" },
  { key: "seoul", w: 640, h: 768, tilt: 4, title: "Seoul days", note: "Weeks there in spring 2024", alt: "A glass tower and a green city bus in Seoul" },
  { key: "puppy", w: 640, h: 640, tilt: -3, title: "Cats and dog", note: "Part of your life at home", alt: "A small white puppy on a wooden floor" },
  { key: "laptop", w: 640, h: 640, tilt: 4, title: "Laptop travels", note: "You’ve even taken it to the beach", alt: "A laptop glowing by the sea at night" },
];
const COUNT = PHOTOS.length;

/** Where photo `i` sits when the ring has turned by `turn` photos. x and y run -1..1; y = 1 and near = 1 are the front. */
function seat(i: number, turn: number) {
  const angle = ((i - turn) / COUNT) * Math.PI * 2;
  const y = Math.cos(angle);
  return { x: Math.sin(angle).toFixed(4), y: y.toFixed(4), near: ((y + 1) / 2).toFixed(4), z: Math.round((y + 1) * 10) };
}

const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

export function PhotoRing({ children }: { children: React.ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const turn = useRef(0);
  const frame = useRef(0);
  const [front, setFront] = useState(0);
  const [moving, setMoving] = useState(false);
  const [visible, setVisible] = useState(false);
  const [held, setHeld] = useState(false);
  const [playing, setPlaying] = useState(true);

  const place = useCallback((value: number) => {
    turn.current = value;
    cards.current.forEach((card, i) => {
      if (!card) return;
      const at = seat(i, value);
      card.style.setProperty("--x", at.x);
      card.style.setProperty("--y", at.y);
      card.style.setProperty("--near", at.near);
      card.style.zIndex = String(at.z);
    });
  }, []);

  const bring = useCallback((index: number) => {
    cancelAnimationFrame(frame.current);
    const from = turn.current;
    // The short way round, from wherever the ring is now.
    const delta = ((((index - from) % COUNT) + COUNT * 1.5) % COUNT) - COUNT / 2;
    const settle = () => {
      place(index);
      setFront(index);
      setMoving(false);
    };
    if (prefersReducedMotion() || Math.abs(delta) < 0.001) return settle();
    setMoving(true);
    const length = TIMING.turn * Math.max(1, Math.sqrt(Math.abs(delta)));
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / length));
      if (t === 1) return settle();
      place(from + delta * easeInOut(t));
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, [place]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  useEffect(() => {
    const node = stage.current;
    if (!node) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.35 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || held || !playing || moving || prefersReducedMotion()) return;
    const timer = setTimeout(() => bring((front + 1) % COUNT), TIMING.hold);
    return () => clearTimeout(timer);
  }, [visible, held, playing, moving, front, bring]);

  return (
    <>
      <div ref={stage} className={s.ring}>
        <div className={s.ringCenter}>{children}</div>
        <ul aria-label="Photos from our founder’s phone and what OVRMN noted">
          {PHOTOS.map((photo, i) => {
            const at = seat(i, 0);
            const on = i === front && !moving;
            return (
              <li key={photo.key}>
                <button
                  type="button"
                  ref={(node) => {
                    cards.current[i] = node;
                  }}
                  className={s.ringPhoto}
                  data-front={on || undefined}
                  aria-label={`${photo.alt}. OVRMN’s note: ${photo.title}. ${photo.note}.`}
                  style={{ "--x": at.x, "--y": at.y, "--near": at.near, "--tilt": `${photo.tilt}deg`, "--ratio": photo.w / photo.h, zIndex: at.z } as CSSProperties}
                  onFocus={(event) => event.currentTarget.matches(":focus-visible") && setHeld(true)}
                  onBlur={() => setHeld(false)}
                  onClick={() => {
                    setPlaying(false);
                    bring(i);
                    trackLanding("demo_feature_selected", { feature: `photo_${photo.key}` });
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/pt/v3/photos/${photo.key}.webp`} alt="" width={photo.w} height={photo.h} loading="lazy" decoding="async" draggable={false} />
                  <span className={s.ringNote} aria-hidden="true">
                    <b>{photo.title}</b>
                    {photo.note}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <button type="button" className={s.ringToggle} aria-label={playing ? "Pause the photos" : "Play the photos"} onClick={() => setPlaying(!playing)}>
        {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
      </button>
    </>
  );
}

/** The founder's coach, a few minutes after reading the photos. */
export function PhotosText() {
  const { ref, seen } = useInView<HTMLElement>(0.6);
  return (
    <figure ref={ref} className={`${s.dayCard} ${s.photosText}`}>
      <div role="group" aria-label="What OVRMN texted after looking through the photos">
        <MiniThread messages={PHOTOS_READ} shown={seen ? PHOTOS_READ.length : 0} />
      </div>
      <figcaption>Our founder’s photos and OVRMN’s notes, shortened. The text is word for word.</figcaption>
    </figure>
  );
}

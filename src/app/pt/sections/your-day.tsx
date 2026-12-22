"use client";

import { MiniThread, useInView, useThread, type Pace } from "./imessage";
import { STEPS } from "./threads";
import s from "../landing.module.css";

/* One real answer built from Apple Health. The bubbles play once as the card scrolls into view. */
const PACE: Pace = {
  firstRow:      200,
  typing:          0,
  perCharMe:       8,
  perCharCoach:    5,
  minGap:        300,
  maxGap:        700,
  photo:         300,
};

export function StepsThread() {
  const { ref, seen } = useInView<HTMLElement>(0.4);
  const { shown } = useThread(STEPS, seen, 0, PACE);
  return (
    <figure ref={ref} className={s.dayCard}>
      <div role="group" aria-label="A real exchange with OVRMN: steps on coffee shop days, answered from Apple Health">
        <MiniThread messages={STEPS} shown={shown} />
      </div>
      <figcaption>From our founder’s own coaching, answered from Apple Health.</figcaption>
    </figure>
  );
}

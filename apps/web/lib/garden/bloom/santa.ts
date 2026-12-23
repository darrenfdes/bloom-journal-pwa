/**
 * Santa's Christmas Eve flight for the live garden: when he flies, and the route he takes.
 * He appears as soon as the garden opens between 8pm on Dec 24 and 5am on Dec 25 (the end of
 * the meadow's `night` phase), then returns every few minutes. Christmas night itself belongs
 * to the Christmas star. The visuals live in `components/garden/bloom/santa.tsx`.
 */
import { mulberry32 } from './rng';

export const SANTA_FLIGHT = {
  startHour: 20, // Dec 24, local time
  endHour: 5, // Dec 25, local time
  firstFlightDelayMs: 1_200, // just enough for the meadow to settle
  repeatEveryMs: [180_000, 300_000] as const,
};

/** True from 8pm on Christmas Eve until 5am on Christmas morning, local time. */
export function isSantaNight(now: Date): boolean {
  if (now.getMonth() !== 11) return false;
  const h = now.getHours();
  return (now.getDate() === 24 && h >= SANTA_FLIGHT.startHour) || (now.getDate() === 25 && h < SANTA_FLIGHT.endHour);
}

type Pt = { x: number; y: number };

export interface SantaDust extends Pt {
  id: number;
  s: number; // px
  delay: number; // s
  d: number; // s
  star: boolean;
  dx: number; // px it coasts on after the sleigh lets go of it…
  dy: number; // …and px it falls
}

export interface SantaRoute {
  from: Pt; // top-left of the team as it enters and as it leaves, px
  to: Pt;
  rest: Pt; // …and centred on the moon, for the reduced-motion still
  angle: number; // climb, degrees above level
  dur: number; // s
  width: number; // rendered width of the sleigh and whole team, px
  /** Seconds until the point `u` along the artwork (viewBox units) starts its swell at the moon. */
  lag: (u: number) => number;
  dust: SantaDust[];
}

/** The sleigh artwork's viewBox. */
export const SANTA_VIEW = { w: 562, h: 150 };

/** The swells the team rides on its way up: height in viewBox units, and seconds per swell. */
export const SANTA_SWELL = { rise: 24, period: 9 };

/**
 * A climb from past the left edge to past the right, in long swells, crossing in
 * front of the moon. The swells are fixed in the sky, so each reindeer rises and dips where the
 * one ahead just did and the whole train bends along the track. The
 * line is nudged when the moon is low or far left, so it clears both the hills and the top of the
 * screen. Each grain of stardust lights just after the sleigh passes it.
 */
export function santaRoute(vw: number, vh: number, moon: Pt): SantaRoute {
  const small = vw <= 640;
  const width = small ? 196 : 296;
  const height = (width * SANTA_VIEW.h) / SANTA_VIEW.w;
  const dur = small ? 23 : 32;
  const angle = small ? 11 : 8;
  const slope = Math.tan((angle * Math.PI) / 180);

  const top = vh * 0.07 + (vw - moon.x) * slope;
  const pass = Math.max(Math.min(moon.y, vh * 0.34), top);
  const yAt = (x: number) => pass - (x - moon.x) * slope;
  // start and finish well clear of the edges: the sack and the glow reach beyond the artwork
  const [enter, exit] = [-width * 1.4, vw + width * 0.7]; // of the artwork's left side
  const speed = (exit - enter) / dur; // px/s
  const swell = (x: number) =>
    ((SANTA_SWELL.rise * width) / SANTA_VIEW.w) * Math.sin((2 * Math.PI * (x - moon.x)) / (speed * SANTA_SWELL.period));
  const lag = (u: number) => (moon.x - enter - (u * width) / SANTA_VIEW.w) / speed;
  const corner = (cx: number): Pt => ({ x: cx - width / 2, y: yAt(cx) - height / 2 });

  const r = mulberry32(2412);
  const count = small ? 60 : 140;
  const dust = Array.from({ length: count }, (_, id) => {
    const x = ((id + r()) / count) * vw;
    return {
      id,
      x,
      y: yAt(x) - swell(x) + width * (0.03 + (r() - 0.5) * 0.07),
      s: 1.2 + r() * 1.6,
      delay: (x - enter) / speed, // as the back of the sleigh clears it
      d: 4 + r() * 3,
      star: r() < 0.14,
      dx: 8 + r() * 22,
      dy: 18 + r() * 34,
    };
  });

  return { from: corner(enter + width / 2), to: corner(exit + width / 2), rest: corner(moon.x), angle, dur, width, lag, dust };
}

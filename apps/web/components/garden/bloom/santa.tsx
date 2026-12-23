/**
 * Santa's sleigh for the Christmas Eve sky — a small storybook silhouette in plain cut
 * paper: a sack bigger than its owner, four pairs of reindeer and Rudolph's nose lighting the way.
 * Timing and route live in `lib/garden/bloom/santa.ts`.
 */
import React from 'react';

import { SANTA_SWELL as SWELL, SANTA_VIEW as VIEW, type SantaRoute } from '@/lib/garden/bloom/santa';

export interface SantaState extends SantaRoute {
  run: number;
}

const INK = '#070a1c';
const FAR = '#2a345c'; // the far side of each pair, a shade into the haze

/* ---- the gallop ----
   One stride, posed joint by joint after Muybridge's galloping deer, but with film-reindeer
   timing: a long hang in the outstretched leap, then a quick gather. Angles are degrees; forward is
   negative. Each row is [% of stride, value], smoothed into a loop by `poseAt`. */
const STRIDE = SWELL.period / 10; // s — whole strides per swell, so the two loop together
type Pose = readonly [number, number];
const GAIT = {
  //         leap        hang        sweep       gather      push off
  shoulder: [[0, -64], [16, -58], [38, 0], [58, 40], [80, -22]],
  knee: [[0, 14], [16, 6], [38, 8], [58, 52], [80, 92]],
  hip: [[0, 40], [16, 44], [38, 8], [58, -50], [80, -12]],
  stifle: [[0, 16], [16, 26], [38, 66], [58, 54], [80, 26]],
  hock: [[0, 12], [16, 16], [38, -14], [58, -34], [80, -12]],
  pitch: [[0, -7], [16, -2], [38, 7], [58, 4], [80, -7]],
  rise: [[0, -5], [16, -7], [38, 0], [58, 6], [80, 3]],
  stretch: [[0, 1.05], [16, 1.06], [38, 0.99], [58, 0.93], [80, 0.98]],
  neck: [[0, 9], [16, 5], [38, -5], [58, -5], [80, 5]], // cancels the pitch, so the head stays steady
} satisfies Record<string, readonly Pose[]>;

/** Periodic Catmull-Rom through the poses: no stop at each key, no hitch at the loop. */
function poseAt(keys: readonly Pose[], at: number): number {
  const n = keys.length;
  const key = (i: number): Pose => {
    const [p, v] = keys[((i % n) + n) % n]!;
    return [p + Math.floor(i / n) * 100, v];
  };
  let i = 0;
  while (i < n - 1 && keys[i + 1]![0] <= at) i++;
  const [k0, k1, k2, k3] = [key(i - 1), key(i), key(i + 1), key(i + 2)];
  const h = k2[0] - k1[0];
  const t = (at - k1[0]) / h;
  const m1 = ((k2[1] - k0[1]) / (k2[0] - k0[0])) * h;
  const m2 = ((k3[1] - k1[1]) / (k3[0] - k1[0])) * h;
  return (2 * t ** 3 - 3 * t ** 2 + 1) * k1[1] + (t ** 3 - 2 * t ** 2 + t) * m1 + (3 * t ** 2 - 2 * t ** 3) * k2[1] + (t ** 3 - t ** 2) * m2;
}

const JOINTS = ['shoulder', 'knee', 'hip', 'stifle', 'hock', 'neck'] as const;
type Joint = (typeof JOINTS)[number];
const turn = (joint: Joint, at: number) => `rotate(${poseAt(GAIT[joint], at).toFixed(1)}deg)`;
const leap = (at: number) => {
  const sx = poseAt(GAIT.stretch, at);
  return `translateY(${poseAt(GAIT.rise, at).toFixed(2)}px) rotate(${poseAt(GAIT.pitch, at).toFixed(2)}deg) scale(${sx.toFixed(3)},${(2 - sx).toFixed(3)})`;
};
const frames = (name: string, css: (at: number) => string, steps = 20) =>
  `@keyframes bj-santa-${name}{${Array.from({ length: steps + 1 }, (_, i) => `${+((i * 100) / steps).toFixed(2)}%{transform:${css(((i % steps) * 100) / steps)}}`).join('')}}`;
const GALLOP_KEYFRAMES = [...JOINTS.map((j) => frames(j, (at) => turn(j, at))), frames('leap', leap)].join('\n  ');

/** The inline transform is the outstretched pose, which is what reduced motion rests on. */
const move = (name: Joint | 'leap', delay: number, origin = '0px 0px'): React.CSSProperties => ({
  transform: name === 'leap' ? leap(0) : turn(name, 0),
  transformOrigin: origin,
  animation: `bj-santa-${name} ${STRIDE}s ${delay.toFixed(3)}s linear infinite`,
});

/** Four pairs and Rudolph, climbing in a curve. Each row springs a beat after the one ahead, so the
    leap ripples back down the line; the wobble keeps them from looking like clockwork. */
const ROWS = 5;
const DEER = 0.92;
const TEAM = Array.from({ length: ROWS }, (_, i) => {
  const t = i / (ROWS - 1);
  return {
    x: 198 + i * 77,
    y: 104 - 22 * t ** 1.5,
    tilt: -5.5 * t ** 0.5,
    delay: -STRIDE * (1 + i * 0.2 + 0.05 * Math.sin(i * 2.4)),
  };
});

function ForeLeg({ x, delay }: { x: number; delay: number }) {
  return (
    <g transform={`translate(${x},-3)`}>
      <g style={move('shoulder', delay)}>
        <path d="M-5,-5 C-5,4 -2.4,9 -1.7,15 L1.7,15 C3.4,9 5.4,4 5.4,-5Z" />
        <g transform="translate(0,14)">
          <path style={move('knee', delay)} d="M-1.7,-1 L-1.1,13 L-1.9,17 L2.5,17 L1.2,12.5 L1.7,-1Z" />
        </g>
      </g>
    </g>
  );
}

function HindLeg({ x, delay }: { x: number; delay: number }) {
  return (
    <g transform={`translate(${x},-4)`}>
      <g style={move('hip', delay)}>
        <path d="M-7,-5 C-8,3 -4.4,8 -2.4,13 L2.4,13 C5,8 8.4,3 7,-5Z" />
        <g transform="translate(0,12)">
          <g style={move('stifle', delay)}>
            <path d="M-2.4,-1.4 C-2.6,4 -1.7,8 -1.4,12 L1.4,12 C2.2,8 2.8,3 2.4,-1.4Z" />
            <g transform="translate(0,11)">
              <path style={move('hock', delay)} d="M-1.4,-1 L-1,11 L-1.8,14.5 L2.4,14.5 L1.1,10.5 L1.4,-1Z" />
            </g>
          </g>
        </g>
      </g>
    </g>
  );
}

/* ---- the ride ----
   The track is the only thing scripted. Everything on the sleigh is a damped spring chasing whatever
   carries it — sleigh after the track and the team's tugs, Santa after the sleigh, his hat after
   Santa — so weight, lag and overshoot come out of the simulation. One loop is one swell. */
type Signal = (t: number) => number;
const wave = (t: number, period: number) => Math.cos((2 * Math.PI * t) / period);
const slope: Signal = (t) => -8 * wave(t, SWELL.period); // degrees; nose up is negative
const tug: Signal = (t) => wave(t, STRIDE);

/** Steady-state swing of a spring (`freq` rad/s, `damping` 0–1) whose far end is moved by `target`. */
function follow(target: Signal, freq: number, damping: number): Signal {
  const dt = 0.01;
  const n = Math.round(SWELL.period / dt);
  const out: number[] = [];
  let [x, v] = [target(0), 0];
  for (let i = 0; i < n * 5; i++) {
    v += (freq * freq * (target(i * dt) - x) - 2 * damping * freq * v) * dt;
    x += v * dt;
    if (i >= n * 4) out.push(x);
  }
  return (t) => out[Math.round(t / dt) % n]!;
}

const sleighPitch = follow((t) => slope(t) - 3 * tug(t), 3.2, 0.25);
const sleighSurge = follow((t) => 5 * tug(t), 3.6, 0.25);
const santaPitch = follow(sleighPitch, 4.2, 0.16);
const sackPitch = follow(sleighPitch, 2.8, 0.3); // heavy, so slow to follow
const hatPitch = follow(santaPitch, 5.4, 0.12);

const RIDE_KEYFRAMES = (
  [
    // slower over each crest, quicker through each dip, like anything trading height for speed
    ['swell', (t) => `translate(${(9 * wave(t, SWELL.period)).toFixed(2)}px,${(-SWELL.rise * wave(t - SWELL.period / 4, SWELL.period)).toFixed(2)}px) rotate(${slope(t).toFixed(2)}deg)`],
    ['sleigh', (t) => `translate(${(9 * wave(t, SWELL.period) + sleighSurge(t)).toFixed(2)}px,${(-SWELL.rise * wave(t - SWELL.period / 4, SWELL.period)).toFixed(2)}px) rotate(${sleighPitch(t).toFixed(2)}deg)`],
    ['lean', (t) => `rotate(${(0.9 * (santaPitch(t) - sleighPitch(t))).toFixed(2)}deg)`],
    ['sack', (t) => `rotate(${(0.5 * (sackPitch(t) - sleighPitch(t))).toFixed(2)}deg)`],
    ['hat', (t) => `rotate(${(2 * (hatPitch(t) - santaPitch(t))).toFixed(2)}deg)`],
  ] satisfies [string, (t: number) => string][]
)
  .map(([name, css]) => frames(name, (at) => css((at / 100) * SWELL.period), 80))
  .join('\n  ');

/** `lag` staggers the ride along the train, so each part reaches a crest where the last one did. */
const ride = (name: string, lag: number, origin = '0px 0px'): React.CSSProperties => ({
  animation: `bj-santa-${name} ${SWELL.period}s ${((lag % SWELL.period) - SWELL.period).toFixed(2)}s linear infinite`,
  transformOrigin: origin,
});

function Reindeer({ delay, far, lead }: { delay: number; far?: boolean; lead?: boolean }) {
  const trailing = delay + STRIDE * 0.07; // the far legs land a touch behind the near ones
  const ink = far ? FAR : INK;
  return (
    <g fill={ink} style={move('leap', delay)}>
      <HindLeg x={-16} delay={trailing} />
      <ForeLeg x={24} delay={trailing} />
      <HindLeg x={-19} delay={delay} />
      <ForeLeg x={20} delay={delay} />
      <path d="M-25,-9 C-31,-11 -34,-16 -33,-20 C-28,-19 -25,-15 -23,-11Z" />
      <path d="M-28,-5 C-28,-14 -19,-16 -8,-14 C3,-12 10,-15 17,-20 C27,-22 35,-16 35,-7 C34,0 29,4 21,5 C10,6 2,1 -8,3 C-18,6 -28,4 -28,-5Z" />
      <g style={move('neck', delay, '22px -10px')}>
        <g fill="none" stroke={ink} strokeWidth="2.1" strokeLinecap="round">
          {/* swept back, then arching forward, tines along the outer curve */}
          <path d="M36,-38 C29,-42 19,-48 18,-60 C17.5,-69 23,-76 31,-79 M19.5,-53 C15,-54 11,-57 9.5,-61 M18,-63 C14,-65 11.5,-69 11.5,-73 M21.5,-72 C19.5,-75 19,-79 20.5,-82" />
          <path d="M39,-39 C35,-45 29,-50 29.5,-60 C30,-67 35,-72 42,-73 M30,-56 C27,-58 25.5,-61 25.5,-64 M38,-40 C41,-46 46,-49 52,-48 M45,-48.5 C46,-51 48,-53 50.5,-54" strokeWidth="1.8" />
        </g>
        <path d="M34,-37 C28,-38 25,-41 24,-44 C30,-44 35,-42 37,-38Z" />
        <path d="M6,-13 C15,-18 22,-30 30,-37 C33,-40.5 39,-41.5 43,-38.5 C47,-36.5 51,-35 54.5,-32.5 C57.5,-30 56,-26 52,-26 C49,-25.5 46,-25.5 44,-24.5 C43,-22 44,-19 42,-16 L40.5,-17.5 C40.5,-14 40,-11 37.5,-8 L36.5,-10 C35.5,-6 33.5,-3 30,-1 L29,-3 C25,1 19,-1 16,-4Z" />
        {lead && (
          <>
            <circle cx="56" cy="-30" r="20" fill="url(#bj-santa-nose)" style={{ animation: 'bj-santa-glow 1.8s ease-in-out infinite alternate' }} />
            <circle cx="56" cy="-30" r="3.4" fill="#ff6a55" />
          </>
        )}
      </g>
    </g>
  );
}

/** A pair in harness (Rudolph runs alone). The lines run back to `reins` and `trace`: the row
    behind, or Santa's mitten and the sleigh's prow. */
function Row({ row, lag, reins, trace }: { row: number; lag: number; reins: { x: number; y: number }; trace: { x: number; y: number } }) {
  const { x, y, tilt, delay } = TEAM[row]!;
  const lead = row === ROWS - 1;
  const line = (ax: number, ay: number, to: { x: number; y: number }, sag: number) => {
    const [bx, by] = [to.x - x, to.y - y];
    return `M${ax},${ay} Q${((ax + bx) / 2).toFixed(1)},${((ay + by) / 2 + sag).toFixed(1)} ${bx.toFixed(1)},${by.toFixed(1)}`;
  };
  return (
    <g transform={`translate(${x},${y.toFixed(1)})`}>
      <g style={ride('swell', lag)}>
        {!lead && (
          <g transform={`translate(15,-10) rotate(${tilt.toFixed(1)}) scale(${DEER * 0.95})`}>
            <Reindeer far delay={delay - STRIDE * 0.14} />
          </g>
        )}
        <g fill="none" stroke={INK} strokeWidth="1.5" strokeLinecap="round">
          <path d={line(22, -16, reins, 5)} />
          <path d={line(2, -2, trace, 3)} />
        </g>
        <g transform={`rotate(${tilt.toFixed(1)}) scale(${DEER})`}>
          <Reindeer delay={delay} lead={lead} />
        </g>
      </g>
    </g>
  );
}

/** One plain paper silhouette: no lines inside it, so the outline alone has to say sack, hat, nose,
    beard, belly and reins. */
const ART = {
  sack: 'M25,-25 C6,-26 -12,-14 -18,4 C-22,17 -17,31 -9,40 C-2,47 8,51 18,56 L40,92 H104 L90,58 C96,49 99,35 96,18 C92,-6 72,-26 45,-26Z',
  sackNeck: 'M26,-22 C29,-29 22,-35 14,-38 C21,-41 26,-42 30,-39 C32,-45 38,-46 41,-41 C46,-44 53,-41 57,-37 C49,-35 43,-30 45,-22Z',
  coat: 'M82,112 C74,74 83,47 102,40 C112,37 122,43 127,53 C136,65 146,76 147,90 L130,106 H82Z',
  face: 'M104,20 L126,17 C126,20 127,22.5 130,24 C134.5,26 134,32 129,33 L120,40 L104,38Z',
  beard: 'M103.5,24 C100,38 106,54 119,60 C129,64 141,63 148,55 C142,54 139.5,50 138.5,45 C137,38 132,34 124,33Z',
  arm: 'M108,70 C120,81 137,79 151,66',
  mitten: 'M148,64 C150,57 157,55 161,59 C163,64 160,69 153,71Z',
  hat: 'M126,16 C124,5 119,-5 109,-6 C98,-7 89,0 84.5,11 L91,14 C94,9 98,8 100.5,11 C102.5,14 103,18 103,22Z',
  brim: 'M104.5,21.5 L125.5,17.5',
  sleigh: 'M-8,38 C-2,56 5,77 15,90 C23,99 34,102 49,102 L113,102 C136,102 149,92 156,77 C160,65 165,59 171,59 C176,60 175,67 170,67 C181,71 188,58 179,50 C169,42 156,48 149,61 C142,75 132,82 114,82 L78,82 C58,82 46,76 36,67 C24,56 8,48 -8,38Z',
};

function SleighArt({ width, lag }: Pick<SantaState, 'width' | 'lag'>) {
  const hitch = lag(132);
  return (
    <svg width={width} viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} fill={INK} style={{ display: 'block', overflow: 'visible' }}>
      <defs>
        <radialGradient id="bj-santa-nose">
          <stop offset="0" stopColor="#ff7a5e" stopOpacity=".8" />
          <stop offset=".4" stopColor="#ff5b4c" stopOpacity=".28" />
          <stop offset="1" stopColor="#ff5b4c" stopOpacity="0" />
        </radialGradient>
      </defs>

      {TEAM.map((t, row) => {
        const behind = TEAM[row - 1];
        return (
          <Row
            key={t.x}
            row={row}
            lag={lag(t.x)}
            reins={behind ? { x: behind.x + 22, y: behind.y - 16 } : { x: 121, y: 76 }}
            trace={behind ? { x: behind.x + 2, y: behind.y - 2 } : { x: 128, y: 108 }}
          />
        );
      })}

      {/* the sleigh, towed by its prow; drawn large, then set to scale against the reindeer */}
      <g transform="translate(132,108) scale(.64) translate(-178,-90)">
        <g style={ride('sleigh', hitch, '178px 90px')}>
          <g style={ride('sack', hitch, '48px 84px')}>
            <g transform="translate(-9,2) rotate(-7 48 84) translate(48,84) scale(.88) translate(-48,-84)">
              <path d={ART.sack} />
              <path d={ART.sackNeck} />
            </g>
          </g>
          <g style={ride('lean', hitch, '114px 88px')}>
            <g transform="translate(114,88) scale(1.14) translate(-112,-102)">
              <path d={ART.coat} />
              <path d={ART.face} />
              <path d={ART.beard} />
              <path d={ART.arm} fill="none" stroke={INK} strokeWidth="11" strokeLinecap="round" />
              <path d={ART.mitten} />
              <g style={ride('hat', hitch, '114px 20px')}>
                <path d={ART.hat} />
                <path d={ART.brim} stroke={INK} strokeWidth="6.4" strokeLinecap="round" />
                <circle cx="87" cy="14" r="5" />
              </g>
            </g>
          </g>
          <path d={ART.sleigh} />
          <g fill="none" stroke={INK} strokeLinecap="round">
            <path d="M46,100 L42,121 M114,100 L118,121" strokeWidth="3.4" />
            <path d="M-22,121 L140,121 C170,121 186,108 183,92 C180,83 169,85 170,93" strokeWidth="4" />
          </g>
        </g>
      </g>
    </svg>
  );
}

export function SantaFlight({ santa }: { santa: SantaState }) {
  const { from, to, rest, angle, dur, width, lag, dust } = santa;
  const at = (p: { x: number; y: number }) => `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;
  return (
    <div data-testid="santa-flight" aria-hidden style={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
      {dust.map((p) => (
        <div
          key={p.id}
          className="bj-santa-dust"
          style={{
            position: 'absolute', left: p.x, top: p.y, opacity: 0,
            width: p.s, height: p.s, borderRadius: '50%', background: '#ffe9b4',
            boxShadow: '0 0 6px 1px rgba(255,222,150,.55)',
            animation: `bj-santa-dust ${p.d}s ${p.delay}s linear both`,
            '--dx': `${p.dx}px`, '--dy': `${p.dy}px`,
          } as React.CSSProperties}
        >
          {p.star && (
            <svg width="11" height="11" viewBox="-5 -5 10 10" style={{ position: 'absolute', left: '50%', top: '50%', margin: '-5.5px 0 0 -5.5px' }}>
              <path d="M0,-5 L.9,-.9 5,0 .9,.9 0,5 -.9,.9 -5,0 -.9,-.9Z" fill="#fff3cf" />
            </svg>
          )}
        </div>
      ))}
      <div
        className="bj-santa-rig"
        style={
          {
            position: 'absolute', left: 0, top: 0, width, willChange: 'transform',
            animation: `bj-santa-fly ${dur}s linear both`,
            '--santa-from': at(from), '--santa-to': at(to), '--santa-rest': at(rest),
          } as React.CSSProperties
        }
      >
        <div style={{ position: 'relative', transform: `rotate(${-angle}deg)` }}>
          {/* a breath of moonlit haze, so the ink reads against the dark sky */}
          <div style={{ position: 'absolute', inset: '-185% -28% -185% -48%', background: 'radial-gradient(closest-side, rgba(196,208,255,.36), rgba(196,208,255,.29) 25%, rgba(196,208,255,.17) 50%, rgba(196,208,255,.05) 76%, transparent)' }} />
          <div style={{ position: 'relative', willChange: 'transform' }}>
            <SleighArt width={width} lag={lag} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Appended to BloomMeadow's `<style>`. Reduced motion: a still sleigh resting before the moon. */
export const SANTA_KEYFRAMES = `
  @keyframes bj-santa-fly{from{transform:var(--santa-from)}to{transform:var(--santa-to)}}
  ${GALLOP_KEYFRAMES}
  ${RIDE_KEYFRAMES}
  @keyframes bj-santa-glow{from{opacity:.55}to{opacity:1}}
  /* grains keep a little of the sleigh's speed, lose it to the air, and settle */
  @keyframes bj-santa-dust{0%{opacity:0;transform:translate(calc(var(--dx)*0.00),calc(var(--dy)*0.00)) scale(0.4)}8%{opacity:1;transform:translate(calc(var(--dx)*0.28),calc(var(--dy)*0.05)) scale(1.25)}35%{opacity:.6;transform:translate(calc(var(--dx)*0.77),calc(var(--dy)*0.25)) scale(1.05)}55%{opacity:.85;transform:translate(calc(var(--dx)*0.91),calc(var(--dy)*0.44)) scale(0.9)}100%{opacity:0;transform:translate(calc(var(--dx)*1.00),calc(var(--dy)*1.00)) scale(0.5)}}
  @media (prefers-reduced-motion: reduce){
    .bj-santa-rig{animation:none !important;transform:var(--santa-rest)}
    .bj-santa-dust{display:none}
  }
`;

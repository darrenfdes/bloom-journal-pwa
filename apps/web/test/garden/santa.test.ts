import { describe, expect, it } from 'vitest';

import { isSantaNight, santaRoute } from '@/lib/garden/bloom/santa';

describe('isSantaNight', () => {
  it.each([
    ['just before 8pm on Christmas Eve', new Date(2026, 11, 24, 19, 59), false],
    ['8pm on Christmas Eve', new Date(2026, 11, 24, 20, 0), true],
    ['midnight into Christmas', new Date(2026, 11, 25, 0, 0), true],
    ['just before 5am on Christmas morning', new Date(2026, 11, 25, 4, 59), true],
    ['5am on Christmas morning', new Date(2026, 11, 25, 5, 0), false],
    ['Christmas night', new Date(2026, 11, 25, 21, 0), false],
    ['the small hours of Christmas Eve', new Date(2026, 11, 24, 2, 0), false],
    ['the 24th of another month', new Date(2026, 10, 24, 21, 0), false],
    ['another year', new Date(2031, 11, 24, 22, 0), true],
  ])('%s → %s', (_, now, expected) => {
    expect(isSantaNight(now)).toBe(expected);
  });
});

describe('santaRoute', () => {
  it.each([[375, 812], [1440, 900]])('climbs across the moon, trailing dust edge to edge (%ix%i)', (vw, vh) => {
    const moon = { x: vw * 0.72, y: vh * 0.16 };
    const { from, to, rest, width, dur, dust } = santaRoute(vw, vh, moon);
    // clear of both edges with room for the sack and the glow, so nothing lingers on screen
    expect(from.x).toBeLessThan(-width * 1.3);
    expect(to.x).toBeGreaterThan(vw + width * 0.5);
    expect(to.y).toBeLessThan(from.y);
    expect(rest.x + width / 2).toBeCloseTo(moon.x);
    // the straight line from entry to exit really does pass over the moon
    const t = (rest.x - from.x) / (to.x - from.x);
    expect(from.y + (to.y - from.y) * t).toBeCloseTo(rest.y);
    expect(dust[0]!.x).toBeLessThan(vw * 0.05);
    expect(dust.at(-1)!.x).toBeGreaterThan(vw * 0.95);
    expect(dust.every((p) => p.delay > 0 && p.delay <= dur)).toBe(true);
  });

  it.each([['low on the left', { x: 100, y: 700 }], ['high on the left', { x: 100, y: 40 }]])(
    'stays between the hills and the top of the screen when the moon is %s',
    (_, moon) => {
      const { from, to } = santaRoute(1440, 900, moon);
      const yAt = (x: number) => from.y + ((to.y - from.y) * (x - from.x)) / (to.x - from.x);
      expect(yAt(0)).toBeLessThan(900 * 0.5);
      expect(yAt(1440)).toBeGreaterThan(-10);
    },
  );
});

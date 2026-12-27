import { describe, expect, it } from 'vitest';
import { STEP, W } from '../src/config';
import { GOAL, MAKERS, buyMaker, comeBack, costOf, goldenOf, isKnown, make, newFactory, rateOf, short, tapOf } from '../src/core/factory';
import { EYE, SKY, Sky } from '../src/core/sky';
import { Rng } from '../src/core/rng';

/** Joueur qui tape trois fois par seconde et achète la machine la plus vite remboursée. */
function farm(until: number): { f: ReturnType<typeof newFactory>; t: number } {
  const f = newFactory(0);
  let t = 0;
  for (; f.balls < until && t < 7200; t += 0.5) {
    make(f, rateOf(f) * 0.5 + tapOf(f) * 1.5);
    if (t % 45 === 0 && t > 0) make(f, goldenOf(f));
    if (f.made > until * 6 && until - f.balls < rateOf(f) * 60) continue;
    const list = MAKERS.filter((_, i) => isKnown(f, i)).sort((a, b) => costOf(f, a) / a.rate - costOf(f, b) / b.rate);
    if (costOf(f, list[0]) < until * 0.5) buyMaker(f, list[0]);
  }
  return { f, t };
}

/** Pilote moyen : il vise la machine et glisse vers la place la moins dangereuse. */
function fly(seed: number, stock: number): Sky {
  const s = new Sky(seed, stock);
  const rng = new Rng(seed);
  let tick = 0;
  let to = { x: 0, y: 0 };
  while (s.state === 'playing' && s.time < 400) {
    if (tick++ % 12 === 0) {
      const danger = (x: number, y: number) => s.sparks.reduce((n, k) => {
        const d = Math.min(...[0.1, 0.25, 0.4].map((t) => Math.hypot(k.x + k.vx * t - x, k.y + k.vy * t - y)));
        return n + (d < 14 ? 14 - d : 0);
      }, 0) + s.foes.reduce((n, f) => n + (Math.hypot(f.x - x, f.y + 15 - y) < 24 ? 20 : 0), 0);
      const aim = s.mode === 'fight' ? EYE.x : s.foes[0]?.x ?? W / 2;
      let best = Infinity;
      for (const dx of [-30, -15, 0, 15, 30]) for (const dy of [-15, 0, 15]) {
        const x = Math.max(SKY.left + 15, Math.min(SKY.right - 15, s.ship.x + dx));
        const y = Math.max(190, Math.min(SKY.bottom, s.ship.y + dy));
        const v = danger(x, y) + Math.abs(x - aim) * 0.06 + Math.abs(y - 320) * 0.02 + rng.range(0, 4);
        if (v < best) { best = v; to = { x: x - s.ship.x, y: y - s.ship.y }; }
      }
    }
    s.move(to.x / 12, to.y / 12);
    if (s.sparks.filter((k) => Math.hypot(k.x - s.ship.x, k.y - s.ship.y) < 22).length > 1) s.sweep();
    s.step();
    s.events.length = 0;
  }
  return s;
}

describe('fabrique', () => {
  it('le but arrive en quelques minutes, et rien ne se bloque', () => {
    const { t } = farm(GOAL);
    expect(t).toBeGreaterThan(3 * 60);
    expect(t).toBeLessThan(12 * 60);
  });

  it('la fabrique travaille sans nous, moins vite et pas plus de huit heures', () => {
    const f = newFactory(0);
    f.owned.four = 2;
    expect(comeBack(structuredClone(f), 30_000)).toBe(0);
    expect(comeBack(structuredClone(f), 3600_000)).toBe(28 * 3600);
    expect(comeBack(structuredClone(f), 3600_000 * 100)).toBe(28 * 3600 * 8);
  });

  it('écrit les grands nombres en court', () => {
    expect([short(999), short(12400), short(3_240_000), short(5.1e9)]).toEqual(['999', '12 400', '3,2 M', '5,1 Md']);
  });
});

describe('machine du ciel', () => {
  it('se gagne avec le tas demandé, et plus facilement avec un plus gros', { timeout: 60000 }, () => {
    const run = (stock: number) => Array.from({ length: 10 }, (_, i) => fly(i, stock));
    const small = run(GOAL);
    const big = run(GOAL * 100);
    const won = (l: Sky[]) => l.filter((s) => s.state === 'won').length;
    const mean = (l: Sky[]) => l.reduce((n, s) => n + s.fuel, 0) / l.length;
    expect(won(small)).toBeGreaterThanOrEqual(4);
    expect(won(small)).toBeLessThanOrEqual(9);
    expect(won(big)).toBe(10);
    expect(mean(big)).toBeGreaterThan(mean(small));
  });

  it('un coup de raquette renvoie les tirs proches, et être touché coûte des balles', () => {
    const s = new Sky(1, GOAL);
    s.sparks.push({ id: 999, x: s.ship.x + 10, y: s.ship.y - 10, vx: 0, vy: 0, r: 3 });
    expect(s.sweep()).toBe(true);
    expect(s.sparks.length).toBe(0);
    expect(s.sweep()).toBe(false);
    const before = s.fuel;
    s.sparks.push({ id: 998, x: s.ship.x, y: s.ship.y, vx: 0, vy: 0, r: 3 });
    s.step();
    expect(before - s.fuel).toBeGreaterThan(0.03);
    for (let i = 0; i < 1 / STEP; i++) s.step();
    expect(s.balls).toBeLessThan(GOAL);
  });
});

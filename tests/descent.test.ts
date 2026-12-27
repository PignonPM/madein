import { describe, expect, it } from 'vitest';
import { STEP } from '../src/config';
import { BOONS, FLOORS, LAYERS, climbBack, descend, finds, isBottom, kitOf, newDescent, type Find } from '../src/core/descent';
import { ARENA, CENTER, EMPTY_KIT, NO_BOONS, PAD_BONUS, Portal, REACH, SIDES, SIDE_IDS, type Kit, type SideId } from '../src/core/portal';
import { Rng } from '../src/core/rng';
import { wrap } from '../src/core/wrap';

const gap = (b: { x: number; y: number }, side: SideId) => ({ left: b.x - ARENA.left, right: ARENA.right - b.x, top: b.y - ARENA.top, bottom: ARENA.bottom - b.y })[side];

/** Joueur moyen : une main limitée, un peu d'erreur, et un coup puissant de temps en temps. */
function play(p: Portal, seed: number): Portal {
  const rng = new Rng(seed);
  const hand = 420 * STEP;
  let off = 0;
  while (p.state === 'playing' && p.time < 400) {
    if (p.waiting) p.launch();
    const near = (b: { x: number; y: number }) => [...SIDE_IDS].sort((q, r) => gap(b, q) - gap(b, r))[0];
    const b = [...p.balls].sort((q, r) => gap(q, near(q)) - gap(r, near(r)))[0];
    if (b) {
      const side = near(b);
      const along = SIDES[side].nx ? (b.y + off - CENTER.y) / REACH.y : (b.x + off - CENTER.x) / REACH.x;
      p.move(p.aim + Math.max(-hand, Math.min(hand, CENTER.x + along * REACH.x * (side === 'top' || side === 'left' ? -1 : 1) - p.aim)));
      if (gap(b, side) < 20 && rng.chance(0.03)) p.swing();
    }
    p.step();
    for (const e of p.events.splice(0)) if (e.type === 'paddle') off = rng.range(-20, 20);
  }
  return p;
}
const KIT: Kit = { pads: ['forge', 'courant', 'brasier'], balls: ['chair', null, null] };

describe('descente', () => {
  it('chaque étage se gagne souvent avec trois vies, et dure de plus en plus', { timeout: 60000 }, () => {
    const median = (l: number[]) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
    // Avec trois bonus gagnés à l'acte 1, puis sans aucun : plus dur, mais jamais impossible.
    const report = [KIT, EMPTY_KIT].flatMap((kit) => FLOORS.map(({ depth }) => {
      const games = Array.from({ length: 7 }, (_, i) => play(new Portal(i, kit, depth, { ...NO_BOONS, wide: 1 }), i));
      return { won: games.filter((g) => g.state === 'won').length, time: Math.round(median(games.map((g) => g.time))), lost: games.reduce((n, g) => n + 3 - g.lives, 0) / 7 };
    }));
    for (const [i, r] of report.entries()) {
      expect(r.won, `étage ${i + 1}`).toBeGreaterThanOrEqual(2);
      expect(r.time, `étage ${i + 1}`).toBeLessThan(200);
    }
    expect(report.at(-1)!.time).toBeGreaterThan(report[0].time);
  });

  it('on descend jusqu\'au fond, et une chute ramène à l\'entrée de la couche', () => {
    const d = newDescent(5, KIT);
    const lives = d.lives;
    while (!isBottom(d)) {
      const list = finds(d, KIT);
      expect(list.length).toBe(3);
      expect(new Set(list.map((f) => JSON.stringify(f))).size).toBe(3);
      descend(d, list[0] as Find);
    }
    expect(d.floor).toBe(FLOORS.length - 1);
    expect(kitOf(d, KIT).pads.length).toBe(6);
    const e = newDescent(5, KIT);
    descend(e, { boon: 'wide' });
    descend(e, { boon: 'life' });
    e.lives = 0;
    climbBack(e);
    expect([e.floor, e.lives, e.boons.wide, e.falls]).toEqual([0, lives, 0, 1]);
  });

  it('un coup au bon moment frappe plus fort, traverse, puis la balle reprend sa vitesse', () => {
    const p = new Portal(1, EMPTY_KIT);
    p.launch();
    const b = p.balls[0];
    const meet = () => Object.assign(b, { x: p.pad('bottom'), y: ARENA.bottom - 12, vx: 0, vy: b.speed });
    meet();
    p.swing();
    const speed = b.speed;
    p.step();
    p.step();
    expect(p.events.some((e) => e.type === 'smash')).toBe(true);
    expect(b.speed).toBeGreaterThan(speed * 1.2);
    for (let i = 0; i < 500 && b.smash > 0; i++) p.step();
    expect(b.smash).toBe(0);
    expect(b.speed).toBeLessThan(speed * 1.2);
  });

  it('une braise renvoyée blesse le noyau, une braise reçue rétrécit les raquettes', () => {
    for (const swing of [true, false]) {
      const p = new Portal(1, EMPTY_KIT);
      p.launch();
      const hp = p.coreHp;
      const half = p.half;
      p.bricks = [];
      p.balls[0].vx = p.balls[0].vy = 0;
      Object.assign(p.balls[0], { x: 60, y: 120 });
      p.embers.push({ id: 900, x: p.pad('bottom'), y: ARENA.bottom - 20, vx: 0, vy: 95, back: false });
      if (swing) p.swing();
      for (let i = 0; i < 150; i++) p.step();
      if (swing) expect(p.coreHp).toBeLessThan(hp);
      else expect(p.half).toBeLessThan(half);
    }
  });

  it('les textes tiennent dans leurs cadres', () => {
    for (const l of LAYERS) for (const t of [l.rule, l.tale]) expect(wrap(t, 26).split('\n').length, t).toBeLessThanOrEqual(4);
    for (const b of Object.values(BOONS)) {
      expect(b.name.length).toBeLessThanOrEqual(18);
      expect(wrap(b.desc, 22).split('\n').length, b.desc).toBeLessThanOrEqual(3);
    }
    for (const t of Object.values(PAD_BONUS)) expect(wrap(t, 22).split('\n').length, t).toBeLessThanOrEqual(3);
  });
});

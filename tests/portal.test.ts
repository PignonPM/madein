import { describe, expect, it } from 'vitest';
import { ARENA, BALL_BONUS, CENTER, CORE_HP, CORE_STAGES, EMPTY_KIT, PAD_BONUS, PORTAL_LIVES, Portal, REACH, SIDES, SIDE_IDS, type Kit, type SideId } from '../src/core/portal';
import { STEP } from '../src/config';
import { FAMILIES, type FamilyId } from '../src/core/families';
import { Rng } from '../src/core/rng';
import { bestFamilies, newRun } from '../src/core/run';
import { itemsOf } from '../src/core/upgrades';
import { wrap } from '../src/core/wrap';

const ALL = Object.keys(FAMILIES) as FamilyId[];
const gap = (b: { x: number; y: number }, side: SideId) => ({ left: b.x - ARENA.left, right: ARENA.right - b.x, top: b.y - ARENA.top, bottom: ARENA.bottom - b.y })[side];

/** Joueur simulé : il cherche la place qui met la raquette du bord le plus proche sous la balle, à la vitesse d'une main, avec un peu d'erreur. */
function play(seed: number, kit: Kit = EMPTY_KIT, handSpeed = 420, error = 20) {
  const p = new Portal(seed, kit);
  const rng = new Rng(seed + 99);
  const met = new Set<SideId>();
  let most = 0;
  let off = 0;
  let bad = 0;
  while (p.state === 'playing' && p.time < 300) {
    if (p.waiting) p.launch();
    const near = (b: { x: number; y: number }) => [...SIDE_IDS].sort((q, r) => gap(b, q) - gap(b, r))[0];
    const b = [...p.balls].sort((q, r) => gap(q, near(q)) - gap(r, near(r)))[0];
    if (b) {
      const side = near(b);
      const along = SIDES[side].nx ? (b.y + off - CENTER.y) / REACH.y : (b.x + off - CENTER.x) / REACH.x;
      const to = CENTER.x + along * REACH.x * (side === 'top' || side === 'left' ? -1 : 1);
      p.move(p.aim + Math.max(-handSpeed * STEP, Math.min(handSpeed * STEP, to - p.aim)));
    }
    p.step();
    most = Math.max(most, p.balls.length);
    for (const o of p.balls) if (!Number.isFinite(o.x + o.y + o.vx + o.vy) || (!o.stuck && Math.abs(Math.hypot(o.vx, o.vy) - o.speed) > 0.01)) bad++;
    for (const e of p.events.splice(0)) if (e.type === 'paddle') { met.add(e.side); off = rng.range(-error, error); }
  }
  return { p, met, most, bad };
}
const median = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
const pads = (...f: FamilyId[]): Kit => ({ pads: f, balls: [null, null, null] });
const balls = (...f: FamilyId[]): Kit => ({ pads: [null, null, null], balls: f });

describe("essai de l'acte 2", () => {
  it('sans aucun bonus, une main attentive gagne souvent, et les quatre raquettes servent', () => {
    const games = Array.from({ length: 12 }, (_, i) => play(i));
    expect(games.filter((g) => g.p.state === 'won').length).toBeGreaterThanOrEqual(9);
    for (const { p, met, bad } of games) {
      expect(bad).toBe(0);
      expect(p.time).toBeLessThan(300);
      expect(met.size).toBeGreaterThanOrEqual(2);
    }
    expect(median(games.map((g) => g.p.time))).toBeLessThan(150);
  });

  it('chaque bonus se joue sans blocage, et aucun ne rallonge la partie', { timeout: 60000 }, () => {
    const bare = median(Array.from({ length: 9 }, (_, i) => play(i).p.time));
    const slow: string[] = [];
    for (const f of ALL) {
      for (const [name, kit] of [['raquette', pads(f)], ['balle', balls(f)]] as const) {
        const games = Array.from({ length: 7 }, (_, i) => play(i, kit));
        for (const g of games) expect(g.bad + (g.p.time >= 300 ? 1 : 0), `${name} ${f}`).toBe(0);
        // Les Horlogers ralentissent le temps : la partie dure plus longtemps, c'est leur effet.
        if (f !== 'horloge' && median(games.map((g) => g.p.time)) > bare * 1.25) slow.push(`${name} ${f}`);
      }
    }
    expect(slow).toEqual([]);
  });

  it('un geste à gauche écarte les raquettes comme prévu, un geste à droite fait l\'inverse', () => {
    const p = new Portal(1);
    p.move(ARENA.left);
    expect([p.pad('bottom') < CENTER.x, p.pad('top') > CENTER.x, p.pad('left') > CENTER.y, p.pad('right') < CENTER.y]).toEqual([true, true, true, true]);
    p.move(ARENA.right);
    expect([p.pad('bottom') > CENTER.x, p.pad('top') < CENTER.x, p.pad('left') < CENTER.y, p.pad('right') > CENTER.y]).toEqual([true, true, true, true]);
  });

  it('sans bouger, on finit par perdre', () => {
    expect(play(3, EMPTY_KIT, 0).p.state).toBe('lost');
  });

  it('les quatre raquettes donnent tous leurs bonus à la balle, celle du bas comprise', () => {
    for (const side of SIDE_IDS) {
      const p = new Portal(1, pads('forge', 'brasier', 'courant'));
      p.launch();
      const { nx, ny } = SIDES[side];
      Object.assign(p.balls[0], {
        x: nx ? (nx > 0 ? ARENA.left + 14 : ARENA.right - 14) : CENTER.x, y: ny ? (ny > 0 ? ARENA.top + 14 : ARENA.bottom - 14) : CENTER.y,
        vx: -nx * 155, vy: -ny * 155,
      });
      for (let i = 0; i < 6; i++) p.step();
      expect(p.balls[0].powers, side).toEqual(['forge', 'brasier', 'courant']);
      expect(p.balls[0].vx * nx + p.balls[0].vy * ny).toBeGreaterThan(0);
    }
  });

  it('les bonus se cumulent : une balle fantôme qui explose et foudroie vide le mur plus vite, sans blocage', () => {
    const left = (kit: Kit) => median(Array.from({ length: 7 }, (_, i) => {
      const { p, bad } = play(i, kit);
      expect(bad).toBe(0);
      expect(p.time).toBeLessThan(300);
      return p.time;
    }));
    expect(left(pads('spectre', 'brasier', 'courant'))).toBeLessThan(left(pads('courant')));
  });

  it('à chaque palier, le mur se reforme et le noyau ne craint rien un instant', () => {
    const p = new Portal(1);
    p.bricks = [];
    const hit = () => { p.shots.push({ id: 999, x: CENTER.x, y: CENTER.y, vx: 0, vy: 0 }); p.step(); };
    for (let i = 0; i < CORE_HP / CORE_STAGES; i++) hit();
    expect(p.coreHp).toBe(CORE_HP - CORE_HP / CORE_STAGES);
    expect(p.bricks.length).toBe(new Portal(1).bricks.length);
    hit();
    expect(p.coreHp).toBe(CORE_HP - CORE_HP / CORE_STAGES);
    expect(p.events.some((e) => e.type === 'reform')).toBe(true);
  });

  it('une balle qui sort coûte une vie, sauf quand le Bounce la renvoie', () => {
    for (const [kit, lives] of [[EMPTY_KIT, PORTAL_LIVES - 1], [balls('rebond'), PORTAL_LIVES]] as const) {
      const p = new Portal(1, kit);
      p.launch();
      Object.assign(p.balls[0], { x: ARENA.left - 7, y: 120, vx: -155, vy: 0 });
      p.step();
      expect(p.lives).toBe(lives);
    }
  });

  it('les bonus de balle changent bien le départ', () => {
    expect(new Portal(1, balls('comptoir')).lives).toBe(PORTAL_LIVES + 1);
    expect(new Portal(1, balls('maudit')).lives).toBe(PORTAL_LIVES - 1);
    expect(new Portal(1, balls('souche')).balls.length).toBe(2);
    expect(new Portal(1, balls('horloge')).balls[0].speed).toBeLessThan(new Portal(1).balls[0].speed);
    expect(new Portal(1, balls('chair')).radius).toBeGreaterThan(new Portal(1).radius);
  });

  it('chaque texte de bonus tient en trois lignes', () => {
    for (const f of ALL) for (const t of [PAD_BONUS[f], BALL_BONUS[f]]) expect(wrap(t, 26).split('\n').length, t).toBeLessThanOrEqual(3);
  });

  it('une victoire propose les familles les plus avancées', () => {
    const run = newRun(4);
    expect(bestFamilies(run)).toEqual([]);
    run.owned = Object.fromEntries([...itemsOf('brasier').slice(0, 4), ...itemsOf('atome').slice(0, 2), ...itemsOf('forge').slice(0, 1)].map((u) => [u.id, 1]));
    expect(bestFamilies(run).slice(0, 2)).toEqual(['brasier', 'atome']);
  });
});

import { describe, expect, it } from 'vitest';
import { BRICK, FIELD, MAX_LIVES, PADDLE_Y, STEP } from '../src/config';
import { FREQUENT, SHUFFLED, SIGNS, encode, glyphOf, signCost } from '../src/core/cipher';
import { GLYPHS } from '../src/gfx/icons';
import { ALWAYS, DRAWN_FAMILIES, FAMILIES, type FamilyId } from '../src/core/families';
import { SYNERGIES, TIERS } from '../src/core/synergies';
import { EVENTS, canChoose } from '../src/core/events';
import { CHAPTERS } from '../src/core/chapters';
import { LAYOUTS, buildBoss, buildLevel, type LevelDef } from '../src/core/levels';
import { MAP_ROWS, buildMap } from '../src/core/map';
import { BALLS, CRAFTS, NO_GEAR, PADDLES, equip } from '../src/core/meta';
import { AFTER_BOSS, ART, BOTTOM, BRICKS, DEFEAT, ENDING, HOLE, INTRO, LETTER, LIFTOFF, OMENS, PORTAL, TOUR, TRACES, VILLAGE } from '../src/core/story';
import { LAST_BRICK, WALL, canStrike } from '../src/core/wall';
import { PLACES } from '../src/core/places';
import { Rng } from '../src/core/rng';
import { clock, levelScore } from '../src/core/score';
import { TALES, taleDone, taleEvent, taleText } from '../src/core/tales';
import {
  backToMap, camp, friendAt, inRun, kindAt, canHeal, canLeave, chooseEvent, choices, currentLevel, enterNode, heal, healPrice, isBoss, isDone, isFinal, mapOf, maxLives, newRun, openShop, preview, priceOf, reroll, rerollPrice, revive, statsOf, take, tinkerTarget, type RunState,
} from '../src/core/run';
import { UPGRADES, computeStats, describe as effectAt, drawOffers, familyRank, familyTier, isAvailable, isDuo, itemsOf, levelsOf, newTiers, upgradeById, type Owned, type Stats } from '../src/core/upgrades';
import { wrap } from '../src/core/wrap';
import { CALLING, announced, lootFamily, rollRoads } from '../src/core/run';
import { STYLES, STYLE_AT } from '../src/core/styles';
import { World, type Ball } from '../src/core/world';

/** Joue un niveau avec un robot qui suit la balle la plus basse, avec une erreur de visée. */
function playLevel(run: RunState, maxSeconds = 400) {
  const result = play(currentLevel(run), statsOf(run), run.seed + run.row * 97, run.coins, maxSeconds);
  run.coins = result.coins;
  return result;
}

function play(level: LevelDef, stats: Stats, seed: number, coins = 0, maxSeconds = 400) {
  const rng = new Rng(seed);
  const world = new World(level, stats, rng, coins);
  let time = 0;
  let error = 0;
  let invalid = 0;
  let decided = false;
  while (!world.done && time < maxSeconds) {
    if (world.canLaunch) world.launch();
    world.stopTime();
    let low = null;
    for (const b of world.balls) if (b.vy > 0 && (!low || b.y > low.y)) low = b;
    if (low) world.movePaddle(world.paddle.x + Math.max(-4, Math.min(4, low.x + error - world.paddle.x)));
    // Il donne un coup sur deux environ, parfois à contretemps.
    if (!low || low.y < 300) decided = false;
    else if (!decided && low.y > 340) {
      decided = true;
      if (rng.chance(0.45)) world.swing();
    }
    world.step(STEP);
    time += STEP;
    for (const e of world.events) {
      if (e.type === 'paddle') error = rng.range(-0.55, 0.55) * world.paddle.w;
    }
    world.events = [];
    // Un seul expect à la fin : en appeler un par pas rendrait le test très lent.
    for (const b of world.balls) {
      const inside = b.x >= FIELD.left && b.x <= FIELD.right && b.y >= FIELD.top;
      const steady = b.stuck !== null || Math.abs(Math.hypot(b.vx, b.vy) - b.speed) < 0.001;
      if (!inside || !steady) invalid++;
    }
  }
  expect(invalid, 'balles hors du terrain ou à vitesse incohérente').toBe(0);
  return { done: world.done, time, coins: world.coins };
}

/** Joue une run entière en choisissant son chemin au hasard, sans tenir compte des vies. */
function playRun(seed: number, onLevel: (run: RunState, result: ReturnType<typeof playLevel>) => void): RunState {
  const run = newRun(seed);
  const rng = new Rng(seed);
  for (;;) {
    expect(enterNode(run, rng.pick(choices(run)))).toBe(true);
    if (run.phase === 'level') {
      onLevel(run, playLevel(run));
      if (isFinal(run)) return run;
      openShop(run);
    }
    if (run.phase === 'event') chooseEvent(run, 0) ?? chooseEvent(run, 1);
    else if (run.phase === 'camp') expect(camp(run, 'tinker') || camp(run, 'dig')).toBe(true);
    else {
      shopLikeAPlayer(run);
      backToMap(run);
    }
  }
}

/** Achète comme un joueur : suit ses familles, prend les duos, relance s'il est riche. */
function shopLikeAPlayer(run: RunState) {
  const shop = openShop(run);
  const value = (id: string) => (isDuo(upgradeById(id)) ? 99 : familyRank(run.owned, upgradeById(id).families[0]));
  for (let guard = 0; guard < 12; guard++) {
    const left = shop.offers.flatMap((id, i) => (id && run.coins >= priceOf(run, id) ? [{ id, i }] : [])).sort((a, b) => value(b.id) - value(a.id));
    if (left.length > 0 && take(run, left[0].i)) continue;
    if (isDone(run, shop) || run.coins < rerollPrice(shop) + 25 || !reroll(run)) break;
  }
}

/** Toutes les rencontres suivies possibles, selon les choix passés. */
const ALL_TALES = TALES.flatMap((t) => ['', '0', '1', '00', '01', '10', '11', '000', '001', '010', '011', '100', '101', '110', '111'].map((k) => taleEvent(`${t.id}-${k}`)!));

const median = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

describe('niveaux', () => {
  it('ont tous 11 colonnes, des symboles connus et un lieu', () => {
    for (const l of LAYOUTS) {
      expect(PLACES[l.place], l.place).toBeDefined();
      for (const r of l.rows) expect(r, l.place).toMatch(new RegExp(`^[1-4#BCTRMAGWSFOUHY.]{${BRICK.cols}}$`));
    }
  });

  it('ne reviennent pas deux fois dans une run', () => {
    for (let seed = 0; seed < 50; seed++) {
      const run = newRun(seed);
      const rng = new Rng(seed);
      while (!isFinal(run)) {
        enterNode(run, rng.pick(choices(run)));
        if (isBoss(run) && !isFinal(run)) run.phase = 'reward';
        backToMap(run);
      }
      expect(new Set(run.seen).size).toBe(run.seen.length);
      expect(run.seen.length).toBeGreaterThanOrEqual(12);
    }
  });
});

describe('carte', () => {
  it('mène toujours au boss, sans impasse ni croisement', () => {
    for (let seed = 0; seed < 300; seed++) {
      const map = buildMap(seed);
      expect(map.length).toBe(MAP_ROWS);
      expect(map[0].every((n) => n.kind === 'combat')).toBe(true);
      map.slice(0, -1).forEach((row, y) => {
        for (const n of row) {
          expect(n.next.length).toBeGreaterThan(0);
          for (const c of n.next) {
            const to = map[y + 1].find((m) => m.col === c);
            expect(to).toBeDefined();
            const stop = (k: string) => k === 'market' || k === 'camp' || k === 'event' || k === 'friend';
            expect(stop(n.kind) && stop(to!.kind)).toBe(false);
            if (y < MAP_ROWS - 2) expect(row.some((m) => m !== n && m.next.some((d) => (m.col - n.col) * (d - c) < 0))).toBe(false);
          }
        }
        if (y > 0) for (const n of row) expect(map[y - 1].some((m) => m.next.includes(n.col))).toBe(true);
      });
    }
  });

  it("refuse une étape qui n'est pas reliée", () => {
    const run = newRun(1);
    expect(enterNode(run, buildMap(1)[1][0])).toBe(false);
    expect(run.row).toBe(-1);
  });
});

describe('simulation', () => {
  it('se termine toujours, quelles que soient les reliques', { timeout: 60000 }, () => {
    const times = Array.from({ length: MAP_ROWS * CHAPTERS.length }, () => [] as number[]);
    for (let seed = 1; seed <= 14; seed++) {
      playRun(seed, (run, r) => {
        expect(r.done, `graine ${seed}, étape ${run.row + 1}, ${JSON.stringify(run.owned)}`).toBe(true);
        times[(run.chapter - 1) * MAP_ROWS + run.row].push(r.time);
      });
    }
    // Un niveau doit rester nerveux, même pour un robot maladroit.
    times.forEach((t, i) => t.length > 0 && expect(median(t), `étape ${i}`).toBeLessThan(i % MAP_ROWS === MAP_ROWS - 1 ? 140 : 110));
  });

  it('chaque relique seule laisse le niveau finissable', { timeout: 30000 }, () => {
    for (const u of UPGRADES) {
      const run = newRun(5);
      Object.assign(run, { row: 2, col: buildMap(5)[2][0].col, phase: 'level', seen: ['bureau'] });
      run.owned = { [u.id]: u.max };
      expect(playLevel(run).done, u.id).toBe(true);
    }
  });

  it('garde les bonus temporaires après une vie perdue', () => {
    const world = new World(buildLevel(1, 0, 0, 'peage'), computeStats({}), new Rng(1));
    world.powers.shield = 0;
    world.launch();
    world.applyPower('wide', 0, 0);
    world.applyPower('power', 0, 0);
    const wide = world.paddle.w;
    Object.assign(world.balls[0], { x: 20, y: 400, vx: 0, vy: world.balls[0].speed });
    world.movePaddle(200);
    for (let i = 0; i < 120 && !world.canLaunch; i++) world.step(STEP);
    expect(world.events.some((e) => e.type === 'lifeLost')).toBe(true);
    expect(world.paddle.w).toBe(wide);
    expect(world.powers.power).toBe(1);
  });
});

/** Petit niveau sur mesure, avec une balle tenue à l'écart pour ne pas fausser la mesure. */
function lab(rows: string[], owned: Owned = {}, hpScale = 1) {
  const world = new World({ place: PLACES.peage, rows, ballSpeed: 200, hpScale, shields: 0, belts: {}, boss: null }, computeStats(owned), new Rng(3));
  world.launch();
  const run = (seconds: number, stop = () => false) => {
    for (let t = 0; t < seconds && !stop() && !world.done; t += STEP) {
      Object.assign(world.balls[0], { x: 40, y: 280 });
      world.step(STEP);
    }
  };
  const at = (col: number, row: number) => world.bricks.find((b) => b.col === col && b.row === row);
  /** Fait frapper une brique par une balle. */
  const hit = (col: number, row: number) => (world as unknown as { strike(b: unknown, k: unknown): void }).strike(world.balls[0], at(col, row));
  return { world, run, at, hit };
}

describe('briques spéciales', () => {
  it('le routeur répare ses voisines, sans dépasser leur maximum', () => {
    const { run, at, world } = lab(['...3R3.....', '...........', '22222222222']);
    at(3, 0)!.hp = 1;
    run(30, () => at(3, 0)!.hp === 3);
    expect(at(3, 0)!.hp).toBe(3);
    expect(world.bricks.every((b) => b.hp <= b.maxHp)).toBe(true);
  });

  it("l'imprimante bourre la raquette, qui reprend ensuite sa taille", () => {
    const { run, world } = lab(['.....T.....', '22222.22222']);
    run(20, () => world.jam > 0);
    expect(world.paddle.w).toBe(36);
    world.movePaddle(20);
    run(4.2);
    expect(world.paddle.w).toBe(52);
  });

  it('les boulons tombent tout droit', () => {
    const { world, run } = lab(['.....C.....', '22222222222']);
    (world as unknown as { damage(b: unknown, n: number, s: string): void }).damage(world.bricks[0], 99, 'ball');
    const xs = world.coinsFalling.map((c) => c.x);
    expect(xs.length).toBeGreaterThanOrEqual(3);
    run(1);
    expect(world.coinsFalling.map((c) => c.x)).toEqual(xs);
  });

  it('le champignon fait pousser des briques, en nombre limité', () => {
    const { run, world } = lab(['...........', '.....M.....', '...........', '22222222222']);
    run(60);
    expect(world.bricks.filter((b) => b.kind === 'moss').length).toBe(5);
  });
});

describe('score et histoires', () => {
  it('le score récompense la vitesse et les vies', () => {
    expect(levelScore('combat', 1, 30, 3)).toEqual({ time: 600, lives: 300, total: 900 });
    expect(levelScore('combat', 2, 300, 2)).toEqual({ time: 0, lives: 400, total: 400 });
    expect(clock(65.4)).toBe('1:05');
  });

  it('un personnage est à portée à chaque chapitre, et chacun une fois par run', () => {
    for (let seed = 0; seed < 60; seed++) {
      const run = newRun(seed, '', undefined, { ilo: [0, 1], lueur: [0, 0, 0, 0] });
      const rng = new Rng(seed);
      while (!isFinal(run)) {
        if (run.row === -1 && run.chapter === 1) expect(mapOf(run).flat().some((n) => friendAt(run, n))).toBe(true);
        const open = choices(run);
        const node = open.find((n) => friendAt(run, n)) ?? rng.pick(open);
        const friend = friendAt(run, node);
        enterNode(run, node);
        if (friend) expect(run.event!.split('-')[0]).toBe(friend);
        if (isBoss(run) && !isFinal(run)) run.phase = 'reward';
        backToMap(run);
      }
      const met = run.met.filter((id) => taleEvent(id));
      expect(new Set(met.map((id) => id.split('-')[0])).size).toBe(met.length);
      expect(met.filter((id) => id.startsWith('ilo')).every((id) => id === 'ilo-01')).toBe(true);
      expect(met.some((id) => id.startsWith('lueur'))).toBe(false);
    }
    // Toutes les histoires finies : les visages laissent place aux signaux inconnus.
    const all = Object.fromEntries(TALES.map((t) => [t.id, [0, 0, 0, 0]]));
    const rich = newRun(1, '', undefined, all);
    expect(mapOf(rich).flat().every((n) => kindAt(rich, n) !== 'friend')).toBe(true);
    const poor = newRun(1);
    expect([rich.coins - poor.coins, rich.revives - poor.revives, Object.keys(rich.owned).length]).toEqual([20, 1, 1]);
    expect(openShop({ ...rich, row: 0, col: mapOf(rich)[0][0].col, phase: 'level' }).freeRerolls).toBe(1);
  });

  it('les personnages se souviennent, et leur histoire tient sur une page', () => {
    const lines = (t: string) => wrap(t.replace(/[{}]/g, ''), 26).split('\n').length;
    for (const t of TALES) {
      expect(t.steps.length).toBe(4);
      const first = (k: string) => taleEvent(`${t.id}-${k}`)!;
      expect(first('0').text).not.toBe(first('1').text);
      expect(first('000').choices.map((c) => c.label)).not.toEqual(first('100').choices.map((c) => c.label));
      expect(first('000').choices.length).toBe(2);
      expect(taleDone({ [t.id]: [0, 0, 0] }, t.id)).toBe(false);
      for (let k = 0; k < 8; k++) {
        const picks = [k & 1, (k >> 1) & 1, (k >> 2) & 1];
        const height = t.steps.reduce((sum, st, i) => sum + lines(taleText(st, picks[i - 1])) * 12 + 21, 44);
        expect(height, t.id + picks).toBeLessThan(375);
      }
    }
  });
});

describe('synergies', () => {
  it('une brique irradiée subit plus de dégâts', () => {
    const { hit, at } = lab(['4444.......'], { montre: 1 }, 10);
    hit(0, 0);
    expect(at(0, 0)!.hp).toBe(38); // 1 dégât + 1 dose
    hit(0, 0);
    expect(at(0, 0)!.hp).toBe(35); // 1 dégât + 2 doses
  });

  it('le chat luisant propage les doses aux voisines', () => {
    const { hit, at } = lab(['14.........'], { montre: 1, chat: 2 });
    hit(0, 0);
    expect(at(1, 0)!.dose).toBe(1);
  });

  it('le fût jaune déclenche une explosion nucléaire à dose maximale', () => {
    const { hit, world, run } = lab(['44444444444'], { montre: 3, fut: 1 }, 10);
    hit(5, 0);
    hit(5, 0);
    world.events = [];
    run(0.3);
    expect(world.events.some((e) => e.type === 'nuke')).toBe(true);
  });

  it('le court-circuit fait exploser une brique en feu', () => {
    const { world, run, at } = lab(['4..........'], { television: 1, 'd-circuit': 1 }, 10);
    at(0, 0)!.burn = 99;
    run(4.3);
    expect(world.events.some((e) => e.type === 'blast')).toBe(true);
  });
});

describe('temps, corps et forge', () => {
  const setup = (owned: Owned) => {
    const { world, at } = lab(['22222222222'], owned, 50);
    const ball = world.balls[0];
    const drive = (seconds: number) => { for (let t = 0; t < seconds; t += STEP) world.step(STEP); };
    return { world, at, ball, drive };
  };

  it("l'oeil fige balles et papiers, puis se recharge", () => {
    const { world, ball, drive } = setup({ oeil: 1 });
    world.sheets.push({ id: 999, x: 40, y: 100, mold: false });
    expect(world.stopTime()).toBe(true);
    const y = ball.y;
    drive(1.9);
    expect([ball.y, world.sheets[0].y]).toEqual([y, 100]);
    expect(world.stopTime()).toBe(false);
    drive(0.3);
    expect(ball.y).not.toBe(y);
    expect(setup({}).world.stopTime()).toBe(false);
  });

  it('le coucou rend la dernière balle, une seule fois', () => {
    const { world, ball, drive } = setup({ coucou: 1 });
    const drop = () => { Object.assign(world.balls[0] ?? ball, { x: 20, y: 430, vx: 0, vy: ball.speed }); world.movePaddle(200); drive(0.15); };
    drop();
    expect(world.events.some((e) => e.type === 'rewind')).toBe(true);
    expect(world.events.some((e) => e.type === 'lifeLost')).toBe(false);
    drop();
    expect(world.events.some((e) => e.type === 'lifeLost')).toBe(true);
  });

  it('le bras de plus renvoie une balle', () => {
    const { world, ball, drive } = setup({ bras: 1 });
    world.movePaddle(60);
    drive(0.6);
    Object.assign(ball, { x: 180, y: 300, vx: 0, vy: ball.speed });
    drive(0.4);
    expect(ball.vy).toBeLessThan(0);
  });

  it('la paume garde la balle, puis la lâche', () => {
    const { world, ball, drive } = setup({ ventouse: 1 });
    Object.assign(ball, { x: world.paddle.x, y: 350, vx: 0, vy: ball.speed });
    drive(0.2);
    expect(world.canLaunch).toBe(true);
    drive(1);
    expect(world.canLaunch).toBe(true);
    world.launch();
    expect(ball.vy).toBeLessThan(0);
    Object.assign(ball, { x: world.paddle.x, y: 350, vx: 0, vy: ball.speed });
    drive(3);
    expect(ball.stuck).toBeNull(); // elle finit par partir seule
  });

  it('le point de chute annoncé est le bon', () => {
    const { world, ball, drive } = setup({ yeux: 1 });
    Object.assign(ball, { x: 60, y: 200, vx: ball.speed * 0.8, vy: ball.speed * 0.6 });
    const landing = world.landing!;
    world.movePaddle(landing < 120 ? 200 : 40);
    while (ball.y < 361) drive(STEP / 2);
    expect(Math.abs(ball.x - landing)).toBeLessThan(6);
  });

  it('la Forge renforce la balle', () => {
    const damage = (owned: Owned, tune = {}) => {
      const { world, at, ball } = setup(owned);
      Object.assign(ball, tune);
      (world as unknown as { strike(b: unknown, k: unknown): void }).strike(ball, at(5, 0));
      return 100 - at(5, 0)!.hp;
    };
    expect(damage({})).toBe(1);
    expect(damage({ boule: 2 })).toBe(3);
    expect(damage({ boule: 2, comete: 1 })).toBe(6);
    expect(damage({ ressort: 1 }, { charge: 3 })).toBe(4);
    expect(damage({ toupie: 2 }, { walls: 3 })).toBe(7);
  });
});

describe('boss', () => {
  const fight = (owned: Owned = {}, chapter = 1) => {
    const world = new World({ ...buildBoss(chapter), hpScale: 5, shields: 0 }, computeStats(owned), new Rng(2), 20);
    world.launch();
    const run = (seconds: number, stop = () => false) => {
      for (let t = 0; t < seconds && !stop() && !world.done; t += STEP) {
        Object.assign(world.balls[0], { x: 20, y: 330 });
        world.step(STEP);
      }
    };
    return { world, run };
  };

  it('se déplace sans sortir du terrain', () => {
    const { world, run } = fight();
    const x = world.core!.x;
    const seen = new Set<number>();
    run(20, () => {
      seen.add(Math.round(world.core!.x - x));
      return world.bricks.some((b) => b.x < FIELD.left - 0.01 || b.x + b.w > FIELD.right + 0.01);
    });
    expect(Math.min(...seen)).toBe(-40);
    expect(Math.max(...seen)).toBe(40);
  });

  it('prévient avant de tirer, et la raquette peut esquiver', () => {
    const { world, run } = fight();
    run(12, () => world.beams.length > 0);
    expect(world.beams[0].warn).toBeGreaterThan(1);
    world.movePaddle(world.beams[0].x < 120 ? 200 : 40);
    run(3, () => world.beams.length === 0);
    expect(world.events.some((e) => e.type === 'beam')).toBe(true);
    expect(world.events.some((e) => e.type === 'burned')).toBe(false);
  });

  it('brûle la raquette restée dessous', () => {
    const { world, run } = fight();
    run(12, () => world.events.some((e) => e.type === 'burned'));
    expect(world.coins).toBe(15);
    expect(world.paddle.w).toBeLessThan(52);
  });

  it('chaque boss reste dans le terrain, à toutes les phases', () => {
    for (let chapter = 1; chapter <= CHAPTERS.length; chapter++) {
      const { world, run } = fight({}, chapter);
      for (const ratio of [1, 0.5, 0.2]) {
        world.core!.hp = world.core!.maxHp * ratio;
        let out = false;
        run(25, () => (out ||= world.bricks.some((b) => b.x < FIELD.left - 0.01 || b.x + b.w > FIELD.right + 0.01 || b.y + b.h > 300)));
        expect(out, CHAPTERS[chapter - 1].boss.name).toBe(false);
      }
    }
  });

  it('les poches et les générateurs protègent le coeur, puis repoussent', () => {
    for (const chapter of [2, 3]) {
      const { world, run } = fight({}, chapter);
      const hurt = () => {
        const before = world.core!.hp;
        world['damage'](world.core!, 18, 'ball');
        return before - world.core!.hp;
      };
      expect(world.coreGuarded).toBe(true);
      expect(hurt()).toBe(6);
      for (const k of [...world.bricks]) if (k.kind === 'gland' || k.kind === 'generator') world['damage'](k, 1e6, 'ball');
      expect(world.coreGuarded).toBe(false);
      expect(hurt()).toBe(18);
      run(120, () => world.coreGuarded);
      expect(world.coreGuarded).toBe(true);
    }
  });

  it('un choc énorme ne saute aucune phase, et le boss refait son mur', () => {
    const { world, run } = fight({}, 1);
    const hit = () => world['damage'](world.core!, 1e9, 'nuke');
    for (let i = 0; i < 50; i++) hit();
    expect(world.core!.hp).toBe(Math.floor(world.core!.maxHp * 0.66));
    run(1, () => world.phase === 1);
    expect(world.phase).toBe(1);
    const hp = world.core!.hp;
    hit();
    expect(world.core!.hp).toBe(hp);
  });

  it('une graine renvoyée ouvre le coeur de la Reine, une graine ratée prend racine', () => {
    const { world } = fight({}, 2);
    world.powers.shield = 99;
    world.launch();
    const seed = () => world.sheets.push({ id: 9999, x: world.paddle.x, y: PADDLE_Y - 12, mold: true, seed: true });
    const until = (type: string) => {
      for (let i = 0; i < 400; i++) {
        world.step(STEP);
        if (world.events.some((e) => e.type === type)) return true;
      }
      return false;
    };
    seed();
    world.swing();
    const hp = world.core!.hp;
    expect(until('seedHit')).toBe(true);
    expect(world.core!.hp).toBeLessThan(hp);
    expect(world.coreGuarded).toBe(false);
    world.sheets = [{ id: 9998, x: world.paddle.x < 120 ? 220 : 20, y: PADDLE_Y - 12, mold: true, seed: true }];
    expect(until('root')).toBe(true);
  });

  it('le dernier boss fait le mort, puis se relève avec un coeur neuf', () => {
    const { world } = fight({}, 3);
    world.launch();
    const kill = () => {
      for (let i = 0; i < 60 * 60 && world.core!.hp > 0; i++) {
        if (world.canLaunch) world.launch();
        world['damage'](world.core!, 1e9, 'ball');
        world.step(STEP);
      }
    };
    kill();
    expect(world.events.some((e) => e.type === 'fakeDeath')).toBe(true);
    expect(world.done).toBe(false);
    world.events = [];
    for (let i = 0; i < 6 / STEP && world.asleep > 0; i++) world.step(STEP);
    expect(world.boss!.name).toBe(CHAPTERS[2].boss.second!.name);
    expect(world.core!.hp).toBe(world.core!.maxHp);
    expect(world.events.some((e) => e.type === 'lifeLost')).toBe(false);
    expect(world.canLaunch).toBe(true);
    world.launch();
    kill();
    expect(world.done).toBe(true);
  });

  it('un mur vite tombé appelle un renfort, un mur lent non', () => {
    for (const late of [false, true]) {
      const level = { ...buildLevel(3, 3, 3, LAYOUTS.find((l) => l.chapter === 3)!.place), shields: 0 };
      const world = new World(level, computeStats({}), new Rng(1));
      world.time = late ? 50 : 5;
      for (const k of [...world.bricks]) world['damage'](k, 1e9, 'ball');
      world.step(STEP);
      expect(world.events.some((e) => e.type === 'wave_in')).toBe(!late);
      if (!late) expect(world.remaining).toBeGreaterThan(20);
    }
  });

  it('battre un boss ouvre le chapitre suivant, avec un repos et une belle relique', () => {
    const run: RunState = { ...newRun(5), phase: 'level', row: MAP_ROWS - 1, col: 0, lives: 2 };
    const shop = openShop(run);
    expect(shop.offers.some((id) => id!.startsWith('m-'))).toBe(false);
    for (const id of shop.offers) expect(['epique', 'mythe']).toContain(upgradeById(id!).rarity);
    take(run, 0);
    const lives = run.lives;
    const revives = run.revives;
    backToMap(run);
    expect([run.chapter, run.row, run.phase]).toEqual([2, -1, 'map']);
    expect(run.lives).toBe(Math.min(6, lives + 1));
    expect(run.revives).toBe(revives + 1);
    enterNode(run, choices(run)[0]);
    expect(LAYOUTS.find((l) => l.place === run.seen.at(-1))!.chapter).toBe(2);
  });

  it('change de phase, descend, et tombe avec son cœur', () => {
    const { world, run } = fight();
    const y = world.core!.y;
    world.core!.hp = world.core!.maxHp * 0.2;
    run(5);
    expect(world.phase).toBe(2);
    expect(world.core!.y - y).toBeCloseTo(40, 0);
    world.core!.hp = 0;
    run(1);
    expect(world.done).toBe(true);
    expect(world.bricks.length).toBeGreaterThan(10);
  });
});

describe('refuge', () => {
  it('améliore la relique annoncée', () => {
    const run = newRun(3);
    Object.assign(run, { phase: 'camp', row: 6, owned: { grillepain: 1, montre: 3 } });
    expect(tinkerTarget(run)).toBe('grillepain');
    expect(camp(run, 'tinker')).toBe(true);
    expect(run.owned.grillepain).toBe(2);
    expect(run.phase).toBe('map');
    expect(camp(run, 'dig')).toBe(false);
  });
});

describe('seconde chance', () => {
  it('relance un niveau perdu tant qu\'il reste un défibrillateur', () => {
    const run = newRun(4);
    enterNode(run, choices(run)[0]);
    expect(revive(run)).toBe(false); // encore en vie
    run.lives = 0;
    expect(revive(run)).toBe(true);
    expect([run.lives, run.revives, run.phase]).toEqual([3, 0, 'level']);
    run.lives = 0;
    expect(revive(run)).toBe(false);
  });

  it("s'étend avec l'alphabet", () => {
    expect(['', 'ABCDEFG', 'ABCDEFGHIJKLMNOPQ'].map((k) => newRun(1, k).revives)).toEqual([1, 2, 3]);
  });
});

describe('carte et rencontres', () => {
  it("l'aperçu montre exactement le niveau qui suit", () => {
    for (let seed = 0; seed < 60; seed++) {
      const run = newRun(seed);
      const rng = new Rng(seed);
      while (!isFinal(run)) {
        const node = rng.pick(choices(run));
        const seenBefore = preview(run, node);
        enterNode(run, node);
        if (run.phase === 'level') expect(seenBefore).toEqual(currentLevel(run));
        else expect(seenBefore).toBeNull();
        if (isBoss(run) && !isFinal(run)) run.phase = 'reward';
        backToMap(run);
      }
    }
  });

  it('chaque issue de chaque rencontre laisse une run valide', () => {
    for (const e of [...EVENTS, ...ALL_TALES]) {
      expect(e.choices.some((c) => canChoose({ ...newRun(1), lives: 1, coins: 0 }, c)), e.id).toBe(true);
      e.choices.forEach((c, i) => {
        const texts = new Set<string>();
        for (let seed = 0; seed < 80; seed++) {
          const run: RunState = { ...newRun(seed), phase: 'event', event: e.id, row: 1, coins: 30, lives: 2, owned: { grillepain: 1, montre: 3, moquette: 1 } };
          const r = chooseEvent(run, i)!;
          texts.add(r.text);
          expect(run.phase).toBe('map');
          expect(run.lives).toBeGreaterThan(0);
          expect(run.coins).toBeGreaterThanOrEqual(0);
          for (const [id, n] of Object.entries(run.owned)) {
            expect(n).toBeGreaterThan(0);
            expect(n).toBeLessThanOrEqual(upgradeById(id).max);
          }
          expect(chooseEvent(run, i)).toBeNull(); // un seul choix
        }
        expect(texts.size, c.label).toBe(c.outcomes.length);
      });
    }
  });
});

describe('lancement', () => {
  it('lance les balles une par une, puis toutes seules après 3 s', () => {
    const run = newRun(3);
    enterNode(run, choices(run)[0]);
    const world = new World(currentLevel(run), computeStats({ plastique: 1 }), new Rng(1), 0);
    const waiting = () => world.balls.filter((b) => b.stuck !== null).length;
    expect(waiting()).toBe(2);
    for (let t = 0; t < 5; t += STEP) world.step(STEP);
    expect(waiting()).toBe(2); // la première attend le joueur
    world.launch();
    expect(waiting()).toBe(1);
    for (let t = 0; t < 2.8; t += STEP) world.step(STEP);
    expect(world.balls.some((b) => b.stuck !== null)).toBe(true);
    for (let t = 0; t < 0.4; t += STEP) world.step(STEP);
    expect(waiting()).toBe(0);
  });
});

describe('machines', () => {
  it('un aimant courbe la balle qui passe', () => {
    const turn = (rows: string[]) => {
      const { world } = lab(rows);
      Object.assign(world.balls[0], { x: 60, y: 120, vx: 0, vy: 200 });
      for (let i = 0; i < 30; i++) world.step(STEP);
      return world.balls[0].x;
    };
    expect(turn(['...........', '...........', '...........', '...........', '...........', '...........', '...........', '...........', '.....A.....', '1..........'])).toBeGreaterThan(61);
  });

  it('la chenille avance, la tortue se ferme, le cafard fuit puis se fatigue', () => {
    const { world, run } = lab(['W....S....F', '...........', '###########', '1.1.1.1.1..']);
    const [crawler, shell, roach] = world.bricks;
    const seen = new Set<number>();
    let shut = 0;
    run(20, () => {
      seen.add(crawler.col);
      if (shell.shut) shut++;
      return false;
    });
    expect(seen.size).toBe(5); // jusqu'à la tortue, puis demi-tour
    expect(shut).toBeGreaterThan(0);
    shell.shut = true;
    const hp = shell.hp;
    world['damage'](shell, 99, 'ball');
    expect(shell.hp).toBe(hp);
    for (let i = 0; i < 4000; i++) {
      Object.assign(world.balls[0], { x: roach.x + 10, y: roach.y + 30, vx: 0, vy: -200 });
      world['tickCreature'](roach, STEP);
    }
    expect(roach.grown).toBe(4);
    for (const k of world.bricks) expect(world['grid'][k.row][k.col]).toBe(k);
  });

  it('les balles qui montent se courbent vers les trois dernières briques', () => {
    const drift = (rows: string[]) => {
      const { world } = lab(rows);
      Object.assign(world.balls[0], { x: 60, y: 300, vx: 0, vy: -200 });
      for (let i = 0; i < 60; i++) world.step(STEP);
      return world.balls[0].x;
    };
    expect(drift(['........1..'])).toBeGreaterThan(75);
    expect(drift(['.......1111'])).toBeCloseTo(60);
  });

  it('un générateur protège ses voisines, pas lui-même', () => {
    const { world } = lab(['4G4.4']);
    const [near, generator, , far] = world.bricks;
    for (const k of [near, generator, far]) world['damage'](k, 1, 'ball');
    world['damage'](near, 1, 'ball');
    expect(world.isGuarded(near)).toBe(true);
    expect(world.isGuarded(generator)).toBe(false);
    expect(world.isGuarded(far)).toBe(false);
  });
});

describe('campement', () => {
  it('chaque raquette et chaque balle laissent un niveau finissable', { timeout: 30000 }, () => {
    for (const paddle of PADDLES) {
      for (const ball of BALLS) {
        const run = newRun(9, '', { paddle: paddle.id, ball: ball.id, crafts: {}, wall: [] });
        enterNode(run, choices(run)[0]);
        expect(playLevel(run).done, `${paddle.id} + ${ball.id}`).toBe(true);
        expect(run.lives).toBe(3 + (paddle.lives ?? 0));
      }
    }
  });

  it('les améliorations permanentes comptent dès le départ', () => {
    const run = newRun(2, '', { paddle: 'machoire', ball: 'os', crafts: { manche: 3, lest: 2, filet: 1, souffle: 1, bourse: 2, lecon: 1 }, wall: [] });
    const s = statsOf(run);
    expect(run.lives).toBe(4);
    expect(run.coins).toBe(30);
    expect(Object.keys(run.owned).length).toBe(1);
    const bare = computeStats(run.owned);
    expect(s.damage).toBe(bare.damage + 2);
    expect(s.shields).toBe(1);
    expect(s.paddleW).toBeGreaterThan(bare.paddleW);
  });

  it('une balle de départ rend utiles les reliques de son élément', () => {
    const relic = upgradeById('multiprise');
    expect(isAvailable(relic, {})).toBe(false);
    expect(isAvailable(relic, {}, ['grillepain'])).toBe(true);
    for (const g of [...PADDLES, ...BALLS]) if (g.like) expect(upgradeById(g.like)).toBeTruthy();
  });

  it('un marteau suit le doigt avec retard, puis le rejoint', () => {
    const run = newRun(2, '', { paddle: 'marteau', ball: 'os', crafts: {}, wall: [] });
    enterNode(run, choices(run)[0]);
    const world = new World(currentLevel(run), statsOf(run), new Rng(1), 0);
    world.movePaddle(200);
    world.step(STEP);
    expect(world.paddle.x).toBeLessThan(130);
    for (let t = 0; t < 0.5; t += STEP) world.step(STEP);
    expect(world.paddle.x).toBeCloseTo(200);
  });
});

describe('étal', () => {
  it('propose des pouvoirs différents, disponibles et reproductibles, dont un nouveau et un à monter', () => {
    for (let seed = 0; seed < 200; seed++) {
      const owned: Owned = { grillepain: 5, montre: 2, frigo: 2 };
      const offers = drawOffers(owned, 'pouvoir', new Rng(seed));
      expect(new Set(offers).size).toBe(3);
      expect(offers).not.toContain('grillepain');
      expect(offers.every((id) => upgradeById(id).kind === 'pouvoir')).toBe(true);
      expect(offers.filter((id) => isDuo(upgradeById(id))).length).toBeLessThanOrEqual(1);
      expect(offers.some((id) => owned[id])).toBe(true);
      expect(offers.some((id) => !owned[id])).toBe(true);
      expect(drawOffers(owned, 'pouvoir', new Rng(seed))).toEqual(offers);
    }
  });

  it('réserve les duos à ceux qui ont deux niveaux dans chaque famille', () => {
    for (let seed = 0; seed < 200; seed++) {
      expect(drawOffers({ grillepain: 2, montre: 1 }, 'pouvoir', new Rng(seed)).some((id) => isDuo(upgradeById(id)))).toBe(false);
    }
  });

  it('offre un seul pouvoir après un combat, sans rien vendre', () => {
    const run = newRun(4);
    enterNode(run, choices(run)[0]);
    run.coins = 40;
    run.owned = { tirelire: 1, pointeuse: 1 };
    const shop = openShop(run);
    expect(run.coins).toBe(40 + 12 + 20);
    expect(openShop(run)).toBe(shop); // recharger la page ne verse pas les revenus deux fois
    expect(run.coins).toBe(72);
    expect(canLeave(run, shop)).toBe(false);
    expect(heal(run)).toBe(false);
    expect(reroll(run)).toBe(true); // la relance se paie, même hors du marché
    expect(run.coins).toBe(64);
    expect(take(run, 0)).toBe(true);
    expect(run.coins).toBe(64);
    expect(take(run, 1)).toBe(false);
    expect(reroll(run)).toBe(false);
    expect(canLeave(run, shop)).toBe(true);
  });

  it('une élite offre une seule relique, rare ou mieux', () => {
    for (let seed = 0; seed < 60; seed++) {
      const node = buildMap(seed).flat().find((n) => n.kind === 'elite')!;
      const run: RunState = { ...newRun(seed), phase: 'level', row: node.row, col: node.col };
      const shop = openShop(run);
      expect(shop.offers.length).toBe(3);
      for (const id of shop.offers) {
        expect(upgradeById(id!).kind).toBe('relique');
        expect(upgradeById(id!).rarity).not.toBe('commun');
      }
      take(run, 0);
      expect(take(run, 1)).toBe(false);
    }
  });

  it('au marché, le prix suit la rareté et la poignée de main', () => {
    const run: RunState = { ...newRun(4), phase: 'market', row: 2, coins: 500 };
    expect(['pneu', 'iode', 'fut'].map((id) => priceOf(run, id))).toEqual([45, 65, 95]);
    const shop = openShop(run);
    const cost = priceOf(run, shop.offers[0]!);
    expect(take(run, 0)).toBe(true);
    expect(run.coins).toBe(500 - cost);
    expect(take(run, 1)).toBe(true);
    const before = run.coins;
    run.owned = {};
    expect(heal(run)).toBe(true);
    expect(healPrice(run, shop)).toBe(35);
    expect(run.coins).toBe(before - 20);
    run.owned = { troc: 1 };
    expect(priceOf(run, 'iode')).toBe(46);
  });

  it('les raretés sortent dans l\'ordre, et la chance aide', () => {
    const share = (luck: number) => {
      const count: Record<string, number> = { commun: 0, rare: 0, epique: 0, mythe: 0 };
      for (let seed = 0; seed < 3000; seed++) for (const id of drawOffers({ montre: 1 }, 'relique', new Rng(seed), { luck })) count[upgradeById(id).rarity]++;
      return count;
    };
    const base = share(0);
    const lucky = share(1.5);
    expect(base.rare).toBeGreaterThan(base.epique);
    expect(base.epique).toBeGreaterThan(base.mythe);
    expect(base.mythe).toBeGreaterThan(0);
    expect(lucky.mythe).toBeGreaterThan(base.mythe * 1.5);
  });

  it('un talisman attire sa famille', () => {
    const share = (owned: Owned) => {
      let n = 0;
      for (let seed = 0; seed < 1000; seed++) for (const id of drawOffers(owned, 'pouvoir', new Rng(seed))) if (upgradeById(id).families[0] === 'horloge') n++;
      return n;
    };
    expect(share({ 't-horloge': 1 })).toBeGreaterThan(share({}) * 2);
    expect(familyRank({ 't-horloge': 1 }, 'horloge')).toBe(2);
  });

  it('montre le passage d\'un niveau à l\'autre', () => {
    const at = (id: string, from: number, to: number) => effectAt(upgradeById(id), from, to).text;
    expect(at('grillepain', 0, 1)).toContain('a 20 %');
    expect(at('grillepain', 1, 2)).toContain('a 20>40 %');
    expect(at('lavelinge', 2, 3)).toContain('4>2,7 s');
    expect(at('sablier', 1, 2)).toContain('22>13 s');
    expect(at('chrono', 1, 1)).toContain('2 fois');
    expect(levelsOf(upgradeById('oeil'))).toEqual(['2 s', '2,5 s', '3 s']);
  });
});

describe('synergies', () => {
  const ids = Object.keys(FAMILIES) as FamilyId[];
  const first = (f: FamilyId, n: number) => Object.fromEntries(itemsOf(f).slice(0, n).map((u) => [u.id, 1]));

  it('demandent neuf objets par famille, et chaque palier change quelque chose', () => {
    for (const f of ids) {
      expect(itemsOf(f).length, f).toBe(TIERS[3]);
      expect(TIERS.map((n) => familyTier(first(f, n), f))).toEqual([1, 2, 3, 4]);
      expect(familyTier(first(f, 2), f)).toBe(0);
      for (const { desc, apply } of SYNERGIES[f]) {
        expect(wrap(desc, 24).split('\n').length, desc).toBeLessThanOrEqual(3);
        if (!apply) continue;
        const before = computeStats({ 't-chair': 1 });
        const after = { ...before };
        apply(after);
        expect(after, desc).not.toEqual({ ...before });
      }
    }
  });

  it('se fêtent au moment où le palier est franchi', () => {
    expect(newTiers(first('forge', 2), first('forge', 3))).toEqual([{ family: 'forge', tier: 1 }]);
    expect(newTiers(first('forge', 3), first('forge', 4))).toEqual([]);
  });

  it('les maudites gardent leurs défauts, sauf la famille au complet', () => {
    const run = newRun(1);
    run.owned = { 'm-rouille': 1, 'm-soif': 1, 'm-verre': 1 };
    expect(maxLives(run)).toBe(2);
    expect(canHeal(run)).toBe(false);
    expect(statsOf(run).paddleW).toBeLessThan(40);
    run.owned = first('maudit', 9);
    expect(maxLives(run)).toBe(MAX_LIVES);
    expect(canHeal(run)).toBe(true);
    expect(statsOf(run).paddleW).toBe(52);
  });

  it('une famille entière reste jouable et vient vite à bout du dernier chapitre', { timeout: 60000 }, () => {
    for (const f of ids) {
      const owned = Object.fromEntries(itemsOf(f).map((u) => [u.id, u.max]));
      const level = { ...buildLevel(5, 5, 1, LAYOUTS.find((l) => l.chapter === 3)!.place), hpScale: 10, waves: [] };
      const r = play(level, computeStats(owned), 3, 200);
      expect(r.done, f).toBe(true);
      expect(r.time, f).toBeLessThan(110);
    }
  });
});

describe('alphabet', () => {
  it('montre chaque signe une fois, dans le désordre, à prix croissant', () => {
    expect([...SHUFFLED].sort().join('')).toBe([...SIGNS].sort().join(''));
    expect(GLYPHS.length).toBe(SIGNS.length);
    expect(new Set(GLYPHS).size).toBe(SIGNS.length);
    for (const g of GLYPHS) expect(g).toMatch(/^([.#]{7}\/){6}[.#]{7}$/);
    expect([...FREQUENT].sort().join('')).toBe([...SIGNS].sort().join(''));
    expect(signCost('')).toBe(1);
    expect(signCost('ABCDEF')).toBe(3);
    expect(signCost(SIGNS.slice(1))).toBe(12);
  });
});

describe('textes', () => {
  const lines = (s: string, width: number) => {
    const out = wrap(s, width).split('\n');
    for (const line of out) expect(line.length, s).toBeLessThanOrEqual(width);
    return out.length;
  };

  it('tiennent dans leur carte', () => {
    for (const u of UPGRADES) {
      expect(u.name.length, u.name).toBeLessThanOrEqual(18);
      for (let n = 1; n <= u.max; n++) {
        const shown = effectAt(u, n - 1, n).text;
        expect(shown, u.id).not.toMatch(/NaN|undefined|[{}«»]/);
        expect(lines(shown, 18), shown).toBeLessThanOrEqual(4);
      }
      expect(lines(u.lore, 26), u.lore).toBeLessThanOrEqual(2);
    }
    for (const e of [...EVENTS, ...ALL_TALES]) {
      expect(e.name.length, e.name).toBeLessThanOrEqual(26);
      expect(lines(e.text, 26), e.text).toBeLessThanOrEqual(5);
      for (const c of e.choices) {
        expect(Math.max(c.label.length, c.hint.length), c.hint).toBeLessThanOrEqual(25);
        for (const o of c.outcomes) expect(lines(o.text, 26), o.text).toBeLessThanOrEqual(4);
      }
    }
    for (const id of Object.keys(FAMILIES)) {
      expect(EVENTS.some((e) => e.character && e.choices.some((c) => c.outcomes.some((o) => o.from === id || o.talisman === id))), id).toBe(true);
    }
    for (const g of [...PADDLES, ...BALLS]) {
      expect(g.name.length, g.name).toBeLessThanOrEqual(25);
      expect(lines(g.desc, 25), g.desc).toBeLessThanOrEqual(7);
    }
    for (const c of CRAFTS) expect(lines(effectAt(c, 0, 1).text, 25), c.desc).toBeLessThanOrEqual(5);
    for (const p of Object.values(PLACES)) expect(lines(p.tale, 26), p.id).toBeLessThanOrEqual(5);
  });

  it('se déchiffrent lettre par lettre, accents compris', () => {
    expect(encode('Péage', '')).toBe(['P', 'E', 'A', 'G', 'E'].map(glyphOf).join(''));
    expect(encode('Péage', 'EA')).toBe(`${glyphOf('P')}éa${glyphOf('G')}e`);
    expect(encode('Péage !', 'EAPG')).toBe('Péage !');
    expect(encode('Porte 12', 'PORTE1')).toBe(`Porte 1${glyphOf('2')}`);
  });
});

describe('familles de la run', () => {
  it('annonce la Forge, la famille de la balle et assez d\'autres, toutes différentes', () => {
    for (let seed = 0; seed < 60; seed++) {
      for (const ball of BALLS) {
        const run = newRun(seed, '', { paddle: 'machoire', ball: ball.id, crafts: {}, wall: [] });
        expect(run.families.length).toBe(ALWAYS.length + DRAWN_FAMILIES);
        expect(new Set(run.families).size).toBe(run.families.length);
        for (const f of ALWAYS) expect(run.families).toContain(f);
        expect(run.families).not.toContain('maudit');
        if (ball.family && ball.family !== 'maudit') expect(run.families).toContain(ball.family);
      }
    }
  });

  it('une balle par famille', () => {
    expect(BALLS.flatMap((b) => b.family ?? []).sort()).toEqual(Object.keys(FAMILIES).sort());
  });

  it('les gains ne sortent pas des familles de la run', { timeout: 60000 }, () => {
    for (let seed = 0; seed < 200; seed++) {
      const run = newRun(seed, '', NO_GEAR);
      enterNode(run, choices(run)[0]);
      openShop(run);
      const ids = run.shop!.offers.filter((o) => o !== null);
      expect(ids.length).toBeGreaterThan(0);
      for (const id of ids) for (const f of upgradeById(id).families) expect(inRun(run, f), `${id} (${seed})`).toBe(true);
    }
  });
});

describe('le Bounce', () => {
  const rows = ['444444444', '444444444'];

  it('la ferveur monte à chaque renvoi, renforce la balle et retombe avec une vie', () => {
    const { world } = lab(rows, { encensoir: 1 }, 50);
    const { world: calm } = lab(rows, {}, 50);
    const before = world.ballDamage;
    for (let t = 0; t < 40; t += STEP) {
      world.movePaddle(world.balls[0]?.x ?? 120);
      world.step(STEP);
    }
    expect(world.fervor).toBe(10);
    expect(world.ballDamage).toBeGreaterThan(before);
    for (let t = 0; t < 40 && world.fervor > 0; t += STEP) {
      world.movePaddle((world.balls[0]?.x ?? 0) > 120 ? 30 : 210);
      world.step(STEP);
    }
    expect(world.fervor).toBe(0);
    expect(calm.fervorMax).toBe(0);
  });

  it('le gong frappe des briques sans que la balle les touche', () => {
    const { world } = lab(rows, { gong: 1 }, 50);
    for (let t = 0; t < 12; t += STEP) {
      world.movePaddle(world.balls[0]?.x ?? 120);
      world.step(STEP);
    }
    expect(world.dealt.wave).toBeGreaterThan(0);
  });
});

describe('le mur', () => {
  it('chaque brique casse une fois, la Forge en dernier, et chaque don change la balle', () => {
    const broken: number[] = [];
    expect(canStrike(broken, LAST_BRICK!)).toBe(false);
    for (let i = 0; i < WALL.length; i++) if (i !== LAST_BRICK) {
      expect(canStrike(broken, i)).toBe(true);
      broken.push(i);
      expect(canStrike(broken, i)).toBe(false);
    }
    expect(canStrike(broken, LAST_BRICK!)).toBe(true);
    for (let i = 0; i < WALL.length; i++) expect(equip(computeStats({}), { ...NO_GEAR, wall: [i] })).not.toEqual(equip(computeStats({}), NO_GEAR));
    expect(HOLE.length).toBe(WALL.length);
    for (const { family } of WALL) expect(BRICKS[family]).toBeTruthy();
    expect(VILLAGE.length).toBe(WALL.length - 1);
    expect(AFTER_BOSS.length).toBe(CHAPTERS.length);
  });

  it('chaque page a son image et tient à l\'écran', () => {
    for (const t of INTRO) expect(wrap(t, 26).split('\n').length, t).toBeLessThanOrEqual(4);
    for (const p of [...AFTER_BOSS, ...VILLAGE, ...LETTER, ...DEFEAT, ...TOUR, ...OMENS, ...PORTAL, ...BOTTOM, ...LIFTOFF, ...ENDING]) {
      expect(ART[p.art], p.art).toBeTruthy();
      expect(wrap(p.text.replace(/[{}]/g, ''), 26).split('\n').length, p.text).toBeLessThanOrEqual(9);
    }
    for (const { inside, visit } of Object.values(BRICKS)) {
      expect(wrap(inside.replace(/[{}]/g, ''), 26).split('\n').length, inside).toBeLessThanOrEqual(8);
      expect(wrap(visit, 23).split('\n').length, visit).toBeLessThanOrEqual(7);
    }
    for (const id of Object.keys(TRACES)) expect(PLACES[id as keyof typeof PLACES], id).toBeTruthy();
  });
});

describe('façons de jouer', () => {
  const ids = Object.keys(FAMILIES) as FamilyId[];
  const place = PLACES.bureau;
  const arena = (rows: string[], owned: Owned = {}, o: Partial<LevelDef> = {}) => {
    const world = new World({ place, rows, belts: {}, ballSpeed: 240, hpScale: 4, shields: 0, boss: null, ...o }, computeStats(owned), new Rng(3));
    world.launch();
    return world;
  };
  /** Une balle seule, juste au-dessus de la raquette, qui descend. */
  const drop = (world: World, y = 340): Ball => {
    const [b] = world.balls;
    Object.assign(b, { x: world.paddle.x, y, vx: 0, vy: b.speed, stuck: null });
    return b;
  };
  const until = (world: World, test: () => boolean, seconds = 3) => {
    for (let t = 0; t < seconds && !test(); t += STEP) world.step(STEP);
    return test();
  };
  const two = (f: FamilyId) => Object.fromEntries(itemsOf(f).filter((u) => !u.id.startsWith('t-')).slice(0, STYLE_AT).map((u) => [u.id, 1]));

  it('chaque famille a la sienne, lisible, dès deux objets', () => {
    for (const f of ids) {
      expect(computeStats(two(f)).style[f], f).toBe(1);
      expect(wrap(STYLES[f].desc, 24).split('\n').length, f).toBeLessThanOrEqual(5);
    }
  });

  it('un coup au bon moment frappe plus fort, un coup dans le vide ne fait rien', () => {
    const world = arena(['44444444444']);
    const b = drop(world, 200);
    expect(world.swing()).toBe(true);
    until(world, () => b.vy < 0);
    expect(b.boost).toBe(1);
    drop(world);
    world.swing();
    until(world, () => b.vy < 0);
    expect(b.boost).toBe(2);
    expect(world.smashes).toBe(1);
  });

  it('la foudre sort des murs, le champignon pousse, les briques irradiées sautent', () => {
    const mush = arena(['44444444444'], two('souche'));
    const m = drop(mush);
    mush.swing();
    until(mush, () => m.vy < 0);
    expect(mush.shrooms.length).toBe(1);
    const atom = arena(['44444444444'], two('atome'));
    atom.bricks[5].dose = 4;
    const a = drop(atom);
    atom.swing();
    until(atom, () => a.vy < 0);
    expect(atom.bricks.find((k) => k.col === 5)?.dose ?? 0).toBe(0);
    expect(until(atom, () => atom.dealt.nuke > 0)).toBe(true);
    const bolt = arena(['44444444444'], { multiprise: 1, batterie: 1 });
    const z = bolt.balls[0];
    Object.assign(z, { x: 225, y: 90, vx: z.speed * 0.8, vy: -z.speed * 0.6 });
    expect(until(bolt, () => bolt.dealt.arc > 0)).toBe(true);
  });

  it('la raquette immobile des Horlogers ralentit la balle, et les Passe-murs la rappellent', () => {
    const still = arena(['44444444444'], two('horloge'));
    until(still, () => still.slowed, 1);
    expect(still.slowed).toBe(true);
    const mind = arena(['44444444444'], two('spectre'));
    const b = mind.balls[0];
    Object.assign(b, { x: 120, y: 36, vx: 0, vy: -b.speed });
    mind.swing();
    expect(until(mind, () => b.ghost, 0.5)).toBe(true);
    expect(until(mind, () => !b.ghost, 3)).toBe(true);
    expect(mind.dealt.ball).toBeGreaterThan(0);
  });

  it('une balle fantôme traverse le mur dans les deux sens, puis redevient normale', () => {
    const world = arena(['44444444444', '44444444444', '44444444444'], two('spectre'));
    const b = drop(world);
    world.swing();
    expect(until(world, () => b.ghost, 1)).toBe(true);
    const hit = new Set<number>();
    const top = until(world, () => { for (const k of world.bricks) if (k.hp < k.maxHp) hit.add(k.row); return b.y < 40; }, 3);
    expect(top).toBe(true);
    expect(hit.size).toBe(3);
    expect(until(world, () => !b.ghost, 3)).toBe(true);
    // Les esprits et la planche à lettres agissent sans aucun coup.
    const spirits = arena(['44444444444'], { frappeur: 1, minuteur: 1 });
    expect(until(spirits, () => spirits.dealt.ghost > 0, 4)).toBe(true);
    expect(arena(['44444444444'], { planche: 1 }).balls[0].ghost).toBe(true);
  });

  it('les Mutations grandissent en mangeant, et une vie perdue en prend la moitié', () => {
    const world = arena(['44444444444'], two('chair'));
    const before = world.paddle.w;
    for (let i = 0; i < 6; i++) world.coinsFalling.push({ id: 900 + i, x: world.paddle.x, y: 360, value: 1, free: true });
    world.step(STEP);
    expect(world.growth).toBe(6);
    expect(world.paddle.w).toBeGreaterThan(before);
    world.balls[0].y = 1000;
    world.step(STEP);
    expect(world.growth).toBe(3);
  });

  it('la série renforce les balles, et une balle revenue à vide en coûte la moitié', () => {
    const world = arena(['44444444444']);
    const base = world.ballDamage;
    world.combo = 30;
    expect(world.ballDamage).toBeCloseTo(base * 1.3);
    const b = drop(world);
    b.useful = false;
    until(world, () => b.vy < 0);
    expect(world.combo).toBe(15);
  });

  it('un portail mène à l\'autre, les grilles s\'ouvrent, le tapis avance', () => {
    const gate = arena(['4..O...O..4']);
    const b = gate.balls[0];
    Object.assign(b, { x: 80, y: 70, vx: 0, vy: -b.speed });
    expect(until(gate, () => b.x > 150, 1)).toBe(true);
    const locked = arena(['.HHH.......', '....Y......']);
    expect(locked.bricks.filter((k) => k.kind === 'gate').length).toBe(3);
    Object.assign(locked.balls[0], { x: 100, y: 80, vx: 0, vy: -locked.balls[0].speed, boost: 99 });
    until(locked, () => locked.done || !locked.bricks.some((k) => k.kind === 'gate'), 2);
    expect(locked.bricks.some((k) => k.kind === 'gate')).toBe(false);
    const belt = arena(['4..........', '...........'], {}, { belts: { 0: 1 } });
    until(belt, () => belt.bricks[0].col === 1, 2);
    expect(belt.bricks[0].col).toBe(1);
  });

  it('chaque dessin de niveau se termine, et vite, sans aucun objet', { timeout: 60000 }, () => {
    const slow: string[] = [];
    for (const l of LAYOUTS) {
      const chapter = CHAPTERS[l.chapter - 1];
      const level: LevelDef = { place: PLACES[l.place], rows: l.rows, belts: l.belts ?? {}, ballSpeed: chapter.ballSpeed[2], hpScale: l.chapter === 1 ? 1 : 1.5, shields: 0, boss: null };
      const times = [1, 2, 3].map((seed) => play(level, computeStats({}), seed, 0, 200)).map((r) => (r.done ? r.time : 999));
      // Les caisses tombent moins souvent : un niveau nu dure un peu plus longtemps.
      if (median(times) > 110) slow.push(`${l.place} ${l.rows[0]} ${times.map(Math.round)}`);
    }
    expect(slow).toEqual([]);
  });
});

describe('butins', () => {
  it('chaque paire de familles a son duo', () => {
    const ids = (Object.keys(FAMILIES) as FamilyId[]).filter((f) => f !== 'maudit');
    for (const a of ids) for (const b of ids) if (a < b) expect(UPGRADES.some((u) => isDuo(u) && u.families.includes(a) && u.families.includes(b)), `${a} ${b}`).toBe(true);
  });

  it('un duo possible arrive en deux butins au plus, et une famille avancée appelle ce qui lui manque', () => {
    let waited = 0;
    for (let seed = 0; seed < 60; seed++) {
      const run = newRun(seed);
      const [a, b] = run.families;
      const own = (f: FamilyId, n: number) => itemsOf(f).filter((u) => u.kind === 'pouvoir' && !u.needs).slice(0, n).map((u) => [u.id, 1]);
      run.owned = Object.fromEntries([...own(a, 3), ...own(b, 3)]);
      let dry = 0;
      for (let row = 0; row < 2; row++) {
        const node = mapOf(run)[row].find((n) => n.kind === 'combat');
        if (!node) continue;
        Object.assign(run, { row, col: node.col, phase: 'level', shop: null });
        if (openShop(run).offers.some((id) => isDuo(upgradeById(id!)))) dry = 0;
        else dry++;
        waited = Math.max(waited, dry);
      }
      const lead = Object.fromEntries(itemsOf('forge').slice(0, CALLING).map((u) => [u.id, 1]));
      const node = mapOf(run)[0][0];
      Object.assign(run, { owned: lead, row: 0, col: node.col, phase: 'level', shop: null });
      expect(openShop(run).offers.some((id) => upgradeById(id!).families[0] === 'forge' && !lead[id!]), `graine ${seed}`).toBe(true);
    }
    expect(waited).toBeLessThanOrEqual(1);
  });

  it('la carte annonce une famille, et le butin la contient', () => {
    for (let seed = 0; seed < 60; seed++) {
      const run = newRun(seed);
      const row = mapOf(run)[0];
      expect(new Set(row.map((n) => lootFamily(run, n))).size).toBe(row.length);
      enterNode(run, row[0]);
      const family = lootFamily(run, row[0])!;
      expect(openShop(run).offers.filter((id) => upgradeById(id!).families[0] === family).length).toBeGreaterThanOrEqual(2);
    }
  });

  it('la carte ne montre que les familles à portée, et on peut les relancer', () => {
    for (let seed = 0; seed < 60; seed++) {
      const run = newRun(seed);
      run.coins = 100;
      for (const n of mapOf(run).flat()) if (n.row > 0) expect(announced(run, n)).toBeNull();
      const before = choices(run).map((n) => announced(run, n)!);
      expect(rollRoads(run)).toBe(true);
      expect(run.coins).toBe(95);
      const after = choices(run).map((n) => announced(run, n)!);
      expect(after.some((f) => before.includes(f))).toBe(false);
      expect(new Set(after).size).toBe(after.length);
      // Le butin tient la promesse de la relance.
      enterNode(run, choices(run)[0]);
      expect(lootFamily(run, mapOf(run)[0].find((n) => n.col === run.col)!)).toBe(after[0]);
      expect(run.rolls).toBe(0);
      run.phase = 'map';
      run.coins = 0;
      expect(rollRoads(run)).toBe(false);
    }
  });

  it('une famille invitée est là dès le départ et revient plus souvent', () => {
    const count = (invite: boolean) => {
      let n = 0;
      for (let seed = 0; seed < 200; seed++) {
        const run = newRun(seed);
        const wanted = run.families[1];
        if (invite) run.invited = wanted;
        const all = mapOf(run).map((row) => row.map((node) => lootFamily(run, node)));
        if (invite) expect(all[0]).toContain(wanted);
        n += all.slice(1).flat().filter((f) => f === wanted).length;
      }
      return n;
    };
    expect(count(true)).toBeGreaterThan(count(false) * 1.8);
  });
});

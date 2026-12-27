import { BARRIER_Y, BRICK, FIELD, PADDLE_H, PADDLE_Y, ROBOT_Y, STEP } from '../config';
import type { BossDef } from './chapters';
import type { FamilyId } from './families';
import type { LevelDef } from './levels';
import type { Look } from './places';
import { POWERS, powerById, type PowerId } from './powers';
import type { Rng } from './rng';
import type { Stats } from './upgrades';

export type BrickKind = 'normal' | 'iron' | 'portal' | 'bumper' | 'gate' | 'lock' | 'barrel' | 'chest' | 'turret' | 'repair' | 'mushroom' | 'moss' | 'magnet' | 'generator' | 'gland' | 'crawler' | 'shell' | 'roach' | 'eye' | 'core';
export type Source = 'ball' | 'spore' | 'shot' | 'arc' | 'blast' | 'nuke' | 'fire' | 'wave' | 'ghost';

export interface Brick {
  id: number;
  kind: BrickKind;
  look: Look | null;
  tier: number;
  col: number;
  row: number;
  x: number;
  y: number;
  /** Taille en pixels : l'œil et le cœur du boss couvrent plusieurs cases. */
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  /** Brûlures restantes. */
  burn: number;
  /** Doses de radiation : chaque dose ajoute 1 dégât à tout ce que la brique subit. */
  dose: number;
  /** Temps avant la prochaine action (tir, réparation, pousse). */
  cooldown: number;
  /** Pousses déjà faites par un champignon, ou fuites d'un cafard. */
  grown: number;
  /** Place d'un éclat qui tourne autour du dernier boss. */
  slot?: number;
  /** Tortue refermée : rien ne la blesse. */
  shut: boolean;
  /** Sens de marche d'une chenille. */
  dir: number;
}

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  speed: number;
  /** Décalage sur la raquette quand la balle y est posée, sinon null. */
  stuck: number | null;
  pierce: number;
  spore: boolean;
  /** Dégâts en plus pour le prochain choc, et pour chaque mur touché depuis le renvoi. */
  charge: number;
  walls: number;
  /** Force du prochain choc après un coup réussi, sinon 1. La balle va alors plus vite, jusqu'au renvoi suivant. */
  boost: number;
  boosted: boolean;
  /** Murs touchés depuis le dernier choc, pour Saint Courant. */
  volts: number;
  /** Balle chargée d'une braise : elle explose au prochain choc. */
  hot: boolean;
  /** Balle rappelée : elle traverse les briques en les frappant. Dernière brique frappée. */
  ghost: boolean;
  last: number;
  /** Sortie d'un portail : les portails l'ignorent un instant. */
  warp: number;
  /** Elle a touché une brique depuis le dernier renvoi. */
  useful: boolean;
  /** Temps restant avant que la paume lâche la balle, ou null hors de la paume. */
  held: number | null;
}

export interface Thing { id: number; x: number; y: number }
export interface Drop extends Thing { power: PowerId }
export interface Coin extends Thing { value: number; /** Boulon d'une pluie : le rater ne casse pas la série, l'attraper ne l'avance pas. */ free: boolean }
export interface Shot extends Thing { pierce: number }
export interface Robot extends Thing { w: number }
/** Champignon planté devant la raquette : il renvoie les balles. */
export interface Shroom extends Thing { life: number }
/** Bras de plus : une petite raquette au-dessus de la vraie. */
export type Arm = Robot;

/** Papier ou moisissure qui tombe : à éviter. */
export interface Sheet extends Thing { mold: boolean; /** Graine de la Reine : un coup de raquette la renvoie. */ seed?: boolean; back?: boolean }

/** Rayon du boss : il vise, puis frappe toute une colonne. */
export interface Beam { x: number; warn: number; fire: number; hit: boolean; /** Un rayon qui balaie avance jusqu'à ce point. */ to?: number }

type Point = { x: number; y: number };

export type WorldEvent =
  | ({ type: 'wall' | 'paddle' | 'serve' | 'shieldUsed' | 'jam' | 'shoot' | 'spore' | 'robot' } & Point)
  | { type: 'clang' | 'spit' | 'grow'; brick: Brick }
  | { type: 'hit' | 'break'; brick: Brick; source: Source }
  /** Une façon de jouer vient d'agir : son emblème le montre. */
  | { type: 'style'; family: FamilyId }
  | ({ type: 'blast' | 'nuke' } & Point)
  | { type: 'arc'; path: Point[] }
  | ({ type: 'coin'; value: number } & Point)
  | ({ type: 'power'; power: PowerId } & Point)
  | { type: 'repair'; brick: Brick; healed: Brick[] }
  | { type: 'overheat'; level: number }
  | { type: 'phase'; phase: number }
  /** Le dernier boss fait le mort, puis se relève. */
  | { type: 'fakeDeath'; bricks: Brick[] }
  | { type: 'awake'; bricks: Brick[] }
  | ({ type: 'parry' | 'seedBack' | 'seedHit' | 'root' } & Point)
  | { type: 'beam' | 'burned' | 'blocked'; x: number; y: number }
  | ({ type: 'crit' | 'saved' | 'rewind' } & Point)
  | ({ type: 'rain' | 'flee' } & Point)
  | ({ type: 'wave'; hits: Point[] } & Point)
  | { type: 'freeze' | 'slow' | 'haste' }
  | ({ type: 'smash'; series: number } & Point)
  | { type: 'knock'; hits: Point[] }
  | ({ type: 'haunt' | 'swing' | 'miss' | 'back' | 'recall' | 'ember' | 'jackpot' | 'sacrifice' | 'boing' } & Point)
  | { type: 'warp'; from: Point; to: Point }
  | { type: 'open'; bricks: Brick[] }
  | { type: 'wave_in'; n: number; bricks: Brick[] }
  | { type: 'lifeLost' }
  | { type: 'cleared' };

export const MAX_BALLS = 45;
/** Rythme du jeu : toutes les balles vont plus vite, surtout quand elles montent. La descente laisse le temps de viser. */
const PACE = 1.04;
const RISE = 1.18;
const MAX_ANGLE = (62 * Math.PI) / 180;
const DROP_SPEED = 108;
const SHOT_SPEED = 380;
/** Les boulons tombent tout droit, à vitesse constante : on sait où se placer. */
const COIN_SPEED = 115;
const COIN_GAP = 11;
const SHEET_SPEED = 100;
const BURN_TICK = 0.4;
const BURN_TICKS = 6;
const TURRET_PERIOD = 6;
const REPAIR_PERIOD = 5;
const GROW_PERIOD = 6;
const MAX_GROWN = 5;
/** Briques qui agissent : pas de la chenille, alternance de la tortue, fuite du cafard. */
const CRAWL_PERIOD = 0.9;
const SHELL_OPEN = 3.2;
const SHELL_SHUT = 1.8;
const ROACH_REST = 2.2;
const ROACH_RANGE = 34;
const MAX_FLIGHTS = 4;
/** Un mur tombé avant ce délai appelle un renfort, quand il ne reste que quelques briques. */
export const WAVE_TIME = 40;
const WAVE_LEFT = 3;
const WAVE_COINS = 3;
/** Quand il reste si peu de briques, les balles qui montent se courbent vers elles. */
const FEW = 3;
const FEW_TURN = 2.4;
/** Ralenti : distance de la dernière brique, en pixels. */
const CLIMAX_RANGE = 48;
/** Durée et effet d'un bourrage papier sur la raquette. */
export const JAM_TIME = 4;
const JAM_FACTOR = 0.7;
/** Pouvoirs sur le temps. */
export const EYE_COOLDOWN = 16;
const SLOW_TIME = 4;
const SLOW_PERIOD = 18;
const HASTE_TIME = 4;
const HOLD_TIME = 2.5;
/** Délai pour lancer soi-même les balles suivantes. */
const SERVE_TIME = 3;
const ARM_Y = PADDLE_Y - 26;
/** Coup de raquette : temps pendant lequel il attend la balle, tolérance après un renvoi, puis repos. */
const SWING_TIME = 0.15;
const SWING_LATE = 0.07;
const SWING_REST = 0.3;
const SMASH_POWER = 2;
const SMASH_SPEED = 1.2;
/** Façons de jouer. */
const RECALL_REST = 4;
const EMBER_SPEED = 108;
const SHROOM_Y = PADDLE_Y - 62;
const SHROOM_LIFE = 3;
/** Chaque chose attrapée élargit la raquette, et ajoute des dégâts. */
const GROWTH_WIDTH = 0.025;
const GROWTH_POWER = 0.04;
const STILL_AFTER = 0.12;
/** Le temps change de vitesse en douceur : une demi-seconde environ pour ralentir, autant pour repartir. */
const FLOW_CHANGE = 0.8;
/** Pas d'un tapis roulant. */
const BELT_PERIOD = 1.1;
/** Briques qui ne cassent jamais. */
const HARD: readonly BrickKind[] = ['iron', 'portal', 'bumper', 'gate'];
export const isHard = (b: Pick<Brick, 'kind'>): boolean => HARD.includes(b.kind);
/** Série : gain de dégâts par tranche de dix briques, et son plafond. */
const SERIES_GAIN = 0.1;
const SERIES_MAX = 1;
/** Une brique frappée par le dessus encaisse plus. */
const BACK_HIT = 1.5;
/** Passé ce délai, le niveau surchauffe : dégâts et foudre montent par paliers. */
const OVERHEAT_START = 60;
const OVERHEAT_STEP = 12;

const BEAM_WARN = 1.1;
const BEAM_TIME = 0.35;
/** Écart entre deux rayons tirés ensemble : la raquette passe entre eux. */
const BEAM_GAP = 72;
const BOSS_OVERHEAT = 80;
/** Vitesse d'un rayon qui balaie, et part du terrain qu'il couvre. */
const SWEEP_SPEED = 125;
const SWEEP_REACH = 0.56;
/** Part du coeur que retirent un rayon paré et une graine renvoyée. */
const PARRY = 0.05;
const SEED_HIT = 0.07;
const SEED_SPEED = 72;
const SEED_BACK = 330;
/** Une graine renvoyée ouvre le coeur pendant ce temps. */
const OPEN_TIME = 4;
/** Un seul choc n'enlève jamais plus que cette part du coeur. */
const CORE_HIT_MAX = 0.05;
/** À chaque phase, le boss se protège et refait une partie de son mur. */
const PHASE_SHIELD = 2.5;
/** Temps pendant lequel le dernier boss fait le mort. */
export const SLEEP_TIME = 4.2;
/** Part des dégâts qui atteint un coeur protégé, ou une brique près d'un générateur. */
const CORE_GUARDED = 1 / 3;
/** Parts du coeur où commence chaque phase. */
const PHASES = [0.66, 0.33] as const;
const GUARDED = 1 / 2;
/** Portée et force d'un aimant sur les balles. */
const PULL_RANGE = 75;
const PULL_TURN = 2.6;
export const BEAM_HALF = 7;
const ORBIT = { x: 72, y: 44 };

const SYMBOLS: Record<string, BrickKind> = {
  '#': 'iron', B: 'barrel', C: 'chest', T: 'turret', R: 'repair', M: 'mushroom', E: 'eye', K: 'core', A: 'magnet', G: 'generator', P: 'gland', W: 'crawler', S: 'shell', F: 'roach', O: 'portal', U: 'bumper', H: 'gate', Y: 'lock',
};
/** Solidité de base des briques spéciales, avant le facteur du niveau. */
const BASE_HP: Partial<Record<BrickKind, number>> = { iron: 1, portal: 1, bumper: 1, gate: 1, lock: 2, barrel: 0.6, chest: 0.6, turret: 2, repair: 2, mushroom: 2, moss: 0.6, magnet: 2.5, generator: 2, gland: 4, crawler: 2, shell: 2, roach: 1.5, eye: 12 };

/** Simulation d'un niveau, sans aucun affichage : la scène lit l'état et les événements. */
export class World {
  bricks: Brick[] = [];
  balls: Ball[] = [];
  drops: Drop[] = [];
  coinsFalling: Coin[] = [];
  shots: Shot[] = [];
  sheets: Sheet[] = [];
  robots: Robot[] = [];
  arms: Arm[] = [];
  shrooms: Shroom[] = [];
  embers: Thing[] = [];
  events: WorldEvent[] = [];
  paddle = { x: (FIELD.left + FIELD.right) / 2, w: 40 };
  /** Où le joueur veut la raquette. Une raquette lourde y va avec retard. */
  private goal = this.paddle.x;
  /** Cumuls des bonus temporaires, gardés jusqu'à la fin du niveau. */
  powers: Record<PowerId, number> = { multi: 0, wide: 0, fire: 0, laser: 0, power: 0, shield: 0, big: 0, bomb: 0, rain: 0, robot: 0, bolt: 0, garden: 0, slow: 0, magnet: 0, arm: 0, spores: 0 };
  /** Temps de bourrage papier restant : la raquette rétrécit. */
  jam = 0;
  combo = 0;
  /** Ferveur du Bounce : elle monte à chaque renvoi. */
  fervor = 0;
  private returns = 0;
  /** Mutations : ce que la raquette a mangé, et colère après une vie perdue. */
  growth = 0;
  fury = 0;
  /** Briques traversées, pour la brume vivante. */
  private crossed = 0;

  /** Coup de raquette en cours, repos avant le suivant, et coups réussis à la suite. */
  private swingTime = 0;
  private swingRest = 0;
  private swingHit = false;
  smashes = 0;
  private lastBounce: { ball: Ball; age: number } | null = null;
  /** Repos avant de pouvoir rappeler les balles. */
  recallRest = 0;
  /** Braises en réserve : chacune charge une balle au renvoi. */
  hot = 0;
  /** Boulons ramassés sans en rater. */
  purse = 0;
  /** Depuis quand la raquette ne bouge plus. */
  private still = 0;
  private paddleWas = this.paddle.x;

  /** Plafond de la ferveur, ou 0 si aucun objet ne la réveille. */
  get fervorMax(): number {
    return this.stats.fervor ? this.stats.fervorMax : 0;
  }
  done = false;
  /** Renforts déjà venus. */
  waveNo = 0;
  /** Palier de surchauffe, 0 tant que le niveau reste court. */
  overheat = 0;

  /** Temps figé, ralenti ou accéléré : secondes restantes. */
  freeze = 0;
  slow = 0;
  haste = 0;
  /** Recharge de l'oeil du dedans, prêt à 0. */
  eyeCooldown = 0;
  private rewinds: number;

  private pullers: Brick[] = [];
  private grid: (Brick | null)[][] = [];
  private blasts: { t: number; x: number; y: number; col: number; row: number; nuke: boolean; force: number }[] = [];
  /** Dégâts infligés, source par source : ils nourrissent le bilan de la run. */
  dealt: Record<Source, number> = { ball: 0, spore: 0, shot: 0, arc: 0, blast: 0, nuke: 0, fire: 0, wave: 0, ghost: 0 };
  private nextId = 1;
  private sinceDamage = 0;
  private endgame = 0;
  /** Temps de jeu, balle en l'air, en secondes. */
  time = 0;
  /** Décalage de toute la grille : c'est ainsi que le boss se déplace. */
  private offset = { x: 0, y: 0, dir: 1 };
  beams: Beam[] = [];
  phase = 0;
  /** Secondes pendant lesquelles le coeur ne craint rien, puis pendant lesquelles il est ouvert. */
  coreShield = 0;
  open = 0;
  /** Le dernier boss fait le mort. */
  asleep = 0;
  /** Éclats qui tournent autour du coeur, hors de la grille. */
  private orbiters: Brick[] = [];
  private spin = 0;
  core: Brick | null = null;
  private clocks = { attack: 0, regrow: 0, laser: 0, printer: 0, storm: 0, mitosis: 0, moss: 0, reactor: 0, fire: 0, hourglass: 0, decay: 0, volley: 0, kindle: 0, geiger: 0, gong: 0, belt: 0, slowFire: 0, prayer: 0, season: 0, knocks: 0 };

  constructor(
    private level: LevelDef,
    readonly stats: Stats,
    private rng: Rng,
    /** Boulons en poche, mis à jour pendant le niveau. */
    public coins = 0,
  ) {
    this.build();
    this.paddle.w = stats.paddleW;
    this.powers.shield = stats.noShield ? 0 : level.shields + stats.shields;
    this.rewinds = stats.rewinds;
    this.fervor = Math.min(this.fervorMax, stats.fervorStart);
    for (let i = 0; i < stats.arms; i++) this.arms.push({ id: this.nextId++, x: this.paddle.x, y: ARM_Y - i * 14, w: 28 });
    for (let i = 0; i < stats.robots; i++) {
      this.robots.push({ id: this.nextId++, x: 70 + i * 100, y: ROBOT_Y, w: 26 });
    }
    // Le minuteur : chaque horloge part déjà pleine.
    if (stats.earlyBell) for (const k of ['printer', 'storm', 'mitosis', 'moss', 'reactor', 'hourglass', 'volley', 'kindle', 'geiger', 'gong', 'knocks'] as const) this.clocks[k] = 99;
    this.serve();
  }

  /** Pose le mur du niveau, et les éclats du boss s'il en a. */
  private build(): void {
    for (let row = 0; row < BRICK.rows; row++) {
      this.grid[row] ??= Array.from({ length: BRICK.cols }, () => null);
      [...(this.level.rows[row] ?? '')].forEach((ch, col) => {
        if (ch === '.' || this.grid[row][col]) return;
        this.addBrick(SYMBOLS[ch] ?? 'normal', col, row, Number(ch) || 0);
      });
    }
    this.core = this.bricks.find((b) => b.kind === 'core') ?? null;
    for (let i = 0; i < (this.level.boss?.orbit ?? 0); i++) this.addOrbiter(i);
    this.placeOrbiters();
    for (const b of this.bricks) this.irradiate(b, this.stats.baptism);
  }

  private addOrbiter(slot: number): Brick {
    const hp = Math.max(1, Math.round(3 * this.level.hpScale));
    const brick: Brick = {
      id: this.nextId++, kind: 'normal', tier: 3, col: -9, row: -9, hp, maxHp: hp, burn: 0, dose: 0, grown: 0, shut: false, dir: 1,
      look: this.level.place.looks[2], cooldown: 0, x: 0, y: 0, w: BRICK.w, h: BRICK.h, slot,
    };
    this.bricks.push(brick);
    this.orbiters.push(brick);
    return brick;
  }

  private placeOrbiters(): void {
    if (!this.core || this.orbiters.length === 0) return;
    const c = center(this.core);
    for (const k of this.orbiters) {
      const a = this.spin + (k.slot! * Math.PI * 2) / this.level.boss!.orbit!;
      k.x = c.x + Math.cos(a) * ORBIT.x - k.w / 2;
      k.y = c.y + Math.sin(a) * ORBIT.y - k.h / 2;
    }
  }

  private addBrick(kind: BrickKind, col: number, row: number, tier: number, scale = this.level.hpScale): Brick {
    const base = kind === 'normal' ? tier : kind === 'core' ? this.level.boss!.coreHp : BASE_HP[kind]!;
    const hp = Math.max(1, Math.round(base * scale));
    // Une grande brique s'étend tant que la même lettre continue.
    let cols = 1;
    let rows = 1;
    if (kind === 'eye' || kind === 'core') {
      const ch = this.level.rows[row][col];
      while (this.level.rows[row][col + cols] === ch) cols++;
      while (this.level.rows[row + rows]?.[col] === ch) rows++;
    }
    const brick: Brick = {
      id: this.nextId++, kind, tier, col, row, hp, maxHp: hp, burn: 0, dose: 0, grown: 0, shut: false, dir: this.rng.chance(0.5) ? 1 : -1,
      look: kind === 'normal' ? this.level.place.looks[tier - 1] : null,
      cooldown: this.rng.range(3, 3 + TURRET_PERIOD),
      x: BRICK.left + col * BRICK.w + this.offset.x,
      y: BRICK.top + row * BRICK.h + this.offset.y,
      w: cols * BRICK.w,
      h: rows * BRICK.h,
    };
    this.setCells(brick, brick);
    this.bricks.push(brick);
    if (kind === 'magnet' || (kind === 'core' && this.level.boss!.pull)) this.pullers.push(brick);
    return brick;
  }

  private setCells(brick: Brick, value: Brick | null): void {
    for (let r = 0; r < brick.h / BRICK.h; r++) {
      this.grid[brick.row + r] ??= Array.from({ length: BRICK.cols }, () => null);
      for (let c = 0; c < brick.w / BRICK.w; c++) this.grid[brick.row + r][brick.col + c] = value;
    }
  }

  get remaining(): number {
    let n = 0;
    for (const b of this.bricks) if (!isHard(b)) n++;
    return n;
  }

  get boss(): BossDef | null {
    return this.level.boss;
  }

  get canLaunch(): boolean {
    return this.balls.some((b) => b.stuck !== null);
  }

  get ballDamage(): number {
    const s = this.stats;
    const series = Math.min(2, Math.floor(this.combo / 8)) * s.comboDamage;
    return (s.damage + this.powers.power + this.powers.big + this.overheat + s.richDamage * Math.floor(this.coins / 40) + s.goldDamage * Math.floor(this.coins / 10) + series) * s.damageScale * (1 + this.seriesBonus) * (1 + s.fervorPower * this.fervor) * (1 + GROWTH_POWER * this.growth) * (this.fury > 0 ? 2 : 1);
  }

  /** Part de dégâts que la série ajoute aux chocs de balle, de 0 à 1. */
  get seriesBonus(): number {
    return Math.min(SERIES_MAX, SERIES_GAIN * Math.floor(this.combo / 10));
  }

  radiusOf(b: Ball): number {
    return b.spore ? 2 : this.stats.ballR + 1.5 * this.powers.big;
  }

  movePaddle(x: number): void {
    const half = this.paddle.w / 2;
    this.goal = Math.min(FIELD.right - half, Math.max(FIELD.left + half, x));
    if (this.stats.paddleSpeed === Infinity) this.paddle.x = this.goal;
  }

  /** Position visée, pour les commandes au clavier. */
  get aim(): number {
    return this.goal;
  }

  private slidePaddle(dt: number): void {
    const move = this.stats.paddleSpeed * dt;
    this.paddle.x += Math.max(-move, Math.min(move, this.goal - this.paddle.x));
  }

  private get speed(): number {
    return this.level.ballSpeed * PACE * this.stats.speed * (1 - 0.12 * this.powers.slow);
  }

  /** Pose les balles de départ sur la raquette. */
  private serve(): void {
    const n = this.stats.serveBalls;
    for (let i = 0; i < n; i++) {
      const offset = n === 1 ? 4 : (i - (n - 1) / 2) * 12;
      this.balls.push({
        id: this.nextId++, x: this.paddle.x + offset, y: PADDLE_Y - this.stats.ballR,
        vx: 0, vy: 0, speed: this.speed, stuck: offset, pierce: this.stats.pierce, spore: false, held: null, ...FRESH, ghost: this.stats.ghostServe,
      });
    }
  }

  /** Lance une seule balle. Les autres suivent au prochain geste, ou d'elles-mêmes après un délai. */
  launch(): void {
    const next = this.balls.find((b) => b.stuck !== null);
    if (!next) return;
    // Une balle tenue par la paume part comme un coup réussi : on a choisi le moment.
    const held = next.held !== null && this.stats.sticky;
    this.release(next);
    if (held) this.smash(next);
    this.events.push({ type: 'serve', x: next.x, y: next.y });
    for (let i = 0; i < this.stats.sowing; i++) this.spawnSpore({ x: next.x, y: next.y });
    for (const b of this.balls) if (b.stuck !== null) b.held ??= SERVE_TIME;
  }

  private release(b: Ball): void {
    this.aimFromPaddle(b);
    b.stuck = null;
    b.held = null;
  }

  // --- Coup de raquette -------------------------------------------------------

  /** Donne un coup. Il est réussi si la balle touche la raquette au même moment. */
  swing(): boolean {
    if (this.done || this.swingRest > 0 || !this.balls.some((b) => b.stuck === null)) return false;
    this.swingTime = SWING_TIME;
    this.swingRest = SWING_REST;
    this.swingHit = false;
    this.events.push({ type: 'swing', x: this.paddle.x, y: PADDLE_Y });
    const n = this.stats.style.atelier && 2 + this.stats.style.atelier;
    if (n > 0) this.show('atelier');
    for (let i = 0; i < n; i++) this.shoot(this.paddle.x + ((i + 0.5) / n - 0.5) * this.paddle.w);
    // Un coup donné à peine trop tard compte aussi.
    const late = this.lastBounce;
    if (late && late.age <= SWING_LATE && late.ball.vy < 0 && this.balls.includes(late.ball)) this.smash(late.ball);
    return true;
  }

  private show(family: FamilyId): void {
    this.events.push({ type: 'style', family });
  }

  private tickSwing(dt: number): void {
    this.swingRest = Math.max(0, this.swingRest - dt);
    this.recallRest = Math.max(0, this.recallRest - dt);
    if (this.lastBounce) this.lastBounce.age += dt;
    if (this.swingTime <= 0) return;
    this.swingTime -= dt;
    if (this.swingTime > 0 || this.swingHit) return;
    // Coup dans le vide : la série s'arrête, et les esprits ramènent les balles.
    this.smashes = 0;
    if (this.stats.style.spectre > 0) this.recall();
  }

  /** Une balle devient fantôme, jusqu'à la raquette. */
  private haunt(b: Ball): void {
    if (b.spore || b.ghost) return;
    b.ghost = true;
    b.last = 0;
    const n = this.stats.ghostShots;
    for (let i = 0; i < n; i++) this.shoot(this.paddle.x + ((i + 0.5) / n - 0.5) * this.paddle.w);
    if (this.fervorMax > 0) this.fervor = Math.min(this.fervorMax, this.fervor + this.stats.ghostFervor);
    this.events.push({ type: 'haunt', x: b.x, y: b.y });
  }

  /** Mutations : la raquette mange ce qu'elle attrape, et grandit. */
  private eat(): void {
    const { style, appetite } = this.stats;
    if (style.chair === 0) return;
    const before = this.growth;
    this.growth = Math.min(8 + 4 * style.chair, this.growth + appetite);
    if (this.growth === before) return;
    if (Math.floor(this.growth / 4) > Math.floor(before / 4)) this.show('chair');
    this.resizePaddle();
  }

  /** Passe-murs : les balles lointaines reviennent droit vers la raquette, à travers les briques. */
  private recall(): void {
    const far = this.balls.filter((b) => b.stuck === null && !b.spore && !b.ghost && (b.vy < 0 || b.y < PADDLE_Y - 160));
    if (this.recallRest > 0 || far.length === 0) return;
    this.recallRest = RECALL_REST - 0.4 * this.stats.style.spectre;
    for (const b of far) {
      b.ghost = true;
      b.last = 0;
      this.setAngle(b, Math.atan2(this.paddle.x - b.x, b.y - PADDLE_Y));
    }
    this.show('spectre');
    this.events.push({ type: 'recall', x: this.paddle.x, y: PADDLE_Y });
  }

  /** Coup réussi : la balle part plus vite, frappe plus fort, et chaque famille y ajoute son geste. */
  private smash(b: Ball): void {
    const s = this.stats;
    const { forge, souche, atome, rebond, spectre } = s.style;
    if (!this.swingHit) this.smashes++;
    this.swingHit = true;
    this.lastBounce = null;
    if (!b.boosted) this.scaleSpeed(b, SMASH_SPEED);
    b.boosted = true;
    b.boost = SMASH_POWER + (forge > 0 ? 0.5 * forge + 0.5 * Math.min(6, this.smashes - 1) : 0);
    b.pierce += 1 + (forge > 0 ? 1 : 0);
    this.events.push({ type: 'smash', x: b.x, y: b.y, series: this.smashes });
    if (forge > 0 && this.smashes > 1) this.show('forge');
    if (spectre > 0) {
      this.haunt(b);
      this.show('spectre');
    }
    if (souche > 0) {
      this.plant(this.paddle.x, 2 + souche);
      this.show('souche');
    }
    if (atome > 0) {
      const ripe = this.bricks.filter((k) => k.dose >= 3).sort((x, y) => y.dose - x.dose).slice(0, 1 + atome);
      if (ripe.length > 0) this.show('atome');
      for (const k of ripe) {
        k.dose = 0;
        this.queueBlast(k, true);
      }
    }
    if (rebond > 0 && this.fervorMax > 0 && this.fervor >= this.fervorMax) {
      this.show('rebond');
      this.wave(b, 99);
      this.fervor = Math.floor(this.fervor / 2);
    }
    for (let i = 0; i < s.smashArcs; i++) this.castArc({ x: b.x, y: PADDLE_Y });
    for (let i = 0; i < s.smashSpores; i++) this.spawnSpore({ x: b.x, y: b.y });
    if (s.smashSlow > 0) this.slow = Math.max(this.slow, s.smashSlow);
    if (s.smashClone) this.cloneBall(b, 0.4);
  }

  private scaleSpeed(b: Ball, k: number): void {
    b.speed *= k;
    b.vx *= k;
    b.vy *= k;
  }

  /** Plante un champignon à la hauteur des premiers, sans dépasser un nombre. Le plus vieux laisse sa place. */
  private plant(x: number, max: number): void {
    if (this.shrooms.length >= max) this.shrooms.shift();
    const y = SHROOM_Y - (this.nextId % 3) * 15;
    this.shrooms.push({ id: this.nextId++, x: Math.max(FIELD.left + 8, Math.min(FIELD.right - 8, x)), y, life: SHROOM_LIFE });
  }

  /** Le temps ralentit : pouvoir, oeil du dedans, ou raquette immobile des Horlogers. */
  get slowed(): boolean {
    return this.freeze > 0 || this.flow < 0.9;
  }

  private get resting(): boolean {
    return this.stats.style.horloge > 0 && this.still > STILL_AFTER;
  }

  /** Boulons à la suite pour un jackpot, ou 0 sans le Comptoir. */
  get jackpot(): number {
    return this.stats.style.comptoir > 0 ? 9 - this.stats.style.comptoir : 0;
  }

  /** Oeil du dedans : fige balles, papiers et machines. La raquette et les tirs continuent. */
  stopTime(): boolean {
    if (this.stats.eye === 0 || this.eyeCooldown > 0 || !this.balls.some((b) => b.stuck === null)) return false;
    this.freeze = 1.5 + 0.5 * this.stats.eye;
    this.eyeCooldown = EYE_COOLDOWN;
    this.events.push({ type: 'freeze' });
    return true;
  }

  get sees(): boolean {
    return this.stats.sight;
  }

  /** Point où la balle la plus basse va retomber, rebonds sur les murs compris. */
  get landing(): number | null {
    let low: Ball | null = null;
    for (const b of this.balls) if (b.stuck === null && !b.spore && b.vy > 0 && b.y < PADDLE_Y && (!low || b.y > low.y)) low = b;
    if (!low) return null;
    const left = FIELD.left + this.stats.ballR;
    const width = FIELD.right - FIELD.left - 2 * this.stats.ballR;
    const x = low.x + (low.vx * (PADDLE_Y - low.y)) / low.vy - left;
    const fold = ((x % (2 * width)) + 2 * width) % (2 * width);
    return left + (fold > width ? 2 * width - fold : fold);
  }

  /** Vitesse du monde, de 0,5 à 1. Elle glisse vers son but : les trajectoires restent lisibles. */
  flow = 1;

  /** Vitesse du monde autour du joueur : 0 quand le temps est figé. */
  private tickTime(dt: number): number {
    this.eyeCooldown = Math.max(0, this.eyeCooldown - dt);
    this.haste = Math.max(0, this.haste - dt);
    if (this.freeze > 0) {
      this.freeze = Math.max(0, this.freeze - dt);
      return 0;
    }
    this.slow = Math.max(0, this.slow - dt);
    const goal = this.slow > 0 ? 0.5 : this.resting ? 0.65 - 0.05 * this.stats.style.horloge : 1;
    const change = FLOW_CHANGE * dt;
    this.flow += Math.max(-change, Math.min(change, goal - this.flow));
    return this.flow;
  }

  step(dt: number): void {
    if (this.done) return;
    this.slidePaddle(dt);
    if (this.asleep > 0) {
      if ((this.asleep -= dt) <= 0) this.awake();
      return;
    }
    this.still = Math.abs(this.paddle.x - this.paddleWas) < 0.05 ? this.still + dt : 0;
    this.paddleWas = this.paddle.x;
    this.tickSwing(dt);
    const free = this.balls.some((b) => b.stuck === null);
    const flow = free ? this.tickTime(dt) : 1;
    if (free) {
      this.sinceDamage += dt;
      this.tickRelics(dt);
      this.tickMachines(dt * flow * this.stats.machineRate);
      this.tickOverheat(dt);
      this.tickBelts(dt * flow);
      if (this.level.boss) this.tickBoss(dt * flow, this.level.boss);
      else this.tickEndgame(dt);
    }
    this.fury = Math.max(0, this.fury - (free ? dt : 0));
    this.tickFire(dt);
    this.tickBlasts(dt);

    const left = this.level.boss ? [] : this.targets();
    this.few = left.length <= FEW ? left : [];
    this.moveArms(dt);
    const pace = flow * (this.haste > 0 ? 1.3 : 1);
    if (pace > 0) for (const b of [...this.balls]) this.moveBall(b, dt * pace);
    this.balls = this.balls.filter((b) => b.y < FIELD.bottom || this.rescue(b));

    this.moveRobots(dt);
    this.moveShots(dt);
    this.moveDrops(dt);
    this.moveCoins(dt);
    this.moveEmbers(dt);
    this.moveSheets(dt * flow);

    this.callWave();
    if (this.level.boss?.second && this.core!.hp <= 0) {
      this.playDead();
      return;
    }
    if (this.level.boss ? this.core!.hp <= 0 : this.remaining === 0) {
      this.done = true;
      // Les boulons encore en l'air ne sont pas perdus.
      for (const c of this.coinsFalling) this.earn(c.value, c.x, c.y);
      this.coinsFalling = [];
      if (this.stats.fastPay && this.time < 45) this.earn(25, this.paddle.x, PADDLE_Y);
      this.events.push({ type: 'cleared' });
    } else if (this.balls.length === 0) {
      this.combo = 0;
      this.fervor = Math.floor(this.fervor * this.stats.fervorKept);
      this.sheets = [];
      this.jam = 0;
      this.smashes = 0;
      this.hot = 0;
      this.growth = Math.floor(this.growth / 2);
      this.fury = this.stats.fury;
      this.beams = [];
      this.resizePaddle();
      this.events.push({ type: 'lifeLost' });
      this.serve();
    }
  }

  /** Le dernier boss s'écroule. Rien ne bouge plus, mais ce n'est pas fini. */
  private playDead(): void {
    const { bricks } = this;
    for (const row of this.grid) row.fill(null);
    Object.assign(this, { balls: [], bricks: [], beams: [], sheets: [], blasts: [], pullers: [], orbiters: [] });
    this.asleep = SLEEP_TIME;
    this.events.push({ type: 'fakeDeath', bricks });
  }

  /** Il se relève sous une autre forme, avec un coeur neuf. */
  private awake(): void {
    const second = this.level.boss!.second!;
    this.level = { ...this.level, rows: [...second.rows], hpScale: second.hpScale, ballSpeed: second.ballSpeed, boss: second };
    this.offset = { x: 0, y: 0, dir: 1 };
    Object.assign(this, { asleep: 0, phase: 0, coreShield: 0, open: 0 });
    this.clocks.attack = 0;
    this.build();
    this.events.push({ type: 'awake', bricks: this.bricks });
    this.serve();
  }

  /** Le mur cède vite : un renfort descend dans les cases libres. Il paie quelques boulons. */
  private callWave(): void {
    const wave = this.level.waves?.[this.waveNo];
    if (!wave || this.time > WAVE_TIME || this.remaining > WAVE_LEFT) return;
    this.waveNo++;
    const bricks: Brick[] = [];
    wave.rows.forEach((line, row) => [...line].forEach((ch, col) => {
      if (ch === '.' || !this.isFree(col, row)) return;
      const brick = this.addBrick(SYMBOLS[ch] ?? 'normal', col, row, Number(ch) || 0, wave.hpScale);
      this.irradiate(brick, this.stats.baptism);
      bricks.push(brick);
    }));
    this.endgame = 0;
    for (let i = 0; i < WAVE_COINS; i++) this.coinsFalling.push({ id: this.nextId++, x: this.paddle.x + (i - 1) * COIN_GAP, y: FIELD.top + 60, value: this.roundCoins(1), free: true });
    this.events.push({ type: 'wave_in', n: this.waveNo, bricks });
  }

  /** Une balle tombe : certains pouvoirs la rattrapent. */
  private rescue(b: Ball): boolean {
    const s = this.stats;
    if (b.spore) {
      if (this.rng.chance(s.sporeBack)) {
        b.y = BARRIER_Y;
        b.vy = -Math.abs(b.vy);
        return true;
      }
      if (s.sporeCoin) this.earn(1, b.x, FIELD.bottom - 20);
      return false;
    }
    if (this.rng.chance(s.mind)) {
      b.y = BARRIER_Y;
      b.vy = -Math.abs(b.vy);
      this.events.push({ type: 'saved', x: b.x, y: b.y });
      return true;
    }
    // Les Maudites font payer la chute d'une balle au mur.
    if (s.style.maudit > 0 && this.balls.some((k) => k !== b && !k.spore && k.y < FIELD.bottom)) {
      this.show('maudit');
      this.events.push({ type: 'sacrifice', x: b.x, y: PADDLE_Y });
      this.wave({ x: b.x, y: PADDLE_Y }, 3 + 2 * s.style.maudit, 2);
    }
    if (s.ballTax > 0) this.coins = Math.max(0, this.coins - s.ballTax);
    for (let i = 0; i < s.leaven; i++) this.spawnSpore({ x: b.x, y: BARRIER_Y });
    if (s.leaven > 0 || this.rewinds <= 0 || this.balls.some((k) => k !== b && k.y < FIELD.bottom)) return false;
    // Le coucou ne chante que pour la dernière balle.
    this.rewinds--;
    b.y = PADDLE_Y - 90;
    this.setAngle(b, this.rng.range(-0.5, 0.5));
    this.slow = 1.5;
    this.events.push({ type: 'rewind', x: b.x, y: b.y });
    return true;
  }

  // --- Balles ---------------------------------------------------------------

  private setAngle(b: Ball, angleFromUp: number): void {
    b.vx = Math.sin(angleFromUp) * b.speed;
    b.vy = -Math.cos(angleFromUp) * b.speed;
  }

  private aimFromPaddle(b: Ball): void {
    const offset = Math.max(-1, Math.min(1, (b.x - this.paddle.x) / (this.paddle.w / 2)));
    let angle = offset * MAX_ANGLE;
    // Fin de niveau : léger guidage vers les dernières briques, pour éviter les temps morts.
    if (!this.level.boss && this.remaining <= 6) {
      const target = this.bricks.find((k) => !isHard(k));
      if (target) {
        const ideal = Math.atan2(target.x + BRICK.w / 2 - b.x, b.y - (target.y + BRICK.h / 2));
        angle += Math.max(-0.35, Math.min(0.35, ideal - angle));
      }
    }
    this.setAngle(b, Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angle)));
  }

  private moveBall(b: Ball, dt: number): void {
    const r = this.radiusOf(b);
    if (b.stuck !== null) {
      b.x = this.paddle.x + b.stuck;
      b.y = PADDLE_Y - r;
      if (b.held !== null && (b.held -= dt) <= 0) this.release(b);
      return;
    }
    if (b.vy < 0 && this.stats.curve > 0 && !b.spore) {
      const to = Math.max(-1, Math.min(1, (this.paddle.x - b.x) / 50));
      this.setAngle(b, Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, Math.atan2(b.vx, -b.vy) + to * this.stats.curve * dt)));
    }
    if (b.vy < 0) dt *= RISE;
    b.warp = Math.max(0, b.warp - dt);
    if (b.ghost) {
      this.moveGhost(b, r, dt);
      return;
    }
    this.pull(b, dt);
    this.seekFew(b, dt);
    // Le réveil sonne : la balle qui redescend prend son temps.
    if (b.vy > 0 && b.y > PADDLE_Y - 90) dt *= 1 - this.stats.nearSlow;

    if (this.level.boss && this.escapeBoss(b, r)) return;

    // Un axe à la fois : la balle ne reste jamais coincée dans un coin.
    const oldX = b.x;
    b.x += b.vx * dt;
    if (b.x < FIELD.left + r || b.x > FIELD.right - r) {
      b.x = Math.max(FIELD.left + r, Math.min(FIELD.right - r, b.x));
      b.vx = -b.vx;
      this.wallBounce(b);
    } else {
      const brick = this.brickAt(b.x, b.y, r, b.warp > 0);
      if (brick && !this.strike(b, brick)) {
        b.x = oldX;
        b.vx = -b.vx;
      }
    }

    const oldY = b.y;
    b.y += b.vy * dt;
    if (b.y < FIELD.top + r) {
      b.y = FIELD.top + r;
      b.vy = -b.vy;
      this.wallBounce(b);
    } else {
      const brick = this.brickAt(b.x, b.y, r, b.warp > 0);
      if (brick && !this.strike(b, brick)) {
        b.y = oldY;
        b.vy = -b.vy;
      }
    }

    this.catchLow(b, r);
  }

  /** Duos des Passe-murs : ce qu'une balle fantôme laisse dans chaque brique traversée. */
  private cross(b: Ball, brick: Brick): void {
    const s = this.stats;
    if (s.ghostFire) this.ignite(brick);
    if (s.ghostRad) this.irradiate(brick, 1);
    if (s.ghostArc && this.rng.chance(0.4)) this.castArc(center(brick), brick);
    if (s.ghostCoin && this.rng.chance(0.12)) this.earn(1, b.x, b.y);
    if (s.ghostSpore && ++this.crossed % 3 === 0) this.spawnSpore({ x: b.x, y: b.y });
  }

  /** Balle fantôme ou rappelée : elle frappe une fois chaque brique traversée, jusqu'à la raquette. */
  private moveGhost(b: Ball, r: number, dt: number): void {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < FIELD.left + r || b.x > FIELD.right - r) {
      b.x = Math.max(FIELD.left + r, Math.min(FIELD.right - r, b.x));
      b.vx = -b.vx;
    }
    if (b.y < FIELD.top + r) {
      b.y = FIELD.top + r;
      b.vy = Math.abs(b.vy);
      // Au retour, elle peut frapper de nouveau la même brique.
      b.last = 0;
    }
    const brick = this.brickAt(b.x, b.y, r);
    if (brick && brick.id !== b.last && !isHard(brick)) {
      b.last = brick.id;
      this.touch(b, brick);
      if (!this.stats.ghostBoost) b.boost = 1;
      this.cross(b, brick);
    }
    this.catchLow(b, r);
  }

  /** Tout ce qui peut renvoyer une balle qui descend. */
  private catchLow(b: Ball, r: number): void {
    if (b.vy <= 0) return;
    this.paddleBounce(b, r);
    for (const m of this.shrooms) {
      if (b.vy <= 0 || Math.abs(b.x - m.x) > 9 + r || b.y + r < m.y || b.y > m.y + 7) continue;
      b.ghost = false;
      this.setAngle(b, Math.max(-1, Math.min(1, (b.x - m.x) / 9)) * 0.7);
      m.life--;
      this.spawnSpore({ x: m.x, y: m.y - 4 });
      this.events.push({ type: 'boing', x: m.x, y: m.y });
    }
    this.shrooms = this.shrooms.filter((m) => m.life > 0);
    for (const arm of this.arms) {
      if (b.vy > 0 && b.y + r >= arm.y && b.y < arm.y + 5 && Math.abs(b.x - arm.x) < arm.w / 2 + r) {
        this.setAngle(b, Math.max(-1, Math.min(1, (b.x - arm.x) / (arm.w / 2))) * 0.8);
        this.afterBounce(b, false);
        this.events.push({ type: 'paddle', x: b.x, y: arm.y });
      }
    }
    for (const robot of this.robots) {
      if (b.vy > 0 && b.y + r >= robot.y && b.y < robot.y + 6 && Math.abs(b.x - robot.x) < robot.w / 2 + r) {
        b.ghost = false;
        this.setAngle(b, this.rng.range(-0.7, 0.7));
        this.events.push({ type: 'robot', x: b.x, y: robot.y });
      }
    }
    if (b.vy > 0 && this.powers.shield > 0 && b.y + r >= BARRIER_Y) {
      b.ghost = false;
      this.powers.shield--;
      b.vy = -b.vy;
      this.events.push({ type: 'shieldUsed', x: b.x, y: b.y });
    }
  }

  /** Dernières briques du niveau, vers lesquelles les balles se courbent. */
  private few: Brick[] = [];

  isLast(brick: Brick): boolean {
    return this.few.includes(brick);
  }

  /** Une balle va frapper la dernière brique, ou achever le boss : le moment mérite un ralenti. */
  get climax(): boolean {
    const last = this.level.boss ? this.core : this.few.length === 1 ? this.few[0] : null;
    if (!last || last.shut || last.hp > this.ballDamage + last.dose) return false;
    const p = center(last);
    return this.balls.some((b) => b.stuck === null && !b.spore && Math.hypot(p.x - b.x, p.y - b.y) < CLIMAX_RANGE + last.w / 2
      && (p.x - b.x) * b.vx + (p.y - b.y) * b.vy > 0);
  }

  /** Fin de niveau : la balle qui monte vise la plus proche des dernières briques. */
  private seekFew(b: Ball, dt: number): void {
    if (b.vy >= 0 || this.few.length === 0) return;
    const k = this.few.reduce((best, x) => (distance(x, b) < distance(best, b) ? x : best));
    const p = center(k);
    if (p.y > b.y) return;
    const angle = Math.atan2(b.vx, -b.vy);
    const gap = Math.atan2(p.x - b.x, b.y - p.y) - angle;
    this.setAngle(b, Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angle + Math.sign(gap) * Math.min(Math.abs(gap), FEW_TURN * dt))));
  }

  /** Les aimants, et le coeur du dernier boss, courbent la trajectoire des balles proches. */
  private pull(b: Ball, dt: number): void {
    for (const k of this.pullers) {
      if (k.hp <= 0) continue;
      const p = center(k);
      const d = Math.hypot(p.x - b.x, p.y - b.y);
      const range = PULL_RANGE + k.w / 2;
      if (d > range) continue;
      const angle = Math.atan2(b.vx, -b.vy);
      const gap = Math.atan2(Math.sin(Math.atan2(p.x - b.x, b.y - p.y) - angle), Math.cos(Math.atan2(p.x - b.x, b.y - p.y) - angle));
      const turn = angle + Math.sign(gap) * Math.min(Math.abs(gap), PULL_TURN * (1 - d / range) * dt);
      // Jamais presque à l'horizontale : la balle ne reviendrait plus.
      if (Math.abs(Math.cos(turn)) > 0.3) this.setAngle(b, turn);
    }
  }

  /** Le boss avance sur la balle : on la repousse vers la face libre la plus proche, sans dégât. */
  private escapeBoss(b: Ball, r: number): boolean {
    const k = this.brickAt(b.x, b.y, r);
    if (!k) return false;
    const exits = [
      { x: k.x - r - 0.1, y: b.y, vx: -1, vy: 0 },
      { x: k.x + k.w + r + 0.1, y: b.y, vx: 1, vy: 0 },
      { x: b.x, y: k.y - r - 0.1, vx: 0, vy: -1 },
      { x: b.x, y: k.y + k.h + r + 0.1, vx: 0, vy: 1 },
    ].filter((e) => e.x > FIELD.left + r && e.x < FIELD.right - r && e.y > FIELD.top + r && !this.brickAt(e.x, e.y, r));
    if (exits.length === 0) {
      // Prise de tous côtés : elle traverse jusqu'à ressortir.
      b.x = Math.max(FIELD.left + r, Math.min(FIELD.right - r, b.x));
      b.y += b.speed * 0.5 * STEP;
      return true;
    }
    const e = exits.reduce((best, x) => (Math.hypot(x.x - b.x, x.y - b.y) < Math.hypot(best.x - b.x, best.y - b.y) ? x : best));
    b.x = e.x;
    b.y = e.y;
    if (e.vx !== 0) b.vx = Math.abs(b.vx) * e.vx;
    if (e.vy !== 0) b.vy = Math.abs(b.vy) * e.vy;
    return false;
  }

  private wallBounce(b: Ball): void {
    this.events.push({ type: 'wall', x: b.x, y: b.y });
    if (!b.spore) {
      b.walls = Math.min(3, b.walls + 1);
      if (this.stats.style.courant > 0) b.volts = Math.min(2 + this.stats.style.courant, b.volts + 1);
      if (this.stats.wallShot) this.shoot(this.paddle.x);
    }
    // Trop longtemps sans casse (boucle entre deux blocs de béton) : on dévie un peu la balle.
    if (this.sinceDamage > 5) {
      const down = b.vy > 0;
      const angle = Math.atan2(b.vx, Math.abs(b.vy)) + this.rng.range(-0.35, 0.35);
      this.setAngle(b, Math.max(-1.1, Math.min(1.1, angle)));
      if (down) b.vy = -b.vy;
    }
  }

  private paddleBounce(b: Ball, r: number): void {
    const half = this.paddle.w / 2 + r;
    if (b.y + r < PADDLE_Y || b.y > PADDLE_Y + PADDLE_H / 2 || Math.abs(b.x - this.paddle.x) > half) return;
    b.y = PADDLE_Y - r;
    // L'élan d'un coup réussi ne dure que jusqu'au renvoi suivant.
    b.speed = Math.min(this.speed * 1.35, (b.boosted ? b.speed / SMASH_SPEED : b.speed) * 1.012);
    b.boosted = false;
    this.aimFromPaddle(b);
    this.afterBounce(b, Math.abs(b.x - this.paddle.x) > this.paddle.w * 0.3);
    if ((this.stats.ghostSlow && this.slowed) || (this.stats.ghostChance > 0 && this.rng.chance(this.stats.ghostChance))) this.haunt(b);
    if (b.spore && this.stats.symbiote) this.cloneBall(b, 0.4);
    if (!b.spore && this.stats.fervor) this.pray(b);
    if (!b.spore) {
      if (this.hot > 0 && !b.hot) {
        this.hot--;
        b.hot = true;
      }
      // Une balle revenue sans rien toucher coûte la moitié de la série. Un coup réussi la sauve.
      if (this.swingTime > 0) this.smash(b);
      else {
        this.lastBounce = { ball: b, age: 0 };
        if (!b.useful && this.combo >= 10) {
          this.combo = Math.floor(this.combo / 2);
          this.events.push({ type: 'miss', x: b.x, y: PADDLE_Y });
        }
      }
      b.useful = false;
    }
    if (this.stats.sticky && !b.spore && !this.canLaunch) {
      b.stuck = Math.max(-half, Math.min(half, b.x - this.paddle.x));
      b.held = HOLD_TIME;
    }
    this.events.push({ type: 'paddle', x: b.x, y: PADDLE_Y });
    const n = this.stats.staples + (b.spore ? 0 : this.stats.bounceShots);
    for (let i = 0; i < n; i++) this.shoot(this.paddle.x + ((i + 0.5) / n - 0.5) * this.paddle.w);
    const arcs = this.stats.paddleArcs + 2 * this.powers.bolt;
    for (let i = 0; i < arcs; i++) this.castArc({ x: b.x, y: PADDLE_Y });
  }

  /** Un renvoi est une prière : la ferveur monte, et des ondes partent de la raquette. */
  private pray(b: Ball): void {
    const s = this.stats;
    const off = Math.abs(b.x - this.paddle.x) / this.paddle.w;
    this.fervor = Math.min(s.fervorMax, this.fervor + s.fervorGain + (off > 0.3 ? s.edgeFervor : 0));
    this.wave(b, s.bounceWave + (off < 0.17 ? s.centerWave : 0) + (this.fervor >= 10 ? s.prophet : 0));
    if (s.procession > 0 && ++this.returns % s.procession === 0) this.cloneBall(b, 0.5);
  }

  /** Une onde touche des briques au hasard, où qu'elles soient : la moitié d'un choc de balle. */
  private wave(from: Point, count: number, force = 1): void {
    const hits = this.pickSome(count, () => true);
    if (hits.length === 0) return;
    this.events.push({ type: 'wave', x: from.x, y: PADDLE_Y, hits: hits.map(center) });
    const amount = Math.ceil((this.ballDamage / 2) * this.stats.waveScale * force);
    for (let i = 0; i < this.stats.waveShots; i++) this.shoot(this.paddle.x + ((i + 0.5) / this.stats.waveShots - 0.5) * this.paddle.w);
    for (const k of hits) {
      this.irradiate(k, this.stats.waveRad);
      this.damage(k, amount, 'wave');
      if (this.stats.waveArc && this.rng.chance(0.3)) this.castArc(center(k), k);
    }
  }

  /** Remet la balle à neuf après un renvoi. Le bord de la raquette la rend perçante. */
  private afterBounce(b: Ball, edge: boolean): void {
    b.ghost = false;
    if (b.spore) return;
    b.boost = 1;
    b.pierce = this.stats.pierce + (edge ? this.stats.edgePierce : 0);
    b.charge = this.stats.charge;
    b.walls = 0;
  }

  /** Brique la plus proche touchée par le carré qui entoure la balle. */
  private brickAt(x: number, y: number, r: number, warping = false): Brick | null {
    let best: Brick | null = null;
    let bestD = Infinity;
    const left = BRICK.left + this.offset.x;
    const top = BRICK.top + this.offset.y;
    const c0 = Math.floor((x - r - left) / BRICK.w);
    const c1 = Math.floor((x + r - left) / BRICK.w);
    const r0 = Math.floor((y - r - top) / BRICK.h);
    const r1 = Math.floor((y + r - top) / BRICK.h);
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const k = this.grid[row]?.[col];
        if (!k || (warping && k.kind === 'portal')) continue;
        const dx = x - Math.max(k.x, Math.min(k.x + k.w, x));
        const dy = y - Math.max(k.y, Math.min(k.y + k.h, y));
        const d = dx * dx + dy * dy;
        if (d < bestD) {
          bestD = d;
          best = k;
        }
      }
    }
    for (const k of this.orbiters) if (!best && x + r > k.x && x - r < k.x + k.w && y + r > k.y && y - r < k.y + k.h) best = k;
    return best;
  }

  /** Frappe une brique. Renvoie true si la balle la traverse. */
  private strike(b: Ball, brick: Brick): boolean {
    const s = this.stats;
    if (brick.kind === 'portal') return this.warpBall(b, brick);
    if (brick.kind === 'bumper' && !b.spore) b.charge = Math.max(b.charge, s.charge) + 2 * Math.ceil(this.level.hpScale);
    if (isHard(brick)) {
      this.events.push(brick.kind === 'bumper' ? { type: 'boing', ...center(brick) } : { type: 'clang', brick });
      return false;
    }
    this.touch(b, brick);
    if (brick.hp > 0 || b.pierce <= 0) {
      b.boost = 1;
      return false;
    }
    b.pierce--;
    return true;
  }

  /** Le choc lui-même : dégâts, et tout ce que la balle porte. */
  private touch(b: Ball, brick: Brick): void {
    const s = this.stats;
    // Les effets sont posés avant le coup : une brique brisée garde son feu et ses doses.
    if ((b.spore && s.sporeFire) || this.rng.chance(s.igniteChance + 0.25 * this.powers.fire + (s.fervorFire && this.fervor >= 5 ? 1 : 0))) this.ignite(brick);
    this.irradiate(brick, (b.spore ? 0 : s.radOnHit + (this.rng.chance(s.doseChance) ? 1 : 0)) + (b.spore && s.sporeRad ? 1 : 0));
    if (b.spore) this.damage(brick, s.sporeDamage, 'spore');
    else this.ballHit(b, brick);
    if (this.rng.chance(b.spore ? (s.sporeArc ? 0.3 : 0) : s.arcChance)) this.castArc(center(brick), brick);
    if (!b.spore) for (let i = 0; i < s.hitArcs + b.volts; i++) this.castArc(center(brick), brick);
    if (b.volts > 0) this.show('courant');
    b.volts = 0;
    if (b.hot) {
      b.hot = false;
      this.show('brasier');
      for (const k of this.neighbours(brick)) this.ignite(k);
      this.queueBlast(brick, false, 1 + s.style.brasier);
    }
  }

  /** Un portail avale la balle, qui ressort de l'autre côté en gardant sa direction. */
  private warpBall(b: Ball, from: Brick): boolean {
    const all = this.bricks.filter((k) => k.kind === 'portal');
    const to = all[(all.indexOf(from) + Math.ceil(all.length / 2)) % all.length];
    const p = center(to);
    this.events.push({ type: 'warp', from: { x: b.x, y: b.y }, to: p });
    b.x = p.x;
    b.y = p.y;
    b.warp = 0.35;
    return true;
  }

  /** Chocs comptés pour le poing de fonte. */
  private strikes = 0;

  /** Choc d'une balle : élan, coup triple, clous et boulons. */
  private ballHit(b: Ball, brick: Brick): void {
    const s = this.stats;
    const p = center(brick);
    b.useful = true;
    // Passer derrière le mur paie : la balle frappe la brique dans le dos.
    const back = b.y < brick.y;
    if (back) this.events.push({ type: 'back', x: b.x, y: b.y });
    const crit = (s.doseCrit && brick.dose >= 3) || this.rng.chance(s.critChance + s.fervorCrit * this.fervor);
    const amount = (this.ballDamage + b.charge + b.walls * s.wallDamage) * b.boost * (back ? BACK_HIT : 1) * (crit ? s.critPower : 1) * (b.ghost ? s.ghostPower : 1) * (s.anvil && ++this.strikes % 8 === 0 ? 5 : 1);
    b.charge = 0;
    const spikes = s.spikes + (crit ? s.critSpikes : 0);
    const near = spikes > 0 ? this.neighbours(brick).filter((k) => !isHard(k)) : [];
    this.damage(brick, amount, 'ball');
    for (let i = 0; i < spikes && near.length > 0; i++) {
      const [k] = near.splice(Math.floor(this.rng.next() * near.length), 1);
      this.damage(k, Math.ceil(amount / 2), 'ball');
    }
    if (crit) {
      this.events.push({ type: 'crit', ...p });
      if (s.critArc) this.castArc(p, brick);
      if (s.critBlast) this.queueBlast(brick, false);
      if (s.critGhost) this.haunt(b);
      for (let i = 0; i < s.critShots; i++) this.shoot(this.paddle.x + (i - 1) * 8);
    }
    if (this.rng.chance(s.ballCoin)) this.earn(1, p.x, p.y);
  }

  private cloneBall(b: Ball, turn: number, spore = b.spore): void {
    if (this.balls.length >= MAX_BALLS) return;
    const copy: Ball = { ...b, id: this.nextId++, stuck: null, held: null, spore };
    if (b.stuck !== null) this.aimFromPaddle(copy);
    const angle = Math.atan2(copy.vx, -copy.vy) + turn;
    copy.vx = Math.sin(angle) * copy.speed;
    copy.vy = -Math.cos(angle) * copy.speed;
    // Jamais de trajectoire presque horizontale.
    if (Math.abs(copy.vy) < copy.speed * 0.35) this.setAngle(copy, Math.sign(copy.vx) * MAX_ANGLE);
    this.balls.push(copy);
  }

  private spawnSpore(p: Point): void {
    if (this.balls.length >= MAX_BALLS) return;
    const spore: Ball = {
      id: this.nextId++, x: p.x, y: p.y, vx: 0, vy: 0, speed: this.speed * 0.85, stuck: null, pierce: 0, spore: true, held: null, ...FRESH,
    };
    this.setAngle(spore, this.rng.range(-MAX_ANGLE, MAX_ANGLE));
    this.balls.push(spore);
    this.events.push({ type: 'spore', ...p });
  }

  // --- Briques --------------------------------------------------------------

  private damage(brick: Brick, amount: number, source: Source): void {
    if (brick.hp <= 0 || isHard(brick)) return;
    if (brick.shut) {
      this.events.push({ type: 'clang', brick });
      return;
    }
    this.sinceDamage = 0;
    let loss = Math.max(1, Math.round((amount + brick.dose * this.stats.dosePower) * this.stats.might * this.exposure(brick)));
    if (brick === this.core) {
      if (this.coreShield > 0) {
        this.events.push({ type: 'clang', brick });
        return;
      }
      loss = this.capCore(loss);
    }
    this.dealt[source] += Math.min(loss, brick.hp);
    brick.hp -= loss;
    if (brick.hp > 0) this.events.push({ type: 'hit', brick, source });
    else this.kill(brick, source);
  }

  /** Un coeur ne perd pas tout d'un coup, et ne saute jamais une phase. */
  private capCore(loss: number, share = CORE_HIT_MAX): number {
    const core = this.core!;
    const floor = this.phase < 2 ? Math.floor(core.maxHp * PHASES[this.phase]) : 0;
    return Math.max(0, Math.min(loss, Math.ceil(core.maxHp * share), core.hp - floor));
  }

  /** Un rayon paré ou une graine renvoyée blesse le coeur, protégé ou non. */
  private hurtCore(share: number): void {
    const core = this.core;
    if (!core || core.hp <= 0 || this.coreShield > 0) return;
    core.hp -= this.capCore(Math.ceil(core.maxHp * share), share);
    if (core.hp <= 0) this.kill(core, 'ball');
    else this.events.push({ type: 'hit', brick: core, source: 'ball' });
  }

  /** Le coeur est-il protégé par ses poches ou ses générateurs ? */
  get coreGuarded(): boolean {
    return this.open <= 0 && this.bricks.some((k) => k.kind === 'gland' || k.kind === 'generator');
  }

  /** Une brique collée à un générateur. */
  isGuarded(brick: Brick): boolean {
    if (brick.kind === 'core') return this.coreGuarded;
    if (brick.kind === 'generator') return false;
    return this.neighbours(brick).some((k) => k.kind === 'generator');
  }

  /** Part des dégâts qu'une brique subit vraiment. */
  private exposure(brick: Brick): number {
    if (!this.isGuarded(brick)) return 1;
    return brick.kind === 'core' ? CORE_GUARDED : GUARDED;
  }

  private kill(brick: Brick, source: Source): void {
    const s = this.stats;
    brick.hp = 0;
    if (brick.slot === undefined) this.setCells(brick, null);
    else this.orbiters.splice(this.orbiters.indexOf(brick), 1);
    this.bricks.splice(this.bricks.indexOf(brick), 1);
    this.combo++;
    this.events.push({ type: 'break', brick, source });

    if (this.combo % 10 === 0) this.onSeries();
    if (s.ghostSeries > 0 && this.combo % s.ghostSeries === 0) for (const b of this.balls) if (b.stuck === null) this.haunt(b);

    const p = center(brick);
    const by = (...list: Source[]) => list.includes(source);
    const burning = brick.burn > 0;
    if (brick.kind === 'barrel' || (burning && s.burnBlast) || this.rng.chance(s.blastChance)) this.queueBlast(brick, false);
    if (s.style.brasier > 0 && this.rng.chance((burning ? 0.3 : 0.06) + 0.04 * s.style.brasier)) this.embers.push({ id: this.nextId++, ...p });
    if (brick.kind === 'lock' && !this.bricks.some((k) => k.kind === 'lock')) this.openGates();
    if (this.rng.chance(s.nukeChance)) this.queueBlast(brick, true);
    if (burning && s.burnPass) for (const k of this.neighbours(brick)) this.ignite(k);
    if (this.rng.chance(s.sporeChance) || (s.shotSpore && by('shot') && this.rng.chance(0.3)) || (s.waveSpore && by('wave'))) this.spawnSpore(p);
    if (brick.dose > 0 && s.contamination > 0) {
      const dose = Math.ceil(brick.dose * s.contamination);
      for (const k of this.neighbours(brick)) this.irradiate(k, dose);
    }

    let coins = this.rng.chance(brick.kind === 'moss' ? 0.03 : s.coinChance) ? 1 : 0;
    if (brick.kind === 'chest') coins += 3;
    if (s.radCoin && brick.dose > 0 && this.rng.chance(0.35)) coins += 1;
    if (s.shotCoin && by('shot') && this.rng.chance(0.25)) coins += 1;
    if (s.blastCoin && by('blast', 'nuke') && this.rng.chance(0.25)) coins += 1;
    for (let i = 0; i < coins; i++) {
      // Plusieurs boulons tombent côte à côte.
      const x = p.x + (i - (coins - 1) / 2) * COIN_GAP;
      this.coinsFalling.push({ id: this.nextId++, x: Math.max(FIELD.left + 6, Math.min(FIELD.right - 6, x)), y: p.y, value: this.roundCoins(1), free: false });
    }

    if (brick.kind === 'chest' || (brick.kind !== 'moss' && !s.noDrops && this.rng.chance(s.dropChance))) {
      this.dropPower(p);
    }
  }

  /** Lâche un bonus au hasard. Un même bonus ne tombe pas deux fois de suite. */
  private dropPower(p: Point): void {
    const pool = POWERS.filter((x) => x.id !== this.lastDrop && !(x.id === 'shield' && this.stats.noShield) && (x.max === 0 || this.powers[x.id] < x.max));
    this.lastDrop = this.rng.weighted(pool, (x) => x.weight).id;
    this.drops.push({ id: this.nextId++, power: this.lastDrop, ...p });
  }
  private lastDrop: PowerId | null = null;

  /** Le dernier cadenas saute, ou le niveau traîne : toutes les grilles disparaissent. */
  private openGates(): void {
    const gates = this.bricks.filter((k) => k.kind === 'gate');
    if (gates.length === 0) return;
    for (const k of gates) this.setCells(k, null);
    this.bricks = this.bricks.filter((k) => k.kind !== 'gate');
    this.events.push({ type: 'open', bricks: gates });
  }

  /** Tapis roulants : toute la rangée avance d'une case, et ce qui sort d'un côté rentre de l'autre. */
  private tickBelts(dt: number): void {
    const rows = Object.entries(this.level.belts);
    if (rows.length === 0 || !this.ring('belt', dt, BELT_PERIOD)) return;
    for (const [key, dir] of rows) {
      const row = Number(key);
      const line = [...this.grid[row]];
      const moved = line.map((_, col) => line[(col - dir + BRICK.cols) % BRICK.cols]);
      // Une balle au milieu du passage : la rangée attend.
      if (line.every((k) => !k) || moved.some((k, col) => k && !line[col] && this.cellBusy(col, row))) continue;
      this.grid[row] = moved;
      moved.forEach((k, col) => {
        if (k) Object.assign(k, { col, x: BRICK.left + col * BRICK.w + this.offset.x });
      });
    }
  }

  /** Dix briques de suite : le chronomètre s'emballe, le psaume appelle la foudre. */
  private onSeries(): void {
    if (this.stats.chrono > 0) {
      if (this.haste === 0) this.events.push({ type: 'haste' });
      this.haste = HASTE_TIME;
    }
    for (let i = 0; i < this.stats.psalm; i++) this.castArc({ x: this.rng.range(FIELD.left, FIELD.right), y: FIELD.top });
  }

  /** Palier de la série en cours : les sons montent avec lui. */
  get streak(): number {
    return 1 + Math.min(19, Math.floor(this.combo / 6));
  }

  private neighbours(brick: { col: number; row: number }, radius = 1): Brick[] {
    const out: Brick[] = [];
    for (let row = brick.row - radius; row <= brick.row + radius; row++) {
      for (let col = brick.col - radius; col <= brick.col + radius; col++) {
        const k = this.grid[row]?.[col];
        if (k && k !== brick && !out.includes(k)) out.push(k);
      }
    }
    return out;
  }

  private targets(): Brick[] {
    return this.bricks.filter((k) => !isHard(k));
  }

  // --- Foudre, feu, atome ---------------------------------------------------

  /** Foudroie une brique au hasard, puis saute vers les plus proches. */
  private castArc(from: Point, except?: Brick, damage = this.stats.arcDamage): void {
    const s = this.stats;
    const pool = this.targets().filter((k) => k !== except);
    const path: Point[] = [from];
    const hits: Brick[] = [];
    let current = pool.length === 0 ? null : s.arcAim ? pool.reduce((best, k) => (k.hp > best.hp ? k : best)) : this.rng.pick(pool);
    while (current && hits.length < s.arcJumps) {
      hits.push(current);
      const p = center(current);
      path.push(p);
      pool.splice(pool.indexOf(current), 1);
      current = pool.reduce<Brick | null>((best, k) => (!best || distance(k, p) < distance(best, p) ? k : best), null);
    }
    if (hits.length === 0) return;
    this.events.push({ type: 'arc', path });
    for (const k of hits) {
      if (s.arcRad) this.irradiate(k, 1);
      if (s.shortCircuit && k.burn > 0) {
        k.burn = 0;
        this.queueBlast(k, false);
      }
      if (s.arcCoin && this.rng.chance(0.08)) this.earn(1, center(k).x, center(k).y);
      this.damage(k, damage, 'arc');
    }
    // L'écho finit toujours par se taire : 60 % de chance au plus.
    if (this.rng.chance(s.arcEcho)) this.castArc(path[path.length - 1], undefined, damage);
  }

  private ignite(brick: Brick): void {
    if (!isHard(brick)) brick.burn = BURN_TICKS * this.stats.burnTime;
  }

  private irradiate(brick: Brick, doses: number): void {
    if (doses <= 0 || isHard(brick)) return;
    brick.dose = Math.min(this.stats.maxDose, brick.dose + doses);
    if (this.stats.critical && brick.dose >= this.stats.maxDose && brick.hp > 0) {
      brick.dose = 0;
      this.queueBlast(brick, true);
    }
  }

  private tickFire(dt: number): void {
    this.clocks.fire += dt;
    if (this.clocks.fire < BURN_TICK) return;
    this.clocks.fire -= BURN_TICK;
    for (const k of this.bricks.filter((x) => x.burn > 0)) {
      k.burn--;
      if (this.rng.chance(this.stats.spreadChance)) {
        const near = this.neighbours(k).filter((x) => x.burn === 0 && !isHard(x));
        if (near.length > 0) this.ignite(this.rng.pick(near));
      }
      this.damage(k, this.stats.burnDamage, 'fire');
    }
  }

  private queueBlast(brick: Brick, nuke: boolean, force = 1): void {
    this.blasts.push({ force, t: nuke ? 0.12 : 0.07, ...center(brick), col: brick.col, row: brick.row, nuke });
  }

  private tickBlasts(dt: number): void {
    if (this.blasts.length === 0) return;
    const ready = this.blasts.filter((b) => (b.t -= dt) <= 0);
    this.blasts = this.blasts.filter((b) => b.t > 0);
    const s = this.stats;
    for (const b of ready) {
      this.events.push({ type: b.nuke ? 'nuke' : 'blast', x: b.x, y: b.y });
      const hit = this.neighbours(b, b.nuke ? 2 : 1);
      for (const k of hit) {
        if (s.blastRad) this.irradiate(k, 2);
        // Une bombe reste utile à tous les niveaux : elle enlève aussi une part de la solidité.
        const amount = b.nuke ? (3 + Math.min(k.maxHp * 0.22, this.level.hpScale * 5)) * s.nuke : (Math.ceil(this.level.hpScale) + 1 + s.blastDamage) * s.blastScale * b.force;
        this.damage(k, Math.ceil(amount), b.nuke ? 'nuke' : 'blast');
      }
    }
  }

  // --- Reliques à minuterie -------------------------------------------------

  /** Avance une horloge et dit si elle vient de sonner. */
  private ring(clock: keyof World['clocks'], dt: number, period: number): boolean {
    if ((this.clocks[clock] += dt) < period) return false;
    this.clocks[clock] = 0;
    return true;
  }

  private tickRelics(dt: number): void {
    const s = this.stats;
    if (this.jam > 0) {
      this.jam = Math.max(0, this.jam - dt);
      if (this.jam === 0) this.resizePaddle();
    }
    // Métronome et chronomètre font battre plus vite toutes les minuteries qui suivent.
    dt *= s.clockRate + (this.haste > 0 ? s.chrono : 0);
    if (s.hourglass > 0 && this.ring('hourglass', dt, SLOW_PERIOD / s.hourglass + SLOW_TIME)) {
      this.slow = SLOW_TIME;
      this.events.push({ type: 'slow' });
    }
    if (this.slowed && (s.slowArcs || s.slowShots) && this.ring('slowFire', dt, 1 / 8)) {
      if (s.slowShots) this.shoot(this.paddle.x);
      if (s.slowArcs && this.rng.chance(3 / 8)) this.castArc({ x: this.rng.range(FIELD.left, FIELD.right), y: FIELD.top });
    }
    if (s.knocks > 0 && this.ring('knocks', dt, 3)) {
      const hits = this.pickSome(s.knocks, () => true);
      this.events.push({ type: 'knock', hits: hits.map(center) });
      for (const k of hits) this.damage(k, Math.ceil(this.ballDamage * s.ghostPower), 'ghost');
    }
    if (s.prayer && this.fervorMax > 0 && this.ring('prayer', dt, 3)) this.fervor = Math.min(this.fervorMax, this.fervor + 1);
    if (s.sporeSeason && this.ring('season', dt, 8)) for (const b of this.balls.filter((k) => k.spore)) this.cloneBall(b, 0.5);
    if (s.halfLife && this.ring('decay', dt, 1.2)) {
      for (const k of this.bricks.filter((x) => x.dose > 0)) this.damage(k, 0, 'fire');
    }
    if (this.powers.laser > 0 && this.ring('laser', dt, 0.9 / this.powers.laser)) {
      this.shoot(this.paddle.x - this.paddle.w / 2 + 4);
      this.shoot(this.paddle.x + this.paddle.w / 2 - 4);
    }
    if (s.printer > 0 && this.ring('printer', dt, 0.8 / s.printer)) this.shoot(this.paddle.x);
    if (s.storm > 0 && this.ring('storm', dt, 4)) {
      for (let i = 0; i < s.storm; i++) this.castArc({ x: this.rng.range(FIELD.left, FIELD.right), y: FIELD.top });
    }
    if (s.mitosis > 0 && this.ring('mitosis', dt, 8 / s.mitosis)) {
      const free = this.balls.filter((b) => b.stuck === null && !b.spore);
      if (free.length > 0) this.cloneBall(this.rng.pick(free), 0.5);
    }
    if (s.moss > 0 && !s.noShield && this.powers.shield < 3 && this.ring('moss', dt, 14 / s.moss)) this.powers.shield++;
    if (s.volley > 0 && this.ring('volley', dt, 6)) {
      for (let i = 0; i < s.volley; i++) this.shoot(this.paddle.x + ((i + 0.5) / s.volley - 0.5) * this.paddle.w);
    }
    if (s.kindle > 0 && this.ring('kindle', dt, 5)) this.pickSome(s.kindle, (k) => k.burn === 0).forEach((k) => this.ignite(k));
    if (s.gong > 0 && this.ring('gong', dt, 8)) this.wave({ x: this.paddle.x, y: PADDLE_Y }, s.gong);
    if (s.geiger > 0 && this.ring('geiger', dt, 2)) this.pickSome(s.geiger, (k) => k.dose < s.maxDose).forEach((k) => this.irradiate(k, 1));
    if (s.reactor > 0 && this.ring('reactor', dt, 14 / s.reactor)) {
      const pool = this.targets();
      if (pool.length > 0) this.queueBlast(this.rng.pick(pool), true);
    }
  }

  /** Quelques briques au hasard parmi celles qui conviennent. */
  private pickSome(count: number, fits: (k: Brick) => boolean): Brick[] {
    const pool = this.targets().filter(fits);
    return Array.from({ length: Math.min(count, pool.length) }, () => pool.splice(Math.floor(this.rng.next() * pool.length), 1)[0]);
  }

  /** Un niveau qui traîne s'emballe jusqu'à céder. */
  private tickOverheat(dt: number): void {
    this.time += dt;
    const start = Math.max(0, (this.level.boss ? BOSS_OVERHEAT : OVERHEAT_START) - this.stats.earlyHeat);
    const level = Math.max(0, Math.floor(((this.time - start) * this.stats.heatRate) / OVERHEAT_STEP) + 1);
    if (level === this.overheat) return;
    this.overheat = level;
    this.openGates();
    this.events.push({ type: 'overheat', level });
    for (let i = 0; i < level; i++) {
      this.castArc({ x: this.rng.range(FIELD.left, FIELD.right), y: FIELD.top }, undefined, Math.ceil(this.level.hpScale) * 2);
    }
  }

  /** Quand il ne reste presque rien, l'orage finit le travail au lieu de laisser traîner. */
  private tickEndgame(dt: number): void {
    this.endgame = this.remaining <= 6 ? this.endgame + dt : 0;
    if (this.endgame < 3) return;
    this.endgame = 2.4;
    this.castArc({ x: this.rng.range(FIELD.left, FIELD.right), y: FIELD.top }, undefined, Math.ceil(this.level.hpScale));
  }

  /** Un boss va et vient, attaque, se répare, et descend quand il est blessé. */
  private tickBoss(dt: number, boss: BossDef): void {
    const core = this.core!;
    const ratio = core.hp / core.maxHp;
    const phase = ratio > PHASES[0] ? 0 : ratio > PHASES[1] ? 1 : 2;
    this.coreShield = Math.max(0, this.coreShield - dt);
    this.open = Math.max(0, this.open - dt);
    if (phase > this.phase) {
      this.phase = phase;
      this.events.push({ type: 'phase', phase });
      this.coreShield = PHASE_SHIELD;
      this.regrow(boss.phaseRegrow);
    }

    const o = this.offset;
    const before = { x: o.x, y: o.y };
    o.x += o.dir * boss.speed[this.phase] * dt;
    if (Math.abs(o.x) >= boss.sway) {
      o.x = Math.sign(o.x) * boss.sway;
      o.dir = -Math.sign(o.x);
    }
    o.y = Math.min(this.phase * boss.drop, o.y + 12 * dt);
    this.spin += (0.5 + 0.25 * this.phase) * dt;
    for (const k of this.bricks) {
      k.x += o.x - before.x;
      k.y += o.y - before.y;
    }

    this.placeOrbiters();

    if (this.beams.length > 0) {
      for (const beam of this.beams) this.tickBeam(beam, dt);
      this.beams = this.beams.filter((b) => b.fire > 0);
    } else if (this.ring('attack', dt, boss.attackPeriod[this.phase])) this.attack(boss);
    if (this.ring('regrow', dt, boss.regrowPeriod[this.phase])) this.regrow(boss.regrowCount);
  }

  private attack(boss: BossDef): void {
    const n = boss.attackCount[this.phase];
    const core = this.core!;
    if (boss.attack === 'seeds') {
      // Une graine par lancer, bien visible. La moisissure s'ajoute quand la Reine se fâche.
      for (let i = 0; i < n; i++) {
        const x = i === 0 ? this.paddle.x : this.rng.range(FIELD.left + 14, FIELD.right - 14);
        this.sheets.push({ id: this.nextId++, x, y: core.y + core.h - i * 44, mold: true, seed: i < 2 });
      }
      this.events.push({ type: 'rain', x: core.x + core.w / 2, y: core.y + core.h });
      return;
    }
    if (boss.attack === 'sweep') {
      // Le rayon part du mur le plus proche de la raquette, et s'arrête avant l'autre bord.
      const width = (FIELD.right - FIELD.left) * SWEEP_REACH;
      const fromLeft = this.paddle.x < (FIELD.left + FIELD.right) / 2;
      const x = fromLeft ? FIELD.left + BEAM_HALF : FIELD.right - BEAM_HALF;
      this.beams.push({ x, to: x + (fromLeft ? width : -width), warn: BEAM_WARN + 0.3, fire: width / SWEEP_SPEED, hit: false });
      return;
    }
    if (boss.attack === 'rain') {
      // La première goutte vise la raquette, les autres tombent autour.
      for (let i = 0; i < n; i++) {
        const x = i === 0 ? this.paddle.x : this.rng.range(FIELD.left + 10, FIELD.right - 10);
        this.sheets.push({ id: this.nextId++, x, y: core.y + core.h - i * 26, mold: true });
      }
      this.events.push({ type: 'rain', x: core.x + core.w / 2, y: core.y + core.h });
      return;
    }
    // Un rayon sur la raquette, les autres de part et d'autre, dans le terrain.
    const first = this.paddle.x;
    const side = first < (FIELD.left + FIELD.right) / 2 ? 1 : -1;
    for (let i = 0; i < n; i++) this.beams.push({ x: first + side * i * BEAM_GAP, warn: BEAM_WARN, fire: BEAM_TIME, hit: false });
    this.beams = this.beams.filter((b) => b.x > FIELD.left && b.x < FIELD.right);
  }

  private tickBeam(beam: Beam, dt: number): void {
    if (beam.warn > 0) {
      beam.warn -= dt;
      if (beam.warn <= 0) this.events.push({ type: 'beam', x: beam.x, y: PADDLE_Y });
      return;
    }
    beam.fire -= dt;
    if (beam.to !== undefined) beam.x += Math.sign(beam.to - beam.x) * SWEEP_SPEED * dt;
    if (beam.hit || Math.abs(beam.x - this.paddle.x) >= this.paddle.w / 2 + BEAM_HALF - 2) return;
    beam.hit = true;
    if (this.swingTime > 0) {
      // Un coup de raquette au bon moment renvoie le rayon.
      beam.fire = 0;
      this.swingHit = true;
      this.hurtCore(PARRY);
      this.events.push({ type: 'parry', x: beam.x, y: PADDLE_Y });
      return;
    }
    if (this.powers.shield > 0) {
      this.powers.shield--;
      this.events.push({ type: 'blocked', x: beam.x, y: PADDLE_Y });
    } else {
      this.jam = JAM_TIME + 1;
      this.resizePaddle();
      this.coins = Math.max(0, this.coins - 5);
      this.events.push({ type: 'burned', x: beam.x, y: PADDLE_Y });
    }
  }

  /** Le boss refait pousser ce qui lui manque, ses protections comprises. */
  private regrow(count: number): void {
    const orbit = this.level.boss?.orbit ?? 0;
    const slots = Array.from({ length: orbit }, (_, i) => i).filter((i) => !this.orbiters.some((k) => k.slot === i));
    for (const slot of slots.slice(0, count)) this.events.push({ type: 'grow', brick: this.addOrbiter(slot) });
    this.placeOrbiters();
    const free = this.level.rows.flatMap((line, row) =>
      [...line].flatMap((ch, col) => (/[1-4GP]/.test(ch) && !this.grid[row][col] && !this.cellBusy(col, row) ? [{ col, row, ch }] : [])));
    for (let i = 0; i < count && free.length > 0; i++) {
      const [cell] = free.splice(Math.floor(this.rng.next() * free.length), 1);
      this.events.push({ type: 'grow', brick: this.addBrick(SYMBOLS[cell.ch] ?? 'normal', cell.col, cell.row, Number(cell.ch) || 0) });
    }
  }

  private cellBusy(col: number, row: number): boolean {
    const x = BRICK.left + this.offset.x + col * BRICK.w;
    const y = BRICK.top + this.offset.y + row * BRICK.h;
    return this.balls.some((b) => b.x > x - 5 && b.x < x + BRICK.w + 5 && b.y > y - 5 && b.y < y + BRICK.h + 5);
  }

  private tickMachines(dt: number): void {
    for (const brick of [...this.bricks]) {
      if (brick.kind === 'crawler' || brick.kind === 'shell' || brick.kind === 'roach') this.tickCreature(brick, dt);
      if (!['turret', 'eye', 'repair', 'mushroom'].includes(brick.kind)) continue;
      brick.cooldown -= dt;
      if (brick.cooldown > 0) continue;
      if (brick.kind === 'turret' || brick.kind === 'eye') {
        brick.cooldown = TURRET_PERIOD * this.rng.range(0.8, 1.2);
        this.sheets.push({ id: this.nextId++, x: brick.x + brick.w / 2, y: brick.y + brick.h, mold: false });
        this.events.push({ type: 'spit', brick });
      } else if (brick.kind === 'repair') {
        brick.cooldown = REPAIR_PERIOD;
        const healed = this.neighbours(brick).filter((k) => !isHard(k) && k.hp < k.maxHp);
        for (const k of healed) k.hp = Math.min(k.maxHp, k.hp + Math.ceil(this.level.hpScale / 2));
        if (healed.length > 0) this.events.push({ type: 'repair', brick, healed });
      } else {
        brick.cooldown = GROW_PERIOD;
        this.grow(brick);
      }
    }
  }

  /** Chenille : elle avance. Tortue : elle se ferme et s'ouvre. Cafard : il fuit la balle. */
  private tickCreature(brick: Brick, dt: number): void {
    brick.cooldown -= dt;
    if (brick.kind === 'shell') {
      if (brick.cooldown > 0) return;
      brick.shut = !brick.shut;
      brick.cooldown = brick.shut ? SHELL_SHUT : SHELL_OPEN;
    } else if (brick.kind === 'crawler') {
      if (brick.cooldown > 0) return;
      brick.cooldown = CRAWL_PERIOD;
      if (!this.moveTo(brick, brick.col + brick.dir, brick.row)) brick.dir = -brick.dir;
    } else if (brick.cooldown <= 0 && brick.grown < MAX_FLIGHTS) {
      if (!this.balls.some((b) => b.stuck === null && distance(brick, b) < ROACH_RANGE)) return;
      const spots: { col: number; row: number }[] = [];
      for (let row = Math.max(0, brick.row - 3); row <= Math.min(9, brick.row + 3); row++) {
        for (let col = 0; col < BRICK.cols; col++) if (Math.abs(col - brick.col) > 1 && this.isFree(col, row)) spots.push({ col, row });
      }
      if (spots.length === 0) return;
      const to = this.rng.pick(spots);
      this.moveTo(brick, to.col, to.row);
      brick.grown++;
      brick.cooldown = ROACH_REST;
      this.events.push({ type: 'flee', x: brick.x, y: brick.y });
    }
  }

  private isFree(col: number, row: number): boolean {
    return this.grid[row]?.[col] === null && !this.cellBusy(col, row);
  }

  private moveTo(brick: Brick, col: number, row: number): boolean {
    if (!this.isFree(col, row)) return false;
    this.setCells(brick, null);
    Object.assign(brick, { col, row, x: BRICK.left + col * BRICK.w + this.offset.x, y: BRICK.top + row * BRICK.h + this.offset.y });
    this.setCells(brick, brick);
    return true;
  }

  /** Un champignon fait pousser une petite brique dans une case libre à côté de lui. */
  private grow(brick: Brick): void {
    if (brick.grown >= MAX_GROWN) return;
    const free: { col: number; row: number }[] = [];
    for (let row = brick.row - 1; row <= brick.row + 1; row++) {
      for (let col = brick.col - 1; col <= brick.col + 1; col++) {
        if (this.grid[row]?.[col] !== null) continue;
        if (!this.cellBusy(col, row)) free.push({ col, row });
      }
    }
    if (free.length === 0) return;
    const cell = this.rng.pick(free);
    brick.grown++;
    this.events.push({ type: 'grow', brick: this.addBrick('moss', cell.col, cell.row, 1) });
  }

  // --- Tirs, bonus, boulons -------------------------------------------------

  private shoot(x: number): void {
    if (this.shots.length > 60) return;
    for (const dx of this.stats.twinShot ? [-2, 2] : [0]) {
      this.shots.push({ id: this.nextId++, x: x + dx, y: PADDLE_Y - 4, pierce: this.stats.pierce + this.stats.shotPierce });
    }
    this.events.push({ type: 'shoot', x, y: PADDLE_Y });
  }

  private moveShots(dt: number): void {
    const s = this.stats;
    this.shots = this.shots.filter((shot) => {
      shot.y -= SHOT_SPEED * dt;
      if (shot.y < FIELD.top) return false;
      const brick = this.brickAt(shot.x, shot.y, 1);
      if (!brick) return true;
      if (brick.kind === 'portal') {
        // Un tir ressort par l'autre portail, toujours vers le haut.
        const all = this.bricks.filter((k) => k.kind === 'portal');
        const to = all[(all.indexOf(brick) + Math.ceil(all.length / 2)) % all.length];
        if (to.y >= brick.y) return false;
        shot.x = to.x + to.w / 2;
        shot.y = to.y - 2;
        return true;
      }
      if (isHard(brick)) return false;
      if (s.shotFire && this.rng.chance(0.35)) this.ignite(brick);
      if (s.shotRad) this.irradiate(brick, 1);
      this.damage(brick, s.shotDamage * (this.rng.chance(s.goldShot) ? 3 : 1), 'shot');
      if (s.shotArc && this.rng.chance(0.25)) this.castArc(center(brick), brick);
      return brick.hp <= 0 && shot.pierce-- > 0;
    });
  }

  private touchesPaddle(o: Point, reach: number): boolean {
    return o.y > PADDLE_Y - 6 && o.y < PADDLE_Y + PADDLE_H + 4 && Math.abs(o.x - this.paddle.x) < this.paddle.w / 2 + reach;
  }

  /** Une graine tombe lentement. Un coup de raquette la renvoie dans le coeur, sinon elle prend racine. */
  private moveSeed(s: Sheet, dt: number): boolean {
    const core = this.core!;
    if (s.back) {
      const c = center(core);
      const d = Math.hypot(c.x - s.x, c.y - s.y);
      if (d < 16) {
        this.hurtCore(SEED_HIT);
        this.open = OPEN_TIME;
        this.events.push({ type: 'seedHit', x: s.x, y: s.y });
        return false;
      }
      s.x += ((c.x - s.x) / d) * SEED_BACK * dt;
      s.y += ((c.y - s.y) / d) * SEED_BACK * dt;
      return true;
    }
    s.y += SEED_SPEED * dt;
    if (this.swingTime > 0 && Math.abs(s.x - this.paddle.x) < this.paddle.w / 2 + 9 && s.y > PADDLE_Y - 30 && s.y < PADDLE_Y + 10) {
      s.back = true;
      this.swingHit = true;
      this.events.push({ type: 'seedBack', x: s.x, y: s.y });
      return true;
    }
    if (s.y < FIELD.bottom) return true;
    this.regrow(2);
    this.events.push({ type: 'root', x: s.x, y: FIELD.bottom - 8 });
    return false;
  }

  private moveSheets(dt: number): void {
    this.sheets = this.sheets.filter((s) => {
      if (s.seed && !this.moveSeed(s, dt)) return false;
      if (s.back) return true;
      if (!s.seed) s.y += SHEET_SPEED * dt;
      if (!this.touchesPaddle(s, 3)) return s.y < FIELD.bottom;
      if (this.stats.thickSkin) {
        this.earn(3, s.x, s.y);
        this.eat();
        return false;
      }
      this.jam = JAM_TIME;
      this.resizePaddle();
      this.events.push({ type: 'jam', x: s.x, y: s.y });
      return false;
    });
  }

  private moveDrops(dt: number): void {
    this.drops = this.drops.filter((d) => {
      d.y += DROP_SPEED * dt;
      this.attract(d, dt);
      // Les bonus dérivent vers la raquette quand ils approchent.
      if (d.y > PADDLE_Y - 150) d.x += Math.max(-55 * dt, Math.min(55 * dt, this.paddle.x - d.x));
      const caught = this.touchesPaddle(d, 8);
      if (caught) {
        this.eat();
        this.applyPower(d.power, d.x, d.y);
        if (this.stats.doubleBonus) this.applyPower(d.power, d.x, d.y - 14);
      }
      return !caught && d.y < FIELD.bottom;
    });
  }

  private moveCoins(dt: number): void {
    this.coinsFalling = this.coinsFalling.filter((c) => {
      c.y += COIN_SPEED * dt;
      this.attract(c, dt);
      const byRobot = this.robots.some((r) => Math.abs(c.x - r.x) < r.w / 2 + 3 && Math.abs(c.y - r.y) < 6);
      if (!byRobot && !this.touchesPaddle(c, 8)) {
        if (c.y >= FIELD.bottom && !c.free) this.purse = 0;
        return c.y < FIELD.bottom;
      }
      this.earn(c.value, c.x, c.y);
      if (!byRobot) this.eat();
      if (this.stats.coinWave > 0) this.wave({ x: c.x, y: PADDLE_Y }, this.stats.coinWave);
      if (!c.free && this.jackpot > 0 && ++this.purse >= this.jackpot) {
        this.purse = 0;
        this.show('comptoir');
        this.events.push({ type: 'jackpot', x: c.x, y: c.y });
        this.rainCoins(4 + this.stats.style.comptoir);
        this.dropPower({ x: this.paddle.x, y: FIELD.top + 10 });
      }
      return false;
    });
    this.coinsFalling.push(...this.sky);
    this.sky = [];
  }

  /** Boulons d'une pluie, en attente d'une image : on ne touche pas à la liste pendant qu'on la parcourt. */
  private sky: Coin[] = [];

  private rainCoins(n: number): void {
    for (let i = 0; i < n; i++) {
      this.sky.push({ id: this.nextId++, x: this.rng.range(FIELD.left + 12, FIELD.right - 12), y: FIELD.top - i * 16, value: 1, free: true });
    }
  }

  /** Aimant et mains avides : tout ce qui est bon à prendre file vers la raquette. */
  private attract(o: Point, dt: number): void {
    if (!this.stats.magnet && this.powers.magnet === 0) return;
    o.x += Math.max(-150 * dt, Math.min(150 * dt, this.paddle.x - o.x));
  }

  /** Braises des Brûleurs : attrapée, chacune charge la prochaine balle renvoyée. */
  private moveEmbers(dt: number): void {
    this.embers = this.embers.filter((e) => {
      e.y += EMBER_SPEED * dt;
      this.attract(e, dt);
      if (!this.touchesPaddle(e, 8)) return e.y < FIELD.bottom;
      this.eat();
      this.hot = Math.min(3, this.hot + 1);
      this.events.push({ type: 'ember', x: e.x, y: e.y });
      return false;
    });
  }

  /** Arrondit au hasard, pour que +30 % compte même sur un seul boulon. */
  private roundCoins(n: number): number {
    const v = n * this.stats.coinValue;
    return Math.floor(v) + (this.rng.chance(v % 1) ? 1 : 0);
  }

  private earn(value: number, x: number, y: number): void {
    this.coins += value;
    this.events.push({ type: 'coin', value, x, y });
  }

  /** Le premier bras fait miroir à la raquette, le second la suit de loin, les autres gardent le centre. */
  private moveArms(dt: number): void {
    this.arms.forEach((a, i) => {
      const middle = (FIELD.left + FIELD.right) / 2;
      const goal = i === 0 ? 2 * middle - this.paddle.x : i === 1 ? this.paddle.x + (this.paddle.x < middle ? 55 : -55) : middle;
      const move = Math.max(-420 * dt, Math.min(420 * dt, goal - a.x));
      a.x = Math.max(FIELD.left + a.w / 2, Math.min(FIELD.right - a.w / 2, a.x + move));
    });
  }

  private moveRobots(dt: number): void {
    this.robots.forEach((r, i) => {
      // Chaque robot vise la balle descendante la plus basse, le deuxième prend la suivante.
      const falling = this.balls.filter((b) => b.vy > 0 && b.y > PADDLE_Y - 60).sort((a, b) => b.y - a.y);
      const goal = falling[i]?.x ?? falling[0]?.x ?? this.paddle.x + (i === 0 ? -50 : 50);
      const move = Math.max(-150 * dt, Math.min(150 * dt, goal - r.x));
      r.x = Math.max(FIELD.left + r.w / 2, Math.min(FIELD.right - r.w / 2, r.x + move));
    });
  }

  applyPower(id: PowerId, x: number, y: number): void {
    this.events.push({ type: 'power', power: id, x, y });
    this.wave({ x, y }, this.stats.bonusWave);
    if (this.stats.trance) this.freeze = Math.max(this.freeze, 1);
    if (id === 'multi') {
      for (const b of this.balls.filter((k) => !k.spore).slice(0, 8)) {
        this.cloneBall(b, -0.4);
        this.cloneBall(b, 0.4);
      }
      return;
    }
    if (id === 'bomb') for (const k of this.pickSome(3, () => true)) this.queueBlast(k, true);
    if (id === 'rain') this.rainCoins(8);
    if (id === 'spores') for (let i = 0; i < 8; i++) this.spawnSpore({ x, y: PADDLE_Y - 6 });
    if (id === 'garden') for (let i = 0; i < 3; i++) this.plant(FIELD.left + 40 + i * 70 + this.rng.range(-20, 20), 8);
    const { max } = powerById(id);
    if (max === 0) return;
    if (id === 'slow') for (const b of this.balls) this.scaleSpeed(b, (1 - 0.12 * (this.powers.slow + 1)) / (1 - 0.12 * this.powers.slow));
    if (id === 'robot') this.robots.push({ id: this.nextId++, x, y: ROBOT_Y, w: 26 });
    if (id === 'arm') this.arms.push({ id: this.nextId++, x: this.paddle.x, y: ARM_Y - this.arms.length * 14, w: 28 });
    this.powers[id] = Math.min(max, this.powers[id] + 1);
    if (id === 'wide') this.resizePaddle();
  }

  private resizePaddle(): void {
    const jam = this.jam > 0 ? JAM_FACTOR : 1;
    this.paddle.w = Math.round(Math.min(150, this.stats.paddleW * (1 + 0.3 * this.powers.wide) * (1 + GROWTH_WIDTH * this.growth)) * jam);
    this.movePaddle(this.goal);
    const half = this.paddle.w / 2;
    this.paddle.x = Math.min(FIELD.right - half, Math.max(FIELD.left + half, this.paddle.x));
  }
}

/** Une balle neuve : aucun élan, aucune charge. */
const FRESH = { charge: 0, walls: 0, boost: 1, boosted: false, volts: 0, hot: false, ghost: false, last: 0, warp: 0, useful: true };

const center = (b: Brick): Point => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });
const distance = (b: Brick, p: Point): number => Math.hypot(b.x + b.w / 2 - p.x, b.y + b.h / 2 - p.y);

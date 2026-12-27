import { STEP } from '../config';
import type { FamilyId } from './families';
import { Rng } from './rng';

/** Acte 2 : une arène fermée par quatre raquettes, et un noyau derrière trois anneaux percés qui tournent. */
export const ARENA = { left: 4, right: 236, top: 48, bottom: 346, corner: 26 };
export const CENTER = { x: (ARENA.left + ARENA.right) / 2, y: (ARENA.top + ARENA.bottom) / 2 };
export const BALL_R = 3;
export const CORE_R = 12;
export const CORE_HP = 36;
/** Le noyau a trois vies d'affilée. Entre deux, le mur se reforme et rien ne le blesse pendant un instant. */
export const CORE_STAGES = 3;
const REFORM = 1.2;
/** Demi-longueur et épaisseur des raquettes. */
export const PAD = { half: 34, thick: 7 };
/** Course d'une raquette de part et d'autre du milieu, sans entrer dans les coins. */
export const REACH = { x: CENTER.x - ARENA.left - ARENA.corner - PAD.half, y: CENTER.y - ARENA.top - ARENA.corner - PAD.half };
export const PORTAL_LIVES = 3;

export type SideId = 'top' | 'right' | 'bottom' | 'left';
export const SIDES: Record<SideId, { nx: number; ny: number }> = {
  top: { nx: 0, ny: 1 }, right: { nx: -1, ny: 0 }, bottom: { nx: 0, ny: -1 }, left: { nx: 1, ny: 0 },
};
export const SIDE_IDS = Object.keys(SIDES) as SideId[];

/**
 * Un seul geste, de gauche à droite, bouge les quatre raquettes. Vers la gauche, celle du bas va à gauche, celle de gauche descend,
 * celle du haut va à droite et celle de droite monte. Vers la droite, tout s'inverse.
 */
const MIRROR: Record<SideId, 1 | -1> = { top: -1, right: 1, bottom: 1, left: -1 };

/** Chaque anneau a une brèche de quelques briques : quand elles s'alignent, le noyau est à découvert. */
export interface Ring { radius: number; count: number; gap: number; hp: number; spin: number }
const RINGS: readonly Ring[] = [
  { radius: 52, count: 20, gap: 4, hp: 1, spin: 0.22 },
  { radius: 38, count: 14, gap: 3, hp: 2, spin: -0.34 },
  { radius: 25, count: 8, gap: 2, hp: 3, spin: 0.5 },
];
/** Briques réduites : la place gagnée laisse le temps de réagir. */
export const SHRINK = 0.7;
const SEGMENT = { w: 20 * SHRINK, h: 10 * SHRINK };
const SPEED = 155;

/** Ce qui change d'un étage à l'autre de la descente. */
export interface Depth {
  rings: readonly Ring[];
  coreHp: number;
  /** Paliers du noyau : entre deux, le mur se reforme. */
  stages: number;
  speed: number;
  /** L'eau fait tourner les balles, en radians par seconde. */
  swirl?: number;
  /** Secondes entre deux braises crachées par le noyau. */
  spit?: number;
  /** Braises lancées ensemble. */
  volley?: number;
  /** Le noyau tourne autour du milieu, à cette distance. */
  sway?: number;
}
export const TRIAL: Depth = { rings: RINGS, coreHp: CORE_HP, stages: CORE_STAGES, speed: SPEED };

/** Trouvailles de la descente, toutes à zéro au départ. */
export interface Boons { wide: number; grip: number; heavy: number; twin: number; point: number; net: number }
export const NO_BOONS: Boons = { wide: 0, grip: 0, heavy: 0, twin: 0, point: 0, net: 0 };

/** Coup de raquette : temps pendant lequel il attend la balle, tolérance après un renvoi, puis repos. */
const SWING = { time: 0.17, late: 0.08, rest: 0.32 };
/** Coup réussi : vitesse, dégâts en plus, et briques traversées. */
const SMASH = { speed: 1.35, force: 2, through: 2 };
const EMBER = { speed: 95, back: 260, r: 5 };
/** Une braise reçue rétrécit les raquettes pendant ce temps. */
const BURN = { time: 3.5, size: 0.65 };
const MAX_SPEED = 215;
const FASTER = 1.01;
/** Une raquette renvoie vers le noyau. Le point d'impact écarte la balle de cette ligne. */
const PULL = 1;
const SPREAD = (16 * Math.PI) / 180;
const MAX_ANGLE = (62 * Math.PI) / 180;
/** Le noyau attire les balles qui viennent vers lui : portée, puis virage en radians par seconde. */
const LURE = { reach: 95, turn: 1.5 };
const CURSED_PACE = 1.25;
const MAX_BALLS = 6;
/** Portée de la foudre, puis de l'explosion. */
const ARC_REACH = 34;
const BLAST_REACH = 18;
const BOMB = { reach: 30, fuse: 0.8, damage: 2 };
const SHOT_SPEED = 240;
/** Durée du ralenti et de la croissance donnés par une raquette, puis leur force. */
const SLOW = { time: 1.5, pace: 0.65 };
const GROW = { time: 4, size: 1.3 };
/** Repos, en secondes, entre deux balles sauvées par le Bounce. */
const RESCUE = 20;

/** Ce qui passe de l'acte 1 à l'acte 2 : trois bonus de raquette et trois de balle, chacun porté par une famille. */
export const SLOTS = 3;
export interface Kit { pads: (FamilyId | null)[]; balls: (FamilyId | null)[] }
export const EMPTY_KIT: Kit = { pads: [null, null, null], balls: [null, null, null] };

/** Les quatre raquettes portent tous ces bonus à la fois, et ils se cumulent. */
export const PAD_BONUS: Record<FamilyId, string> = {
  courant: 'Chaque choc foudroie 2 briques proches.',
  brasier: 'Chaque choc explose et blesse les briques voisines.',
  souche: 'La balle se double au premier choc.',
  atelier: 'La raquette tire 3 agrafes vers le noyau.',
  comptoir: 'Une brique cassée sur 3 blesse aussi le noyau.',
  atome: 'Le premier choc pose une bombe.',
  forge: 'La balle fait 2 fois plus de dégâts.',
  horloge: 'Le temps ralentit pendant 1,5 s.',
  chair: 'Tes raquettes grandissent pendant 4 s.',
  spectre: 'La balle traverse les briques et les blesse.',
  rebond: 'Une onde blesse les 3 briques les plus proches.',
  maudit: 'Dégâts 2 fois plus forts, mais balle plus rapide.',
};
/** Effet permanent sur toutes les balles. */
export const BALL_BONUS: Record<FamilyId, string> = {
  courant: 'Un choc sur 4 foudroie 2 briques proches.',
  brasier: 'Un choc sur 4 explose.',
  souche: 'Tu lances 1 balle de plus.',
  atelier: 'Un choc sur 3 tire une agrafe vers le noyau.',
  comptoir: 'Tu pars avec 1 vie de plus.',
  atome: 'Un choc sur 6 pose une bombe.',
  forge: 'Le noyau prend 1 dégât de plus à chaque choc.',
  horloge: 'Tes balles vont 15 % moins vite.',
  chair: 'Tes balles sont plus grosses.',
  spectre: 'La balle traverse les briques qu\'elle casse.',
  rebond: 'Une balle perdue revient, une fois toutes les 20 s.',
  maudit: 'Dégâts 2 fois plus forts, mais 1 vie de moins.',
};

export interface PortalShot { id: number; x: number; y: number; vx: number; vy: number }
export interface PortalBomb { id: number; x: number; y: number; left: number }
export interface PortalBrick { id: number; ring: number; slot: number; hp: number; max: number; x: number; y: number; angle: number }
export interface PortalBall { id: number; x: number; y: number; vx: number; vy: number; speed: number; powers: readonly FamilyId[]; stuck: boolean; inside: Set<number>; /** Briques qu'un coup puissant traverse encore. */ smash: number }
export interface Ember { id: number; x: number; y: number; vx: number; vy: number; back: boolean }
export type PortalEvent =
  | { type: 'paddle'; side: SideId; x: number; y: number }
  | { type: 'wall' | 'split' | 'shot' | 'bomb' | 'rescue' | 'reform'; x: number; y: number }
  | { type: 'hit' | 'break'; x: number; y: number; ring: number }
  | { type: 'core'; x: number; y: number; hp: number }
  | { type: 'arc'; x: number; y: number; tx: number; ty: number; power: FamilyId }
  | { type: 'blast'; x: number; y: number; big: boolean }
  | { type: 'swing' | 'smash' | 'ember' | 'burned' | 'parry'; x: number; y: number }
  | { type: 'lifeLost' | 'won' | 'lost' };

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export class Portal {
  /** Position de la main de gauche à droite, dans les limites des raquettes. */
  aim = CENTER.x;
  balls: PortalBall[] = [];
  bricks: PortalBrick[] = [];
  coreHp: number;
  embers: Ember[] = [];
  /** Centre du noyau. Celui du Portier se promène. */
  heart = { x: CENTER.x, y: CENTER.y };
  shots: PortalShot[] = [];
  bombs: PortalBomb[] = [];
  lives = PORTAL_LIVES;
  readonly radius: number;
  time = 0;
  state: 'playing' | 'won' | 'lost' = 'playing';
  events: PortalEvent[] = [];
  /** Secondes de ralenti et de croissance qui restent, puis repos du sauvetage. */
  slow = 0;
  grown = 0;
  rescue = 0;
  /** Secondes pendant lesquelles le noyau ne craint rien. */
  shield = 0;
  /** Raquettes brûlées, puis coup en cours et repos avant le suivant. */
  burned = 0;
  swinging = 0;
  private rest = 0;
  private late: { ball: PortalBall; left: number } | null = null;
  private nets: number;
  private spat = 0;
  private hits = 0;
  private sales = 0;
  private turn: number[];
  private nextId = 1;
  private rng: Rng;

  constructor(seed: number, readonly kit: Kit = EMPTY_KIT, readonly depth: Depth = TRIAL, readonly boons: Boons = NO_BOONS) {
    this.turn = depth.rings.map(() => 0);
    this.coreHp = depth.coreHp;
    this.nets = boons.net;
    this.rng = new Rng(seed);
    this.radius = this.has('chair') ? BALL_R * 1.5 : BALL_R;
    this.lives += (this.has('comptoir') ? 1 : 0) - (this.has('maudit') ? 1 : 0);
    this.build();
    this.rotate(0);
    this.serve();
  }

  /** Pose les trois anneaux. Les briques encore debout restent comme elles sont. */
  private build(): void {
    this.depth.rings.forEach((r, ring) => {
      for (let slot = r.gap; slot < r.count; slot++) if (!this.bricks.some((k) => k.ring === ring && k.slot === slot)) this.bricks.push({ id: this.nextId++, ring, slot, hp: r.hp, max: r.hp, x: 0, y: 0, angle: 0 });
    });
  }

  get waiting(): boolean {
    return this.balls.some((b) => b.stuck);
  }

  /** Vrai si toutes les balles portent ce bonus. */
  has(family: FamilyId): boolean {
    return this.kit.balls.includes(family);
  }

  /** Familles que portent les quatre raquettes. */
  get pads(): FamilyId[] {
    return [...new Set(this.kit.pads.filter((f) => f !== null))];
  }

  /** Demi-longueur des raquettes en ce moment. */
  get half(): number {
    return PAD.half * (1 + 0.1 * this.boons.wide) * (this.grown > 0 ? GROW.size : 1) * (this.burned > 0 ? BURN.size : 1);
  }

  /** Coup de raquette : les quatre frappent ensemble. Réussi si une balle ou une braise les touche au même moment. */
  swing(): boolean {
    if (this.state !== 'playing' || this.rest > 0 || this.balls.every((b) => b.stuck)) return false;
    this.swinging = SWING.time;
    this.rest = SWING.rest;
    this.events.push({ type: 'swing', x: CENTER.x, y: CENTER.y });
    if (this.late && this.balls.includes(this.late.ball)) this.smash(this.late.ball);
    return true;
  }

  private smash(b: PortalBall): void {
    this.late = null;
    if (b.smash > 0) return;
    b.smash = SMASH.through;
    b.speed *= SMASH.speed;
    this.head(b, b.vx, b.vy);
    this.events.push({ type: 'smash', x: b.x, y: b.y });
  }

  /** Fin du coup puissant : la balle reprend sa vitesse. */
  private calm(b: PortalBall): void {
    if (b.smash <= 0) return;
    b.smash = 0;
    b.speed /= SMASH.speed;
    this.head(b, b.vx, b.vy);
  }

  move(x: number): void {
    this.aim = clamp(x, CENTER.x - REACH.x, CENTER.x + REACH.x);
  }

  /** Milieu d'une raquette le long de son bord. */
  pad(side: SideId): number {
    const axis = SIDES[side].nx ? 'y' : 'x';
    return CENTER[axis] + MIRROR[side] * ((this.aim - CENTER.x) / REACH.x) * REACH[axis];
  }

  launch(): void {
    for (const b of this.balls) {
      if (!b.stuck) continue;
      b.stuck = false;
      this.head(b, this.rng.range(-0.35, 0.35), -1);
    }
  }

  step(): void {
    if (this.state !== 'playing') return;
    this.time += STEP;
    this.slow = Math.max(0, this.slow - STEP);
    this.grown = Math.max(0, this.grown - STEP);
    this.rescue = Math.max(0, this.rescue - STEP);
    this.shield = Math.max(0, this.shield - STEP);
    this.burned = Math.max(0, this.burned - STEP);
    this.swinging = Math.max(0, this.swinging - STEP);
    this.rest = Math.max(0, this.rest - STEP);
    if (this.late && (this.late.left -= STEP) <= 0) this.late = null;
    const { sway } = this.depth;
    if (sway) this.heart = { x: CENTER.x + Math.cos(this.time * 0.6) * sway, y: CENTER.y + Math.sin(this.time * 0.9) * sway };
    this.rotate(STEP);
    this.fly();
    this.spit();
    if (this.state !== 'playing') return;
    for (const b of [...this.balls]) {
      if (b.stuck) {
        b.x = this.pad('bottom');
        b.y = ARENA.bottom - PAD.thick - this.radius - 1;
      } else this.advance(b);
      if (this.state !== 'playing') return;
    }
    if (this.balls.length > 0) return;
    this.lives--;
    this.embers = [];
    this.events.push({ type: 'lifeLost' });
    if (this.lives > 0) this.serve();
    else this.end('lost');
  }

  private end(state: 'won' | 'lost'): void {
    this.state = state;
    this.events.push({ type: state });
  }

  private serve(): void {
    const speed = this.depth.speed * (this.has('horloge') ? 0.85 : 1) * (1 - 0.06 * this.boons.heavy);
    for (let i = (this.has('souche') ? 2 : 1) + this.boons.twin; i > 0; i--) {
      this.balls.push({ id: this.nextId++, x: this.pad('bottom'), y: ARENA.bottom - PAD.thick - this.radius - 1, vx: 0, vy: 0, speed, powers: [], stuck: true, inside: new Set(), smash: 0 });
    }
  }

  private head(b: PortalBall, vx: number, vy: number): void {
    const n = Math.hypot(vx, vy) || 1;
    b.vx = (vx / n) * b.speed;
    b.vy = (vy / n) * b.speed;
  }

  private rotate(dt: number): void {
    this.depth.rings.forEach((r, i) => { this.turn[i] += r.spin * dt; });
    for (const k of this.bricks) {
      const r = this.depth.rings[k.ring];
      k.angle = this.turn[k.ring] + (k.slot / r.count) * Math.PI * 2;
      k.x = this.heart.x + Math.cos(k.angle) * r.radius;
      k.y = this.heart.y + Math.sin(k.angle) * r.radius;
    }
  }

  private advance(b: PortalBall): void {
    const dt = STEP * (this.slow > 0 ? SLOW.pace : 1);
    this.lure(b, dt);
    if (this.depth.swirl) this.veer(b, this.depth.swirl * dt);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    this.corners(b);
    for (const side of SIDE_IDS) if (this.paddle(b, side)) break;
    const out = this.radius * 2;
    if (b.x < ARENA.left - out || b.x > ARENA.right + out || b.y < ARENA.top - out || b.y > ARENA.bottom + out) {
      const free = this.has('rebond') && this.rescue <= 0;
      if (free || this.nets > 0) {
        if (free) this.rescue = RESCUE;
        else this.nets--;
        b.x = clamp(b.x, ARENA.left + out, ARENA.right - out);
        b.y = clamp(b.y, ARENA.top + out, ARENA.bottom - out);
        this.head(b, this.heart.x - b.x, this.heart.y - b.y);
        this.events.push({ type: 'rescue', x: b.x, y: b.y });
      } else this.balls = this.balls.filter((o) => o !== b);
      return;
    }
    this.core(b);
    if (this.state === 'playing') this.wall(b);
  }

  /** Une balle qui va vers le noyau s'incurve vers lui. */
  private lure(b: PortalBall, dt: number): void {
    const dx = this.heart.x - b.x;
    const dy = this.heart.y - b.y;
    if (Math.hypot(dx, dy) > LURE.reach || b.vx * dx + b.vy * dy <= 0) return;
    const off = Math.atan2(b.vx * dy - b.vy * dx, b.vx * dx + b.vy * dy);
    this.veer(b, clamp(off, -LURE.turn * dt, LURE.turn * dt));
  }

  private veer(b: PortalBall, turn: number): void {
    this.head(b, b.vx * Math.cos(turn) - b.vy * Math.sin(turn), b.vx * Math.sin(turn) + b.vy * Math.cos(turn));
  }

  /** Le noyau crache des braises. Une raquette qui en prend une rétrécit, un coup la renvoie dans le noyau. */
  private spit(): void {
    const { spit, volley = 1 } = this.depth;
    if (spit && !this.balls.every((b) => b.stuck) && (this.spat += STEP) >= spit) {
      this.spat = 0;
      const start = this.rng.range(0, 4);
      for (let i = 0; i < volley; i++) {
        // Vers le milieu d'une raquette au moment du tir : bouger suffit pour l'éviter.
        const side = SIDE_IDS[Math.floor(start + i) % 4];
        const { nx, ny } = SIDES[side];
        const to = { x: nx ? (nx > 0 ? ARENA.left : ARENA.right) : this.pad(side), y: ny ? (ny > 0 ? ARENA.top : ARENA.bottom) : this.pad(side) };
        const d = Math.hypot(to.x - this.heart.x, to.y - this.heart.y);
        this.embers.push({ id: this.nextId++, x: this.heart.x, y: this.heart.y, vx: ((to.x - this.heart.x) / d) * EMBER.speed, vy: ((to.y - this.heart.y) / d) * EMBER.speed, back: false });
      }
      this.events.push({ type: 'ember', x: this.heart.x, y: this.heart.y });
    }
    for (const e of [...this.embers]) {
      const drop = () => { this.embers = this.embers.filter((o) => o !== e); };
      if (e.back) {
        const d = Math.hypot(this.heart.x - e.x, this.heart.y - e.y);
        e.x += ((this.heart.x - e.x) / d) * EMBER.back * STEP;
        e.y += ((this.heart.y - e.y) / d) * EMBER.back * STEP;
        if (d > CORE_R) continue;
        drop();
        this.hurtCore(3 + this.boons.grip, e.x, e.y);
        if (this.state !== 'playing') return;
        continue;
      }
      e.x += e.vx * STEP;
      e.y += e.vy * STEP;
      if (e.x < ARENA.left - 8 || e.x > ARENA.right + 8 || e.y < ARENA.top - 8 || e.y > ARENA.bottom + 8) drop();
      for (const side of SIDE_IDS) {
        const { nx, ny } = SIDES[side];
        const depth = nx ? (e.x - (nx > 0 ? ARENA.left : ARENA.right)) * nx : (e.y - (ny > 0 ? ARENA.top : ARENA.bottom)) * ny;
        const reach = PAD.thick + EMBER.r;
        if (Math.abs((nx ? e.y : e.x) - this.pad(side)) > this.half + EMBER.r) continue;
        if (this.swinging > 0 && depth < reach + 18) {
          e.back = true;
          this.events.push({ type: 'parry', x: e.x, y: e.y });
          break;
        }
        if (depth > reach || depth < 0) continue;
        drop();
        this.burned = BURN.time;
        this.events.push({ type: 'burned', x: e.x, y: e.y });
        break;
      }
    }
  }

  /** Agrafes et bombes. */
  private fly(): void {
    for (const s of [...this.shots]) {
      s.x += s.vx * STEP;
      s.y += s.vy * STEP;
      const hit = this.bricks.find((k) => Math.hypot(k.x - s.x, k.y - s.y) < 7);
      const core = Math.hypot(this.heart.x - s.x, this.heart.y - s.y) < CORE_R + 2;
      if (hit) this.hurt(hit, 1);
      if (core) this.hurtCore(1, s.x, s.y);
      if (hit || core) this.shots = this.shots.filter((o) => o !== s);
      if (this.state !== 'playing') return;
    }
    for (const b of [...this.bombs]) {
      b.left -= STEP;
      if (b.left > 0) continue;
      this.bombs = this.bombs.filter((o) => o !== b);
      this.events.push({ type: 'blast', x: b.x, y: b.y, big: true });
      for (const k of this.near(b.x, b.y, BOMB.reach)) this.hurt(k, BOMB.damage);
      if (Math.hypot(this.heart.x - b.x, this.heart.y - b.y) < BOMB.reach + CORE_R) this.hurtCore(BOMB.damage, b.x, b.y);
      if (this.state !== 'playing') return;
    }
  }

  private shoot(x: number, y: number, spread: readonly number[]): void {
    const to = Math.atan2(this.heart.y - y, this.heart.x - x);
    for (const a of spread) this.shots.push({ id: this.nextId++, x, y, vx: Math.cos(to + a) * SHOT_SPEED, vy: Math.sin(to + a) * SHOT_SPEED });
    this.events.push({ type: 'shot', x, y });
  }

  /** Les coins sont coupés en biais : la balle repart toujours vers le milieu. */
  private corners(b: PortalBall): void {
    const s = Math.SQRT1_2;
    for (const [cx, cy, nx, ny] of [
      [ARENA.left, ARENA.top, s, s], [ARENA.right, ARENA.top, -s, s],
      [ARENA.left, ARENA.bottom, s, -s], [ARENA.right, ARENA.bottom, -s, -s],
    ]) {
      const depth = ARENA.corner * s + this.radius - ((b.x - cx) * nx + (b.y - cy) * ny);
      if (depth <= 0) continue;
      b.x += nx * depth;
      b.y += ny * depth;
      if (this.bounce(b, nx, ny)) this.events.push({ type: 'wall', x: b.x, y: b.y });
    }
  }

  private paddle(b: PortalBall, side: SideId): boolean {
    const { nx, ny } = SIDES[side];
    if (b.vx * nx + b.vy * ny >= 0) return false;
    const edge = nx ? (nx > 0 ? ARENA.left : ARENA.right) : ny > 0 ? ARENA.top : ARENA.bottom;
    const depth = nx ? (b.x - edge) * nx : (b.y - edge) * ny;
    // La face de la raquette, pas son dos : une balle déjà passée est perdue.
    if (depth > PAD.thick + this.radius || depth < 0) return false;
    const off = nx ? b.y - this.pad(side) : b.x - this.pad(side);
    if (Math.abs(off) > this.half + this.radius) return false;
    if (b.powers.includes('maudit')) b.speed /= CURSED_PACE;
    this.calm(b);
    b.speed = Math.min(Math.max(MAX_SPEED, this.depth.speed), b.speed * FASTER);
    const { x: hx, y: hy } = this.heart;
    const home = nx ? Math.atan2(hy - b.y, Math.abs(hx - b.x)) : Math.atan2(hx - b.x, Math.abs(hy - b.y));
    const angle = clamp(home * PULL + clamp(off / this.half, -1, 1) * SPREAD, -MAX_ANGLE, MAX_ANGLE);
    if (nx) this.head(b, nx * Math.cos(angle), Math.sin(angle));
    else this.head(b, Math.sin(angle), ny * Math.cos(angle));
    b.powers = this.pads;
    b.inside.clear();
    this.events.push({ type: 'paddle', side, x: b.x, y: b.y });
    this.wake(b);
    if (this.swinging > 0) this.smash(b);
    else this.late = { ball: b, left: SWING.late };
    return true;
  }

  /** Ce que la raquette fait au moment du renvoi. Le reste agit au choc suivant. */
  private wake(b: PortalBall): void {
    const has = (f: FamilyId) => b.powers.includes(f);
    if (has('maudit')) {
      b.speed *= CURSED_PACE;
      this.head(b, b.vx, b.vy);
    }
    if (has('atelier')) this.shoot(b.x, b.y, [-0.16, 0, 0.16]);
    if (has('horloge')) this.slow = SLOW.time;
    if (has('chair')) this.grown = GROW.time;
    if (has('rebond')) {
      for (const k of this.near(b.x, b.y, 400).slice(0, 3)) {
        this.events.push({ type: 'arc', x: b.x, y: b.y, tx: k.x, ty: k.y, power: 'rebond' });
        this.hurt(k, 1);
      }
    }
  }

  /** Dégâts d'un choc de balle. */
  private force(b: PortalBall): number {
    return (b.powers.includes('forge') ? 2 : 1) * (b.powers.includes('maudit') ? 2 : 1) * (this.has('maudit') ? 2 : 1) + (b.smash > 0 ? SMASH.force + this.boons.grip : 0);
  }

  /** Renvoie la balle si elle allait contre la surface. */
  private bounce(b: PortalBall, nx: number, ny: number): boolean {
    const into = b.vx * nx + b.vy * ny;
    if (into >= 0) return false;
    this.head(b, b.vx - 2 * into * nx, b.vy - 2 * into * ny);
    return true;
  }

  private core(b: PortalBall): void {
    const dx = b.x - this.heart.x;
    const dy = b.y - this.heart.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d >= CORE_R + this.radius) return;
    b.x = this.heart.x + (dx / d) * (CORE_R + this.radius);
    b.y = this.heart.y + (dy / d) * (CORE_R + this.radius);
    if (!this.bounce(b, dx / d, dy / d)) return;
    this.hurtCore(this.force(b) + (this.has('forge') ? 1 : 0) + this.boons.point, b.x, b.y);
    this.calm(b);
  }

  private hurtCore(damage: number, x: number, y: number): void {
    if (this.state !== 'playing' || this.shield > 0) return;
    // Un coup ne dépasse jamais le palier en cours.
    const step = this.depth.coreHp / this.depth.stages;
    const floor = (Math.ceil(this.coreHp / step) - 1) * step;
    this.coreHp = Math.max(floor, this.coreHp - damage);
    this.events.push({ type: 'core', x, y, hp: Math.max(0, this.coreHp) });
    if (this.coreHp <= 0) this.end('won');
    else if (this.coreHp === floor) {
      this.shield = REFORM;
      this.build();
      this.rotate(0);
      this.events.push({ type: 'reform', x: this.heart.x, y: this.heart.y });
    }
  }

  private wall(b: PortalBall): void {
    for (const k of [...this.bricks]) {
      if (k.hp <= 0) continue;
      // Repère de la brique : u vers l'extérieur de l'anneau, v le long de l'anneau.
      const cos = Math.cos(k.angle);
      const sin = Math.sin(k.angle);
      const u = (b.x - k.x) * cos + (b.y - k.y) * sin;
      const v = (b.y - k.y) * cos - (b.x - k.x) * sin;
      const du = u - clamp(u, -SEGMENT.h / 2, SEGMENT.h / 2);
      const dv = v - clamp(v, -SEGMENT.w / 2, SEGMENT.w / 2);
      const far = Math.hypot(du, dv);
      if (far >= this.radius) {
        b.inside.delete(k.id);
        continue;
      }
      if (b.powers.includes('spectre')) {
        // La balle fantôme frappe chaque brique traversée, une fois par passage, avec toutes ses autres forces.
        if (!b.inside.has(k.id)) {
          b.inside.add(k.id);
          this.strike(b, k);
        }
        continue;
      }
      let nu = far > 0 ? du / far : 0;
      let nv = far > 0 ? dv / far : 0;
      let push = this.radius - far;
      if (far === 0) {
        // Balle au coeur de la brique : elle ressort par le côté le plus proche.
        const byU = SEGMENT.h / 2 - Math.abs(u) < SEGMENT.w / 2 - Math.abs(v);
        nu = byU ? Math.sign(u) || 1 : 0;
        nv = byU ? 0 : Math.sign(v) || 1;
        push = this.radius + (byU ? SEGMENT.h / 2 - Math.abs(u) : SEGMENT.w / 2 - Math.abs(v));
      }
      const nx = nu * cos - nv * sin;
      const ny = nu * sin + nv * cos;
      if ((this.has('spectre') || b.smash > 0) && k.hp <= this.force(b)) {
        // La brique casse et la balle continue tout droit.
        this.strike(b, k);
        if (b.smash === 1) this.calm(b);
        else if (b.smash > 0) b.smash--;
        return;
      }
      b.x += nx * push;
      b.y += ny * push;
      if (!this.bounce(b, nx, ny)) continue;
      this.strike(b, k);
      this.calm(b);
      return;
    }
  }

  /** Briques à portée d'un point, de la plus proche à la plus lointaine. */
  private near(x: number, y: number, reach: number): PortalBrick[] {
    const far = (k: PortalBrick) => Math.hypot(k.x - x, k.y - y);
    return this.bricks.filter((k) => far(k) < reach).sort((p, q) => far(p) - far(q));
  }

  private arcs(k: PortalBrick): void {
    for (const o of this.near(k.x, k.y, ARC_REACH).filter((q) => q !== k).slice(-2)) {
      this.events.push({ type: 'arc', x: k.x, y: k.y, tx: o.x, ty: o.y, power: 'courant' });
      this.hurt(o, 1);
    }
  }

  private blast(k: PortalBrick): void {
    this.events.push({ type: 'blast', x: k.x, y: k.y, big: false });
    for (const o of this.near(k.x, k.y, BLAST_REACH).filter((q) => q !== k)) this.hurt(o, 1);
  }

  private plant(k: PortalBrick): void {
    this.bombs.push({ id: this.nextId++, x: k.x, y: k.y, left: BOMB.fuse });
    this.events.push({ type: 'bomb', x: k.x, y: k.y });
  }

  /** Un choc sur une brique : la force de la dernière raquette, puis les bonus de balle. */
  private strike(b: PortalBall, k: PortalBrick): void {
    const has = (f: FamilyId) => b.powers.includes(f);
    const spend = (f: FamilyId) => { b.powers = b.powers.filter((o) => o !== f); };
    this.hurt(k, this.force(b));
    if (has('brasier')) this.blast(k);
    if (has('courant')) this.arcs(k);
    if (has('atome')) {
      this.plant(k);
      spend('atome');
    }
    if (has('souche') && this.balls.length < MAX_BALLS) {
      spend('souche');
      const twin: PortalBall = { ...b, id: this.nextId++, inside: new Set() };
      const turn = this.rng.chance(0.5) ? 0.5 : -0.5;
      this.head(twin, b.vx * Math.cos(turn) - b.vy * Math.sin(turn), b.vx * Math.sin(turn) + b.vy * Math.cos(turn));
      this.balls.push(twin);
      this.events.push({ type: 'split', x: b.x, y: b.y });
    }
    this.hits++;
    if (this.has('courant') && this.hits % 4 === 0) this.arcs(k);
    if (this.has('brasier') && this.hits % 4 === 2) this.blast(k);
    if (this.has('atelier') && this.hits % 3 === 0) this.shoot(b.x, b.y, [0]);
    if (this.has('atome') && this.hits % 6 === 0) this.plant(k);
  }

  private hurt(k: PortalBrick, damage: number): void {
    if (k.hp <= 0) return;
    k.hp -= damage;
    if (k.hp <= 0) {
      this.bricks = this.bricks.filter((o) => o !== k);
      if (this.kit.pads.includes('comptoir') && ++this.sales % 3 === 0) this.hurtCore(1, k.x, k.y);
    }
    this.events.push({ type: k.hp <= 0 ? 'break' : 'hit', x: k.x, y: k.y, ring: k.ring });
  }
}

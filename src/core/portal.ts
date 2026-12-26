import { STEP } from '../config';
import type { FamilyId } from './families';
import { Rng } from './rng';

/** Essai de l'acte 2 : une arène fermée par quatre raquettes, et un noyau derrière trois anneaux percés qui tournent. */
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
const RINGS = [
  { radius: 52, count: 20, gap: 4, hp: 1, spin: 0.22 },
  { radius: 38, count: 14, gap: 3, hp: 2, spin: -0.34 },
  { radius: 25, count: 8, gap: 2, hp: 3, spin: 0.5 },
];
/** Briques réduites : la place gagnée laisse le temps de réagir. */
export const SHRINK = 0.7;
const SEGMENT = { w: 20 * SHRINK, h: 10 * SHRINK };
const SPEED = 155;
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
export interface PortalBall { id: number; x: number; y: number; vx: number; vy: number; speed: number; powers: readonly FamilyId[]; stuck: boolean; inside: Set<number> }
export type PortalEvent =
  | { type: 'paddle'; side: SideId; x: number; y: number }
  | { type: 'wall' | 'split' | 'shot' | 'bomb' | 'rescue' | 'reform'; x: number; y: number }
  | { type: 'hit' | 'break'; x: number; y: number; ring: number }
  | { type: 'core'; x: number; y: number; hp: number }
  | { type: 'arc'; x: number; y: number; tx: number; ty: number; power: FamilyId }
  | { type: 'blast'; x: number; y: number; big: boolean }
  | { type: 'lifeLost' | 'won' | 'lost' };

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export class Portal {
  /** Position de la main de gauche à droite, dans les limites des raquettes. */
  aim = CENTER.x;
  balls: PortalBall[] = [];
  bricks: PortalBrick[] = [];
  coreHp = CORE_HP;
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
  private hits = 0;
  private sales = 0;
  private turn = RINGS.map(() => 0);
  private nextId = 1;
  private rng: Rng;

  constructor(seed: number, readonly kit: Kit = EMPTY_KIT) {
    this.rng = new Rng(seed);
    this.radius = this.has('chair') ? BALL_R * 1.5 : BALL_R;
    this.lives += (this.has('comptoir') ? 1 : 0) - (this.has('maudit') ? 1 : 0);
    this.build();
    this.rotate(0);
    this.serve();
  }

  /** Pose les trois anneaux. Les briques encore debout restent comme elles sont. */
  private build(): void {
    RINGS.forEach((r, ring) => {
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
    return PAD.half * (this.grown > 0 ? GROW.size : 1);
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
    this.rotate(STEP);
    this.fly();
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
    this.events.push({ type: 'lifeLost' });
    if (this.lives > 0) this.serve();
    else this.end('lost');
  }

  private end(state: 'won' | 'lost'): void {
    this.state = state;
    this.events.push({ type: state });
  }

  private serve(): void {
    const speed = SPEED * (this.has('horloge') ? 0.85 : 1);
    for (let i = this.has('souche') ? 2 : 1; i > 0; i--) {
      this.balls.push({ id: this.nextId++, x: this.pad('bottom'), y: ARENA.bottom - PAD.thick - this.radius - 1, vx: 0, vy: 0, speed, powers: [], stuck: true, inside: new Set() });
    }
  }

  private head(b: PortalBall, vx: number, vy: number): void {
    const n = Math.hypot(vx, vy) || 1;
    b.vx = (vx / n) * b.speed;
    b.vy = (vy / n) * b.speed;
  }

  private rotate(dt: number): void {
    RINGS.forEach((r, i) => { this.turn[i] += r.spin * dt; });
    for (const k of this.bricks) {
      const r = RINGS[k.ring];
      k.angle = this.turn[k.ring] + (k.slot / r.count) * Math.PI * 2;
      k.x = CENTER.x + Math.cos(k.angle) * r.radius;
      k.y = CENTER.y + Math.sin(k.angle) * r.radius;
    }
  }

  private advance(b: PortalBall): void {
    const dt = STEP * (this.slow > 0 ? SLOW.pace : 1);
    this.lure(b, dt);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    this.corners(b);
    for (const side of SIDE_IDS) if (this.paddle(b, side)) break;
    const out = this.radius * 2;
    if (b.x < ARENA.left - out || b.x > ARENA.right + out || b.y < ARENA.top - out || b.y > ARENA.bottom + out) {
      if (this.has('rebond') && this.rescue <= 0) {
        this.rescue = RESCUE;
        b.x = clamp(b.x, ARENA.left + out, ARENA.right - out);
        b.y = clamp(b.y, ARENA.top + out, ARENA.bottom - out);
        this.head(b, CENTER.x - b.x, CENTER.y - b.y);
        this.events.push({ type: 'rescue', x: b.x, y: b.y });
      } else this.balls = this.balls.filter((o) => o !== b);
      return;
    }
    this.core(b);
    if (this.state === 'playing') this.wall(b);
  }

  /** Une balle qui va vers le noyau s'incurve vers lui. */
  private lure(b: PortalBall, dt: number): void {
    const dx = CENTER.x - b.x;
    const dy = CENTER.y - b.y;
    if (Math.hypot(dx, dy) > LURE.reach || b.vx * dx + b.vy * dy <= 0) return;
    const off = Math.atan2(b.vx * dy - b.vy * dx, b.vx * dx + b.vy * dy);
    const turn = clamp(off, -LURE.turn * dt, LURE.turn * dt);
    this.head(b, b.vx * Math.cos(turn) - b.vy * Math.sin(turn), b.vx * Math.sin(turn) + b.vy * Math.cos(turn));
  }

  /** Agrafes et bombes. */
  private fly(): void {
    for (const s of [...this.shots]) {
      s.x += s.vx * STEP;
      s.y += s.vy * STEP;
      const hit = this.bricks.find((k) => Math.hypot(k.x - s.x, k.y - s.y) < 7);
      const core = Math.hypot(CENTER.x - s.x, CENTER.y - s.y) < CORE_R + 2;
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
      if (Math.hypot(CENTER.x - b.x, CENTER.y - b.y) < BOMB.reach + CORE_R) this.hurtCore(BOMB.damage, b.x, b.y);
      if (this.state !== 'playing') return;
    }
  }

  private shoot(x: number, y: number, spread: readonly number[]): void {
    const to = Math.atan2(CENTER.y - y, CENTER.x - x);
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
    b.speed = Math.min(MAX_SPEED, b.speed * FASTER);
    const home = nx ? Math.atan2(CENTER.y - b.y, Math.abs(CENTER.x - b.x)) : Math.atan2(CENTER.x - b.x, Math.abs(CENTER.y - b.y));
    const angle = clamp(home * PULL + clamp(off / this.half, -1, 1) * SPREAD, -MAX_ANGLE, MAX_ANGLE);
    if (nx) this.head(b, nx * Math.cos(angle), Math.sin(angle));
    else this.head(b, Math.sin(angle), ny * Math.cos(angle));
    b.powers = this.pads;
    b.inside.clear();
    this.events.push({ type: 'paddle', side, x: b.x, y: b.y });
    this.wake(b);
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
    return (b.powers.includes('forge') ? 2 : 1) * (b.powers.includes('maudit') ? 2 : 1) * (this.has('maudit') ? 2 : 1);
  }

  /** Renvoie la balle si elle allait contre la surface. */
  private bounce(b: PortalBall, nx: number, ny: number): boolean {
    const into = b.vx * nx + b.vy * ny;
    if (into >= 0) return false;
    this.head(b, b.vx - 2 * into * nx, b.vy - 2 * into * ny);
    return true;
  }

  private core(b: PortalBall): void {
    const dx = b.x - CENTER.x;
    const dy = b.y - CENTER.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d >= CORE_R + this.radius) return;
    b.x = CENTER.x + (dx / d) * (CORE_R + this.radius);
    b.y = CENTER.y + (dy / d) * (CORE_R + this.radius);
    if (!this.bounce(b, dx / d, dy / d)) return;
    this.hurtCore(this.force(b) + (this.has('forge') ? 1 : 0), b.x, b.y);
  }

  private hurtCore(damage: number, x: number, y: number): void {
    if (this.state !== 'playing' || this.shield > 0) return;
    // Un coup ne dépasse jamais le palier en cours.
    const step = CORE_HP / CORE_STAGES;
    const floor = (Math.ceil(this.coreHp / step) - 1) * step;
    this.coreHp = Math.max(floor, this.coreHp - damage);
    this.events.push({ type: 'core', x, y, hp: Math.max(0, this.coreHp) });
    if (this.coreHp <= 0) this.end('won');
    else if (this.coreHp === floor) {
      this.shield = REFORM;
      this.build();
      this.rotate(0);
      this.events.push({ type: 'reform', x: CENTER.x, y: CENTER.y });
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
      if (this.has('spectre') && k.hp <= this.force(b)) {
        // La brique casse et la balle continue tout droit.
        this.strike(b, k);
        return;
      }
      b.x += nx * push;
      b.y += ny * push;
      if (!this.bounce(b, nx, ny)) continue;
      this.strike(b, k);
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

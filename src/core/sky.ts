import { H, STEP, W } from '../config';
import { GOAL } from './factory';
import { Rng } from './rng';

/** Acte 4 : la raquette monte vers la machine du ciel et tire toutes les balles de la fabrique. Le tas de balles est aussi la vie. */
export const SKY = { left: 12, right: W - 12, top: 40, bottom: H - 70 };
export const SHIP = { r: 4, half: 15 };
/** Secondes de tir que donne le tas, quelle que soit sa taille. Plus il est gros, plus les tirs sont forts. */
const FUEL = 240;
/** Part du tas perdue quand on est touché, puis répit. */
const TOLL = 0.04;
const SAFE = 1.4;
const FIRE = 0.11;
const SHOT_SPEED = 330;
/** Coup de raquette : portée, repos, et force des tirs renvoyés. */
export const SWEEP = { reach: 50, rest: 1.5, force: 5 };
const WAVE_TIME = 13;

/** Les quatre questions de la lettre : une plaque chacune, et chacune sa façon de tirer. */
export const QUESTIONS = ['Qui décide ?', 'Qui comprend ?', 'Qui paie ?', 'Qui peut l\'arrêter ?'] as const;
const PLATE_HP = 240;
const EYE_HP = 420;
export const EYE = { x: W / 2, y: 92, r: 26 };

export type FoeKind = 'drone' | 'block' | 'gun';
export interface Foe { id: number; kind: FoeKind; x: number; y: number; hp: number; max: number; t: number; dir: number }
export interface Spark { id: number; x: number; y: number; vx: number; vy: number; r: number; coin?: boolean }
export interface Volley { id: number; x: number; y: number; vx: number; vy: number; force: number }
export interface Lost { id: number; x: number; y: number }
export type SkyEvent =
  | { type: 'hit' | 'break' | 'hurt' | 'gain' | 'sweep' | 'back' | 'spit'; x: number; y: number }
  | { type: 'plate'; stage: number }
  | { type: 'down'; stage: number }
  | { type: 'won' | 'lost' };

const FOES: Record<FoeKind, { hp: number; r: number }> = { drone: { hp: 6, r: 9 }, block: { hp: 14, r: 10 }, gun: { hp: 16, r: 11 } };
export const foeR = (k: FoeKind): number => FOES[k].r;

export class Sky {
  ship = { x: W / 2, y: H - 110 };
  shots: Volley[] = [];
  sparks: Spark[] = [];
  foes: Foe[] = [];
  /** Balles perdues qui retombent : les attraper en rend. */
  lost: Lost[] = [];
  events: SkyEvent[] = [];
  time = 0;
  /** 0 à 3 : une question. 4 : l'oeil. */
  stage = 0;
  mode: 'wave' | 'fight' = 'wave';
  hp = 0;
  maxHp = 1;
  state: 'playing' | 'won' | 'lost' = 'playing';
  safe = 0;
  rest = 0;
  /** Tas restant, de 1 à 0. */
  fuel = 1;
  /** Tubes qui tirent, et force de chaque balle. */
  readonly tubes: number;
  readonly force: number;
  private clock = 0;
  private gun = 0;
  private beat = 0;
  private spin = 0;
  private nextId = 1;
  private rng: Rng;

  constructor(seed: number, readonly stock: number) {
    this.rng = new Rng(seed);
    const more = Math.max(0, Math.log10(stock / GOAL));
    this.tubes = Math.min(7, 2 + Math.floor(more * 1.5));
    this.force = 1 + more * 0.35;
  }

  get balls(): number {
    return Math.max(0, Math.round(this.stock * this.fuel));
  }

  move(dx: number, dy: number): void {
    this.ship.x = Math.max(SKY.left + SHIP.half, Math.min(SKY.right - SHIP.half, this.ship.x + dx));
    this.ship.y = Math.max(190, Math.min(SKY.bottom, this.ship.y + dy));
  }

  /** Coup de raquette : tout ce qui passe près repart vers le haut. */
  sweep(): boolean {
    if (this.state !== 'playing' || this.rest > 0) return false;
    this.rest = SWEEP.rest;
    this.events.push({ type: 'sweep', ...this.ship });
    const near = this.sparks.filter((s) => Math.hypot(s.x - this.ship.x, s.y - this.ship.y) < SWEEP.reach);
    this.sparks = this.sparks.filter((s) => !near.includes(s));
    for (const s of near) {
      const aim = this.mode === 'fight' ? EYE : this.foes[0] ?? { x: s.x, y: 0 };
      const d = Math.hypot(aim.x - s.x, aim.y - s.y) || 1;
      this.shots.push({ id: this.nextId++, x: s.x, y: s.y, vx: ((aim.x - s.x) / d) * SHOT_SPEED, vy: ((aim.y - s.y) / d) * SHOT_SPEED, force: this.force * SWEEP.force });
      this.events.push({ type: 'back', x: s.x, y: s.y });
    }
    return true;
  }

  step(): void {
    if (this.state !== 'playing') return;
    this.time += STEP;
    this.clock += STEP;
    this.beat += STEP;
    this.rest = Math.max(0, this.rest - STEP);
    this.safe = Math.max(0, this.safe - STEP);
    this.shoot();
    if (this.mode === 'wave') this.wave();
    else this.fight();
    this.moveFoes();
    this.moveSparks();
    this.moveShots();
    this.moveLost();
    if (this.state === 'playing' && this.fuel <= 0) this.end('lost');
  }

  private end(state: 'won' | 'lost'): void {
    this.state = state;
    this.events.push({ type: state });
  }

  private shoot(): void {
    this.fuel -= STEP / FUEL;
    this.gun += STEP;
    if (this.gun < FIRE) return;
    this.gun -= FIRE;
    for (let i = 0; i < this.tubes; i++) {
      const k = i - (this.tubes - 1) / 2;
      this.shots.push({ id: this.nextId++, x: this.ship.x + k * 7, y: this.ship.y - 8, vx: k * 5, vy: -SHOT_SPEED, force: this.force });
    }
  }

  // --- Vagues ---------------------------------------------------------------

  private wave(): void {
    if (this.clock > WAVE_TIME && this.foes.length === 0) {
      this.mode = 'fight';
      this.clock = this.beat = 0;
      this.maxHp = this.hp = this.stage < 4 ? PLATE_HP * (1 + 0.12 * this.stage) : EYE_HP;
      this.events.push({ type: 'plate', stage: this.stage });
      return;
    }
    const pause = 1.5 - 0.13 * this.stage;
    if (this.clock > WAVE_TIME || this.beat < pause) return;
    this.beat = 0;
    const kind = this.rng.pick(([['drone', 'drone', 'block'], ['drone', 'block', 'gun'], ['drone', 'gun', 'block'], ['gun', 'drone', 'gun']] as const)[this.stage]);
    if (kind === 'block') {
      // Un petit mur descend : on le perce, comme au premier jour.
      const from = Math.floor(this.rng.range(0, 5));
      for (let i = 0; i < 5; i++) this.addFoe('block', 32 + (from + i) * 21, 20);
      return;
    }
    const n = kind === 'drone' ? 3 : 1;
    const dir = this.rng.chance(0.5) ? 1 : -1;
    for (let i = 0; i < n; i++) this.addFoe(kind, kind === 'gun' ? this.rng.range(40, W - 40) : 120 - dir * (40 + i * 26), 20 - i * 16, dir);
  }

  private addFoe(kind: FoeKind, x: number, y: number, dir = 1): void {
    const hp = FOES[kind].hp * (1 + 0.2 * this.stage);
    this.foes.push({ id: this.nextId++, kind, x, y, hp, max: hp, t: 0, dir });
  }

  private moveFoes(): void {
    for (const f of this.foes) {
      f.t += STEP;
      if (f.kind === 'drone') {
        f.y += 62 * STEP;
        f.x += Math.cos(f.t * 2.2) * 85 * f.dir * STEP;
        if (f.t > 1.1 && f.t - STEP <= 1.1) this.aim(f, 105);
      } else if (f.kind === 'block') f.y += 46 * STEP;
      else {
        if (f.y < 88) f.y += 70 * STEP;
        else if (f.t > 9) f.y += 80 * STEP;
        if (f.t % 1.6 < STEP && f.t < 9) for (const a of [-0.25, 0, 0.25]) this.aim(f, 110, a);
      }
      if (Math.hypot(f.x - this.ship.x, f.y - this.ship.y) < foeR(f.kind) + SHIP.r + 2) this.hurt();
    }
    this.foes = this.foes.filter((f) => f.y < H + 20 && f.hp > 0);
  }

  private spark(x: number, y: number, vx: number, vy: number, r = 3.5, coin = false): void {
    if (this.sparks.length < 160) this.sparks.push({ id: this.nextId++, x, y, vx, vy, r, ...(coin ? { coin } : {}) });
  }

  private aim(from: { x: number; y: number }, speed: number, turn = 0): void {
    const a = Math.atan2(this.ship.y - from.y, this.ship.x - from.x) + turn;
    this.spark(from.x, from.y, Math.cos(a) * speed, Math.sin(a) * speed);
    this.events.push({ type: 'spit', x: from.x, y: from.y });
  }

  // --- La machine -----------------------------------------------------------

  private every(period: number): boolean {
    if (this.beat < period) return false;
    this.beat -= period;
    return true;
  }

  private fight(): void {
    // Un répit au début de chaque plaque, le temps de lire la question.
    if (this.clock < 1.6) {
      this.beat = 0;
      return;
    }
    const { x, y } = EYE;
    const angry = this.hp < this.maxHp / 2;
    if (this.stage === 0 && this.every(angry ? 0.95 : 1.25)) for (const a of [-0.3, -0.1, 0.1, 0.3]) this.aim(EYE, 125, a);
    else if (this.stage === 1 && this.every(angry ? 0.13 : 0.17)) {
      this.spin += 0.42;
      for (const a of [0, Math.PI]) this.spark(x, y, Math.cos(this.spin + a) * 88, Math.sin(this.spin + a) * 88);
    } else if (this.stage === 2 && this.every(angry ? 1.5 : 1.9)) {
      // Une pluie de boulons, avec un trou où passer.
      const hole = this.rng.range(45, W - 45);
      for (let k = 20; k < W - 12; k += 15) if (Math.abs(k - hole) > 26) this.spark(k, 48, 0, 92, 4, true);
    } else if (this.stage === 3 && this.every(angry ? 1.15 : 1.45)) {
      const n = 18;
      const hole = this.rng.range(0.25, 0.75) * Math.PI;
      for (let i = 0; i < n * 2; i++) {
        const a = (i / (n * 2)) * Math.PI * 2;
        if (Math.abs(a - hole) > 0.24) this.spark(x, y, Math.cos(a) * 98, Math.sin(a) * 98);
      }
    } else if (this.stage === 4 && this.every(0.62)) {
      const k = Math.floor(this.clock / 0.62) % 4;
      if (k === 0) for (const a of [-0.35, 0, 0.35]) this.aim(EYE, 130, a);
      else if (k === 2) for (let i = 0; i < 16; i++) this.spark(x, y, Math.cos(i * 0.4 + this.clock) * 92, Math.sin(i * 0.4 + this.clock) * 92);
    }
  }

  private moveSparks(): void {
    for (const s of this.sparks) {
      s.x += s.vx * STEP;
      s.y += s.vy * STEP;
    }
    const hit = this.sparks.find((s) => Math.hypot(s.x - this.ship.x, s.y - this.ship.y) < s.r + SHIP.r - 1);
    if (hit && this.hurt()) this.sparks = this.sparks.filter((s) => s !== hit);
    this.sparks = this.sparks.filter((s) => s.x > -10 && s.x < W + 10 && s.y > 20 && s.y < H + 10);
  }

  private hurt(): boolean {
    if (this.safe > 0) return false;
    this.safe = SAFE;
    this.fuel -= TOLL;
    this.events.push({ type: 'hurt', ...this.ship });
    return true;
  }

  private moveShots(): void {
    this.shots = this.shots.filter((s) => {
      s.x += s.vx * STEP;
      s.y += s.vy * STEP;
      if (s.y < 30 || s.x < 0 || s.x > W) return false;
      const foe = this.foes.find((f) => f.hp > 0 && Math.abs(f.x - s.x) < foeR(f.kind) + 2 && Math.abs(f.y - s.y) < foeR(f.kind));
      if (foe) {
        foe.hp -= s.force;
        this.events.push({ type: foe.hp > 0 ? 'hit' : 'break', x: foe.x, y: foe.y });
        if (foe.hp <= 0 && this.rng.chance(0.3)) this.lost.push({ id: this.nextId++, x: foe.x, y: foe.y });
        return false;
      }
      if (this.mode !== 'fight' || Math.hypot(s.x - EYE.x, s.y - EYE.y) > EYE.r + 6) return true;
      if (this.clock > 1) this.wound(s);
      return false;
    });
  }

  private wound(s: Volley): void {
    if (this.hp <= 0) return;
    this.hp -= s.force;
    this.events.push({ type: 'hit', x: s.x, y: s.y });
    if (this.hp > 0) return;
    this.sparks = [];
    this.events.push({ type: 'down', stage: this.stage });
    for (let i = 0; i < 3; i++) this.lost.push({ id: this.nextId++, x: EYE.x + (i - 1) * 30, y: EYE.y + 20 });
    if (this.stage === 4) {
      this.end('won');
      return;
    }
    this.stage++;
    this.mode = this.stage < 4 ? 'wave' : 'fight';
    this.clock = this.beat = 0;
    if (this.stage < 4) return;
    this.maxHp = this.hp = EYE_HP;
    this.events.push({ type: 'plate', stage: 4 });
  }

  private moveLost(): void {
    this.lost = this.lost.filter((b) => {
      b.y += 78 * STEP;
      if (Math.hypot(b.x - this.ship.x, b.y - this.ship.y) < 20) {
        this.fuel = Math.min(1, this.fuel + 0.015);
        this.events.push({ type: 'gain', x: b.x, y: b.y });
        return false;
      }
      return b.y < H;
    });
  }
}

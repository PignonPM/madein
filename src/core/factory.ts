/** Acte 3 : la fabrique. On fait des balles, elles achètent des machines, et le tas sert à l'acte 4. */
export interface Maker { id: string; name: string; desc: string; cost: number; rate: number }

export const MAKERS: readonly Maker[] = [
  { id: 'bras', name: 'Bras de fer', desc: 'Il tape sur le moule à ta place.', cost: 12, rate: 0.5 },
  { id: 'moule', name: 'Moule double', desc: 'Deux balles à la fois.', cost: 120, rate: 4 },
  { id: 'four', name: 'Grand four', desc: 'Il cuit une fournée sans dormir.', cost: 1300, rate: 28 },
  { id: 'tapis', name: 'Sol qui marche', desc: 'Il porte les balles tout seul.', cost: 15000, rate: 190 },
  { id: 'roue', name: 'Roue du puits', desc: 'L\'eau la pousse. Elle ne revient pas.', cost: 200000, rate: 1500 },
  { id: 'double', name: 'Machine à machines', desc: 'Elle fabrique ce qui fabrique.', cost: 3000000, rate: 13000 },
];
const GROWTH = 1.15;
/** À chacun de ces nombres, toutes les machines du même modèle vont deux fois plus vite. */
export const MILESTONES = [10, 25, 50, 100] as const;
/** Balles qu'il faut pour ouvrir l'acte 4. */
export const GOAL = 50000;
/** Loin du jeu, la fabrique tourne à moitié de sa vitesse, pendant huit heures au plus. */
const AWAY = { rate: 0.5, max: 8 * 3600 };
/** Une balle dorée vaut autant de secondes de travail. */
export const GOLDEN = { seconds: 25, least: 25 };

export interface Factory {
  balls: number;
  /** Tout ce qui a été fabriqué, même dépensé. */
  made: number;
  owned: Record<string, number>;
  /** Dernier passage, en millisecondes, pour le travail fait en l'absence du joueur. */
  seen: number;
}

export const newFactory = (now: number): Factory => ({ balls: 0, made: 0, owned: {}, seen: now });
const count = (f: Factory, id: string): number => f.owned[id] ?? 0;
export const boostOf = (n: number): number => 2 ** MILESTONES.filter((m) => n >= m).length;
export const makerRate = (f: Factory, m: Maker): number => count(f, m.id) * m.rate * boostOf(count(f, m.id));
export const rateOf = (f: Factory): number => MAKERS.reduce((sum, m) => sum + makerRate(f, m), 0);
export const tapOf = (f: Factory): number => 1 + Math.floor(rateOf(f) * 0.05);
export const costOf = (f: Factory, m: Maker): number => Math.ceil(m.cost * GROWTH ** count(f, m.id));
/** Une machine se montre quand on approche de son prix. */
export const isKnown = (f: Factory, i: number): boolean => i < 2 || f.made >= MAKERS[i].cost * 0.3 || count(f, MAKERS[i].id) > 0;

export function make(f: Factory, n: number): void {
  f.balls += n;
  f.made += n;
}

export function buyMaker(f: Factory, m: Maker): boolean {
  const cost = costOf(f, m);
  if (f.balls < cost) return false;
  f.balls -= cost;
  f.owned[m.id] = count(f, m.id) + 1;
  return true;
}

export const goldenOf = (f: Factory): number => Math.max(GOLDEN.least, Math.ceil(rateOf(f) * GOLDEN.seconds));

/** Balles faites pendant l'absence. */
export function comeBack(f: Factory, now: number): number {
  const away = Math.max(0, Math.min(AWAY.max, (now - f.seen) / 1000));
  const n = away < 60 ? 0 : Math.floor(rateOf(f) * away * AWAY.rate);
  make(f, n);
  f.seen = now;
  return n;
}

/** Écriture courte d'un grand nombre : 12 400, puis 3,2 M. */
export function short(n: number): string {
  const v = Math.floor(n);
  if (v < 1e6) return String(v).replace(/\B(?=(\d{3})+$)/g, ' ');
  const [k, unit] = v < 1e9 ? [1e6, 'M'] : v < 1e12 ? [1e9, 'Md'] : [1e12, 'B'];
  return `${(v / k).toFixed(1).replace('.', ',')} ${unit}`;
}

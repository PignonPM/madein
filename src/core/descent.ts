import type { IconId } from '../gfx/icons';
import { FAMILIES, type FamilyId } from './families';
import { NO_BOONS, PAD_BONUS, PORTAL_LIVES, SLOTS, type Boons, type Depth, type Kit, type Ring } from './portal';
import { Rng, deriveSeed } from './rng';

/** Acte 2 : la descente. Chaque couche ajoute une règle, et se termine par un noyau plus dur. */
export interface Layer {
  name: string;
  /** Règle nouvelle, dite à l'entrée de la couche. */
  rule: string;
  /** Ce qu'on y voit. */
  tale: string;
  /** Couleurs du fond, de la terre et du noyau. */
  sky: number;
  earth: number;
  glow: number;
  depths: readonly Depth[];
}

const outer = (hp: number, spin = 0.22, gap = 4): Ring => ({ radius: 52, count: 20, gap, hp, spin });
const middle = (hp: number, spin = -0.34, gap = 3): Ring => ({ radius: 38, count: 14, gap, hp, spin });
const inner = (hp: number, spin = 0.5, gap = 2): Ring => ({ radius: 25, count: 8, gap, hp, spin });

export const LAYERS: readonly Layer[] = [
  {
    name: 'La Terre molle', rule: 'Quatre raquettes, un seul geste. Touche le noyau.', tale: 'Des racines, et des tuyaux qui ne mènent nulle part.',
    sky: 0x1a1210, earth: 0x5c3a33, glow: 0xe8a05a,
    depths: [
      { rings: [outer(1)], coreHp: 20, stages: 2, speed: 145 },
      { rings: [outer(1), middle(1)], coreHp: 32, stages: 2, speed: 150 },
      { rings: [outer(1), middle(2), inner(2)], coreHp: 42, stages: 3, speed: 155 },
    ],
  },
  {
    name: 'La Nappe', rule: 'L\'eau tourne, et tes balles tournent avec elle.', tale: 'L\'eau du puits vient d\'ici. Elle descend plus bas, et ne remonte pas.',
    sky: 0x0b1622, earth: 0x24505a, glow: 0x5ac8e0,
    depths: [
      { rings: [outer(1, 0.4), middle(2, 0.4)], coreHp: 42, stages: 3, speed: 155, swirl: 0.35 },
      { rings: [outer(2, -0.3), inner(3, -0.6)], coreHp: 48, stages: 3, speed: 160, swirl: -0.45 },
      { rings: [outer(1, 0.5), middle(2, 0.5), inner(3, 0.7)], coreHp: 60, stages: 3, speed: 162, swirl: 0.55 },
    ],
  },
  {
    name: 'La Roche en feu', rule: 'Le noyau crache des braises. Évite-les, ou renvoie-les d\'un coup.', tale: 'Le sol brûle les bottes. Quelque chose chauffe, juste en dessous.',
    sky: 0x1e0c0a, earth: 0x7a2a1c, glow: 0xff7a3a,
    depths: [
      { rings: [outer(2), middle(2)], coreHp: 54, stages: 3, speed: 160, spit: 5 },
      { rings: [outer(2, 0.4), middle(3, -0.5), inner(3)], coreHp: 66, stages: 3, speed: 165, spit: 4.5 },
      { rings: [outer(2, -0.5, 5), middle(3, 0.4), inner(4, -0.7)], coreHp: 80, stages: 4, speed: 168, spit: 4.5, volley: 2 },
    ],
  },
  {
    name: 'Le Fond', rule: 'Le Portier bouge, tourne et crache. Il garde la dernière porte.', tale: 'Un grand bruit régulier vient de derrière la porte.',
    sky: 0x120d1c, earth: 0x3d2c5c, glow: 0xc79bff,
    depths: [
      { rings: [outer(2, 0.35), middle(3, -0.45), inner(4, 0.7)], coreHp: 140, stages: 5, speed: 168, spit: 4, volley: 2, swirl: 0.25, sway: 16 },
    ],
  },
];

/** Étages à la suite, avec leur couche. */
export const FLOORS = LAYERS.flatMap((l, layer) => l.depths.map((depth, i) => ({ layer, depth, first: i === 0 })));
/** Pas sous le mur, affichés comme une profondeur. */
export const stepsAt = (floor: number): number => (floor + 1) * 300;

export type BoonId = keyof Boons | 'life';
export interface Boon { name: string; desc: string; max: number; icon: IconId }
export const BOONS: Record<BoonId, Boon> = {
  wide: { name: 'Bras longs', desc: 'Tes 4 raquettes sont 10 % plus larges.', max: 3, icon: 'wide' },
  grip: { name: 'Bonne poigne', desc: 'Un coup puissant fait 1 dégât de plus.', max: 3, icon: 'boule' },
  heavy: { name: 'Balle lourde', desc: 'Tes balles vont 6 % moins vite.', max: 3, icon: 'sablier' },
  twin: { name: 'Balle jumelle', desc: 'Tu lances 1 balle de plus.', max: 1, icon: 'multi' },
  point: { name: 'Pointe dure', desc: 'Le noyau prend 1 dégât de plus à chaque choc.', max: 3, icon: 'pile' },
  net: { name: 'Filet rond', desc: 'À chaque étage, 1 balle perdue revient.', max: 2, icon: 'shield' },
  life: { name: 'Second souffle', desc: 'Tu gagnes 1 vie.', max: 99, icon: 'heart' },
};

/** Une trouvaille : une amélioration, ou le bonus de raquette d'une famille de plus. */
export type Find = { boon: BoonId } | { family: FamilyId };

export interface Descent {
  seed: number;
  floor: number;
  lives: number;
  boons: Boons;
  /** Bonus de raquette trouvés en route, en plus de ceux de l'acte 1. */
  extra: FamilyId[];
  time: number;
  /** État à l'entrée de la couche : c'est là qu'on reprend après une chute. */
  camp: { floor: number; lives: number; boons: Boons; extra: FamilyId[] };
  falls: number;
}

export function newDescent(seed: number, kit: Kit): Descent {
  const lives = PORTAL_LIVES + (kit.balls.includes('comptoir') ? 1 : 0) - (kit.balls.includes('maudit') ? 1 : 0);
  const start = { floor: 0, lives, boons: { ...NO_BOONS }, extra: [] as FamilyId[] };
  return { seed, ...structuredClone(start), time: 0, camp: start, falls: 0 };
}

export const isBottom = (d: Descent): boolean => d.floor === FLOORS.length - 1;

/** Bonus portés à cet étage : ceux de l'acte 1, puis ceux trouvés en route. */
export const kitOf = (d: Descent, kit: Kit): Kit => ({ pads: [...kit.pads, ...d.extra], balls: [...kit.balls] });

/** Trois trouvailles : au plus une famille, et des améliorations différentes. */
export function finds(d: Descent, kit: Kit): Find[] {
  const rng = new Rng(deriveSeed(d.seed, d.floor, 'finds'));
  const worn = kitOf(d, kit).pads;
  const families = (Object.keys(FAMILIES) as FamilyId[]).filter((f) => f in PAD_BONUS && !worn.includes(f));
  const boons = (Object.keys(BOONS) as BoonId[]).filter((b) => b === 'life' || d.boons[b] < BOONS[b].max);
  const out: Find[] = [];
  if (families.length > 0 && d.extra.length < SLOTS) out.push({ family: rng.pick(families) });
  while (out.length < 3 && boons.length > 0) out.push({ boon: boons.splice(Math.floor(rng.next() * boons.length), 1)[0] });
  return out;
}

/** Prend une trouvaille et passe à l'étage suivant. Une nouvelle couche devient le point de reprise. */
export function descend(d: Descent, find: Find): void {
  if ('family' in find) d.extra.push(find.family);
  else if (find.boon === 'life') d.lives++;
  else d.boons[find.boon]++;
  d.floor++;
  if (!FLOORS[d.floor]?.first) return;
  d.lives = Math.max(d.lives, PORTAL_LIVES);
  d.camp = structuredClone({ floor: d.floor, lives: d.lives, boons: d.boons, extra: d.extra });
}

/** Après une chute, on repart de l'entrée de la couche. */
export function climbBack(d: Descent): void {
  Object.assign(d, structuredClone(d.camp));
  d.falls++;
}

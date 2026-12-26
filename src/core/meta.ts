import type { FamilyId } from './families';
import { WALL } from './wall';
import type { Stats } from './upgrades';

/**
 * Ce que le campement garde d'une run à l'autre : des améliorations permanentes,
 * et les raquettes et balles entre lesquelles choisir au départ.
 * Tout se paie en ferraille, gagnée à chaque niveau réussi.
 */
export interface Craft {
  id: string;
  name: string;
  /** Une accolade contient le gain par niveau, comme pour les pouvoirs. */
  desc: string;
  /** Prix de chaque niveau. */
  costs: readonly number[];
  icon: string;
}

export const CRAFTS: readonly Craft[] = [
  { id: 'manche', name: 'Manche long', desc: 'Ta raquette est {6} % plus large.', costs: [12, 24, 40], icon: 'wide' },
  { id: 'lest', name: 'Balle lestée', desc: 'Chaque choc de balle fait +{1} dégât.', costs: [40, 100], icon: 'boule' },
  { id: 'filet', name: 'Filet tressé', desc: 'Chaque niveau commence avec {1} filet de plus. Un filet sauve une balle.', costs: [18, 40], icon: 'shield' },
  { id: 'souffle', name: 'Second souffle', desc: 'Tu commences avec {1} vie de plus.', costs: [45], icon: 'heart' },
  { id: 'bourse', name: 'Bourse cousue', desc: 'Tu commences avec {15} boulons de plus.', costs: [10, 20, 30], icon: 'boulon' },
  { id: 'flair', name: 'Nez creux', desc: 'Les pouvoirs et reliques rares sortent plus souvent. Niveau {1}.', costs: [25, 55], icon: 'yeux' },
  { id: 'poches', name: 'Poches larges', desc: '{4} % de briques de plus lâchent un bonus.', costs: [20, 45], icon: 'ticket' },
  { id: 'lecon', name: "Leçon de l'aïeul", desc: 'Tu commences avec {1} pouvoir au hasard.', costs: [60], icon: 'psaume' },
];

export interface GearItem {
  id: string;
  name: string;
  desc: string;
  cost: number;
  apply: (s: Stats) => void;
  /** Vies de départ en plus ou en moins. */
  lives?: number;
  /** Pouvoir auquel l'objet ressemble : il rend utiles les mêmes reliques. */
  like?: string;
  /** Famille de la balle : elle sort à coup sûr pendant la run. */
  family?: FamilyId;
}

export const PADDLES: readonly GearItem[] = [
  { id: 'machoire', name: 'Mâchoire', desc: "Une raquette d'os, simple et sûre.", cost: 0, apply: () => {} },
  { id: 'cloueuse', name: 'Cloueuse', desc: 'Chaque renvoi lance 2 tirs. Raquette 20 % plus étroite.', cost: 25, like: 'agrafeuse',
    apply: (s) => { s.staples += 2; s.paddleW *= 0.8; } },
  { id: 'fronde', name: 'Fronde', desc: 'La balle colle à la raquette. Lance-la quand tu veux : le premier choc fait +3 dégâts.', cost: 30,
    apply: (s) => { s.sticky = true; s.charge += 3; } },
  { id: 'rempart', name: 'Rempart', desc: 'Raquette 45 % plus large, mais 1 vie de moins au départ.', cost: 30, lives: -1,
    apply: (s) => { s.paddleW *= 1.45; } },
  { id: 'jumelles', name: 'Jumelles', desc: 'Une seconde raquette bouge en miroir, plus haut. La tienne est 20 % plus étroite.', cost: 45,
    apply: (s) => { s.arms += 1; s.paddleW *= 0.8; } },
  { id: 'marteau', name: 'Marteau', desc: 'Chaque choc de balle fait +2 dégâts. La raquette est lourde : elle suit avec retard.', cost: 55,
    apply: (s) => { s.damage += 2; s.paddleSpeed = 330; } },
];

export const BALLS: readonly GearItem[] = [
  { id: 'os', name: 'Os poli', desc: 'Une balle simple et droite.', cost: 0, apply: () => {} },
  { id: 'braise', family: 'brasier', name: 'Braise', desc: 'Un choc a 25 % de chance de mettre le feu à la brique.', cost: 25, like: 'jerrican', apply: (s) => { s.igniteChance += 0.25; } },
  { id: 'fil', family: 'courant', name: 'Pelote de fil', desc: "Un choc a 20 % de chance d'appeler la foudre.", cost: 25, like: 'grillepain', apply: (s) => { s.arcChance += 0.2; } },
  { id: 'bogue', family: 'souche', name: 'Bogue', desc: 'Une brique cassée a 10 % de chance de lâcher une spore, une petite balle en plus.', cost: 35, like: 'frigo', apply: (s) => { s.sporeChance += 0.1; } },
  { id: 'plomb', family: 'forge', name: 'Plomb', desc: 'Grosse balle : +1 dégât par choc, mais 10 % plus lente.', cost: 40, apply: (s) => { s.damage += 1; s.ballR += 1; s.speed *= 0.9; } },
  { id: 'luisante', family: 'atome', name: 'Luisante', desc: 'Chaque choc pose 1 dose. Une dose ajoute 1 dégât à tout ce que la brique subit.', cost: 50, like: 'montre', apply: (s) => { s.radOnHit += 1; } },
  { id: 'agrafe', family: 'atelier', name: 'Pelote d\'agrafes', desc: 'Chaque mur touché par la balle lance un tir depuis la raquette.', cost: 35, like: 'agrafeuse', apply: (s) => { s.wallShot = true; } },
  { id: 'sou', family: 'comptoir', name: 'Gros sou', desc: 'Un choc a 6 % de chance de rapporter 1 boulon.', cost: 35, apply: (s) => { s.ballCoin += 0.06; } },
  { id: 'balancier', family: 'horloge', name: 'Balancier', desc: 'Près de ta raquette, la balle va 20 % moins vite. Tes minuteries vont 20 % plus vite.', cost: 35, apply: (s) => { s.nearSlow += 0.2; s.clockRate += 0.2; } },
  { id: 'oeuf', family: 'chair', name: 'Oeuf veiné', desc: 'Montre où la balle va tomber, et fait 10 % de coups triples.', cost: 40, apply: (s) => { s.sight = true; s.critChance += 0.1; } },
  { id: 'brume', family: 'spectre', name: 'Bille de brume', desc: 'Un renvoi sur 5 la rend fantôme : elle traverse les briques et les blesse toutes.', cost: 45, like: 'drap', apply: (s) => { s.ghostChance += 0.2; } },
  { id: 'benie', family: 'rebond', name: 'Bille bénie', desc: 'Réveille la ferveur : +10 % de dégâts par renvoi, jusqu\'à 10. Perdre une vie la vide.', cost: 40, apply: (s) => { s.fervor = true; } },
  { id: 'noire', family: 'maudit', name: 'Bille noire', desc: '+2 dégâts par choc. Mais perdre une balle coûte 5 boulons.', cost: 45, apply: (s) => { s.damage += 2; s.ballTax += 5; } },
  { id: 'paire', name: 'La Paire', desc: 'Tu lances 2 balles au lieu d\'une.', cost: 70, apply: (s) => { s.serveBalls += 1; } },
];

const byId = (list: readonly GearItem[], id: string): GearItem => list.find((x) => x.id === id) ?? list[0];
export const paddleById = (id: string): GearItem => byId(PADDLES, id);
export const ballById = (id: string): GearItem => byId(BALLS, id);

/** Équipement figé au départ d'une run : ce qu'on achète ensuite sert à la suivante. */
export interface Gear {
  paddle: string;
  ball: string;
  crafts: Record<string, number>;
  /** Briques cassées dans le mur, dans l'ordre : autant de dons permanents pour la balle. */
  wall: number[];
}

export const NO_GEAR: Gear = { paddle: 'machoire', ball: 'os', crafts: {}, wall: [] };

export const craftLevel = (gear: Gear, id: string): number => gear.crafts[id] ?? 0;

/** Ajoute l'équipement aux valeurs tirées des pouvoirs et des reliques. */
export function equip(stats: Stats, gear: Gear): Stats {
  const n = (id: string) => craftLevel(gear, id);
  stats.paddleW *= 1 + 0.06 * n('manche');
  stats.damage += n('lest');
  stats.shields += n('filet');
  stats.dropChance += 0.04 * n('poches');
  paddleById(gear.paddle).apply(stats);
  ballById(gear.ball).apply(stats);
  for (const i of gear.wall) WALL[i].apply(stats);
  stats.paddleW = Math.round(stats.paddleW);
  return stats;
}

/** Ferraille gagnée à la fin d'un combat. */
export const scrapFor = (chapter: number, kind: 'combat' | 'elite' | 'boss'): number =>
  ({ combat: 2 + chapter, elite: 5 + 2 * chapter, boss: 12 * chapter })[kind];

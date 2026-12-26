import type { Sky } from './places';

/** Attaque du boss : un rayon qui suit la raquette, ou une pluie de moisissure. */
export type BossAttack = 'beam' | 'rain';

/** Tableaux de trois valeurs : une par phase du combat. */
type Phases = readonly [number, number, number];

export interface BossDef {
  name: string;
  /** Conseil affiché sur la carte. */
  hint: string;
  /** Lieu qui se révèle à sa mort. */
  place: string;
  /** Texture de son coeur. */
  look: string;
  /**
   * E : oeil qui tire · K : coeur, à détruire pour gagner · P : poche et G : générateur, qui protègent le coeur.
   * Des lettres identiques côte à côte ne forment qu'une seule grande brique.
   */
  rows: readonly string[];
  coreHp: number;
  hpScale: number;
  ballSpeed: number;
  speed: Phases;
  /** Amplitude de son va-et-vient, en pixels. */
  sway: number;
  /** Descente à chaque phase. */
  drop: number;
  attack: BossAttack;
  attackPeriod: Phases;
  /** Rayons tirés ensemble, ou gouttes de moisissure. */
  attackCount: Phases;
  regrowPeriod: Phases;
  /** Briques qui repoussent à chaque fois. */
  regrowCount: number;
  /** Le coeur attire les balles qui passent près de lui. */
  pull: boolean;
  /** Ce qu'il fait en changeant de phase, puis en tombant. */
  cries: readonly [string, string];
  fall: string;
}

export interface Chapter {
  name: string;
  /** Décors traversés, du premier niveau au boss. */
  skies: readonly Sky[];
  /** Solidité des briques, rangée par rangée. */
  hp: readonly number[];
  ballSpeed: readonly number[];
  /** Filets offerts, rangée par rangée. */
  shields: readonly number[];
  boss: BossDef;
}

/** Les chapitres s'enchaînent dans l'ordre. Ajouter une entrée ici et ses lieux suffit à allonger la partie. */
export const CHAPTERS: readonly Chapter[] = [
  {
    name: 'Les Terres Arides', skies: ['noon', 'dusk', 'night'],
    hp: [0.7, 0.9, 1, 1.05, 1.1, 1.4],
    ballSpeed: [225, 230, 236, 244, 254, 264],
    shields: [3, 2, 2, 1, 0, 0],
    boss: {
      name: 'Le Colosse', hint: 'Vise son coeur rouge.', place: 'casse', look: 'core-colosse',
      rows: [
        '..44...44..',
        '..4444444..',
        '..3333333..',
        '..3EE3EE3..',
        '..3EE3EE3..',
        '..3333333..',
        '..32KKK23..',
        '..32KKK23..',
        '..2222222..',
        '..1.111.1..',
      ],
      coreHp: 105, hpScale: 1.7, ballSpeed: 275, speed: [20, 32, 46], sway: 40, drop: 20,
      attack: 'beam', attackPeriod: [8, 6.5, 5], attackCount: [1, 1, 1], regrowPeriod: [99, 8, 6], regrowCount: 4, pull: false,
      cries: ['Le Colosse gronde', 'Le Colosse enrage'], fall: 'Le Colosse est tombé',
    },
  },
  {
    name: 'Sous la Terre', skies: ['cave', 'roots'],
    hp: [2.2, 2.6, 3, 3.5, 3.9, 4.9],
    ballSpeed: [244, 248, 254, 260, 266, 272],
    shields: [2, 1, 1, 1, 0, 0],
    boss: {
      name: 'La Reine des Serres', hint: 'Casse ses poches d\'abord.', place: 'serre', look: 'core-reine',
      rows: [
        '..2.222.2..',
        '.P2222222P.',
        '.222KKK222.',
        '.2P2KKK2P2.',
        '..22KKK22..',
        '..3222223..',
        '.3.M.3.M.3.',
        '...3...3...',
      ],
      coreHp: 110, hpScale: 6.5, ballSpeed: 275, speed: [9, 13, 18], sway: 20, drop: 15,
      attack: 'rain', attackPeriod: [6, 5, 4], attackCount: [2, 3, 4], regrowPeriod: [12, 10, 8], regrowCount: 2, pull: false,
      cries: ['La Reine bourgeonne', 'La Reine se déchire'], fall: 'La Reine est fanée',
    },
  },
  {
    name: 'Le Coeur des Vestiges', skies: ['hall', 'core'],
    hp: [9, 10.5, 12, 13, 14, 16],
    ballSpeed: [262, 268, 274, 280, 286, 292],
    shields: [2, 1, 1, 1, 0, 0],
    boss: {
      name: 'Le Soleil Enterré', hint: 'Casse ses générateurs.', place: 'nucleaire', look: 'core-soleil',
      rows: [
        '..#.333.#..',
        '.33G333G33.',
        '.3.3KKK3.3.',
        '.3G3KKK3G3.',
        '.3.3KKK3.3.',
        '.33G333G33.',
        '..#.333.#..',
        '....222....',
      ],
      coreHp: 140, hpScale: 22, ballSpeed: 290, speed: [12, 20, 30], sway: 20, drop: 15,
      attack: 'beam', attackPeriod: [7, 6, 5], attackCount: [2, 2, 3], regrowPeriod: [14, 11, 9], regrowCount: 3, pull: true,
      cries: ['Le Soleil se réveille', 'Le Soleil déborde'], fall: "Le Soleil s'éteint",
    },
  },
];

export const chapterOf = (n: number): Chapter => CHAPTERS[Math.min(n, CHAPTERS.length) - 1];

/** Décor d'une étape : le chapitre avance, le jour tombe ou la terre s'épaissit. */
export const skyAt = (chapter: number, row: number, rows: number): Sky => {
  const { skies } = chapterOf(chapter);
  return skies[Math.max(0, Math.min(skies.length - 1, Math.floor((row * skies.length) / rows)))];
};

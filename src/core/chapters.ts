import type { Sky } from './places';

/** Attaque du boss : un rayon sur la raquette, une pluie de moisissure, des graines à renvoyer, ou un rayon qui balaie. */
export type BossAttack = 'beam' | 'rain' | 'seeds' | 'sweep';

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
  /** Briques refaites d'un coup à chaque phase. */
  phaseRegrow: number;
  /** Le coeur attire les balles qui passent près de lui. */
  pull: boolean;
  /** Ce qu'il fait en changeant de phase, puis en tombant. */
  cries: readonly [string, string];
  fall: string;
  /** Éclats qui tournent autour du coeur. */
  orbit?: number;
  /** Il fait le mort, puis se relève sous cette forme. */
  second?: BossDef;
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
    hp: [0.7, 0.9, 1.1, 1.4, 1.7, 2.2],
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
      coreHp: 100, hpScale: 1.5, ballSpeed: 275, speed: [20, 32, 46], sway: 40, drop: 20,
      attack: 'beam', attackPeriod: [8, 6.5, 5], attackCount: [1, 1, 1], regrowPeriod: [99, 8, 6], regrowCount: 4, phaseRegrow: 5, pull: false,
      cries: ['Le Colosse gronde', 'Le Colosse enrage'], fall: 'Le Colosse est tombé',
    },
  },
  {
    name: 'Sous la Terre', skies: ['cave', 'roots'],
    hp: [4, 5, 6.2, 7.5, 9, 11],
    ballSpeed: [244, 248, 254, 260, 266, 272],
    shields: [2, 1, 1, 1, 0, 0],
    boss: {
      name: 'La Reine des Serres', hint: 'Renvoie ses graines.', place: 'serre', look: 'core-reine',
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
      coreHp: 125, hpScale: 11, ballSpeed: 275, speed: [9, 13, 18], sway: 20, drop: 15,
      attack: 'seeds', attackPeriod: [6, 5.5, 5], attackCount: [1, 2, 3], regrowPeriod: [12, 10, 8], regrowCount: 2, phaseRegrow: 14, pull: false,
      cries: ['La Reine bourgeonne', 'La Reine se déchire'], fall: 'La Reine est fanée',
    },
  },
  {
    name: 'Le Coeur des Vestiges', skies: ['hall', 'core'],
    hp: [15, 18, 22, 26, 31, 38],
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
      coreHp: 85, hpScale: 34, ballSpeed: 290, speed: [12, 20, 30], sway: 20, drop: 15,
      attack: 'beam', attackPeriod: [7, 6, 5], attackCount: [2, 2, 3], regrowPeriod: [14, 11, 9], regrowCount: 3, phaseRegrow: 14, pull: true,
      cries: ['Le Soleil se réveille', 'Le Soleil déborde'], fall: "Le Soleil s'éteint",
      second: {
        name: 'Le Soleil Noir', hint: 'Renvoie ses rayons.', place: 'nucleaire', look: 'core-noir',
        rows: ['', '', '', '....KKK....', '....KKK....', '....KKK....'],
        coreHp: 85, hpScale: 34, ballSpeed: 292, speed: [16, 26, 38], sway: 26, drop: 14,
        attack: 'sweep', attackPeriod: [6.5, 5.2, 4], attackCount: [1, 1, 1], regrowPeriod: [5, 4, 3], regrowCount: 1, phaseRegrow: 8, pull: true, orbit: 8,
        cries: ['Il cherche la lumière', 'Il avale tout'], fall: 'Le Soleil Noir se tait',
      },
    },
  },
];

export const chapterOf = (n: number): Chapter => CHAPTERS[Math.min(n, CHAPTERS.length) - 1];

/** Décor d'une étape : le chapitre avance, le jour tombe ou la terre s'épaissit. */
export const skyAt = (chapter: number, row: number, rows: number): Sky => {
  const { skies } = chapterOf(chapter);
  return skies[Math.max(0, Math.min(skies.length - 1, Math.floor((row * skies.length) / rows)))];
};

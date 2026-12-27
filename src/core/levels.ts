import { BRICK } from '../config';
import type { EliteId } from './map';
import { chapterOf, type BossDef } from './chapters';
import { PLACES, type Place } from './places';
import { Rng, deriveSeed } from './rng';

/**
 * Niveaux dessinés en texte, 11 colonnes.
 * 1 à 4 : solidité · # : béton incassable · B : bidon explosif · C : glacière à bonus
 * T : imprimante qui tire · R : routeur qui répare ses voisines · M : champignon qui fait pousser des briques
 * W : chenille qui avance · S : tortue qui se ferme · F : cafard qui fuit la balle
 * O : portail, relié à un autre · U : ressort · H : grille · Y : cadenas, qui ouvre les grilles
 * A : aimant qui attire les balles · G : générateur qui protège ses voisines · . : vide
 */
export interface Layout {
  chapter: number;
  place: string;
  tier: number;
  rows: string[];
  /** Tapis roulants : rangée, puis sens de marche. */
  belts?: Readonly<Record<number, 1 | -1>>;
}

/** Un mur de renfort : ses rangées et sa solidité. */
export interface Wave { rows: readonly string[]; hpScale: number }

export interface LevelDef {
  place: Place;
  rows: string[];
  belts: Readonly<Record<number, number>>;
  ballSpeed: number;
  /** Multiplie la solidité de toutes les briques. */
  hpScale: number;
  /** Balles sauvées d'office au début du niveau. */
  shields: number;
  /** Renforts : si le mur tombe vite, un autre descend. */
  waves?: readonly Wave[];
  /** Le boss bouge, attaque, et tombe avec son coeur. */
  boss: BossDef | null;
}

export const LAYOUTS: readonly Layout[] = [
  // --- Chapitre 1 : les terres arides. Les deux premiers lieux sont courts : on arrive vite aux premiers pouvoirs. ---
  { chapter: 1, place: 'peage', tier: 0, rows: [
    '..2.2.2.2..',
    '.111C.C111.',
    '.11B...B11.',
    '..1.1.1.1..',
  ] },
  { chapter: 1, place: 'peage', tier: 0, rows: [
    '..1.1C1.1..',
    '.111...111.',
    '...........',
    '##.11111.##',
  ] },
  { chapter: 1, place: 'peage', tier: 0, rows: [
    '.11.1C1.11.',
    '...........',
    '111.....111',
    '1B..#.#..B1',
    '....111....',
  ] },
  { chapter: 1, place: 'parking', tier: 0, rows: [
    '22.22.22.22',
    '1B.1C.C1.B1',
    '11.11.11.11',
    '1..1...1..1',
  ] },
  { chapter: 1, place: 'parking', tier: 0, rows: [
    '1.2.1.2.1.2',
    '1.B.1.C.1.B',
    '1.2.1.2.1.2',
    '1.1.1.1.1.1',
    '...........',
    '.#...#...#.',
  ] },
  { chapter: 1, place: 'parking', tier: 0, belts: { 2: 1 }, rows: [
    '.22.2C2.22.',
    '...........',
    '11.1B1.11.1',
    '...........',
    '.1.1...1.1.',
  ] },
  { chapter: 1, place: 'musee', tier: 1, rows: [
    '..2222222..',
    '.2BB222BB2.',
    '.2BT2C2TB2.',
    '.C22...22C.',
    '...1M1M1...',
    '..W.....W..',
  ] },
  { chapter: 1, place: 'musee', tier: 1, rows: [
    '.222.Y.222.',
    '.2.......2.',
    '.2.#HHH#.2.',
    '.2.#CCC#.2.',
    '.2.#2B2#.2.',
    '.2.#####.2.',
    '.222...222.',
  ] },
  { chapter: 1, place: 'musee', tier: 1, rows: [
    '2222222222.',
    '.#.#.#.#.2.',
    '.1.1.1.1.2.',
    '.1.1.1.1.2.',
    '.B...B..22.',
    '.......2C2.',
    '.......222.',
  ] },
  { chapter: 1, place: 'supermarche', tier: 1, rows: [
    '2222.2.2222',
    '2C1#1R1#1C2',
    '211#1B1#112',
    '2111.T.1112',
    '..22...22..',
    '.W...W...W.',
  ] },
  { chapter: 1, place: 'supermarche', tier: 1, belts: { 1: 1, 3: -1, 5: 1 }, rows: [
    '...........',
    '22.22.22.22',
    '...........',
    '1C1.1C1.1B1',
    '...........',
    '11.11.11.11',
    '...........',
    '.#..1.1..#.',
  ] },
  { chapter: 1, place: 'supermarche', tier: 1, rows: [
    '2.2.2.2.2.2',
    '2#2#2#2#2#2',
    '2C2.2B2.2C2',
    '2#2#2#2#2#2',
    '2.........2',
    '1.1.1.1.1.1',
  ] },
  { chapter: 1, place: 'stade', tier: 1, rows: [
    '...........',
    '2.........2',
    '22.......22',
    '22..CTC..22',
    '222.....222',
    '.222.B.222.',
    '..2222222..',
  ] },
  { chapter: 1, place: 'stade', tier: 1, rows: [
    '.222222222.',
    '2.........2',
    '2.33.A.33.2',
    '2.3C...C3.2',
    '2.33.A.33.2',
    '2.........2',
    '.2222.2222.',
  ] },
  { chapter: 1, place: 'aeroport', tier: 2, rows: [
    '3....3....3',
    '33..333..33',
    '333C333C333',
    '33T32323T33',
    '.332222233.',
    '..32B2B23..',
    '.C.3CRC3.C.',
    '....323....',
    'W....3....W',
  ] },
  { chapter: 1, place: 'aeroport', tier: 2, rows: [
    'O....3....O',
    '....333....',
    '333.3C3.333',
    '.333333333.',
    '...........',
    '1111...1111',
    '...........',
    'O.........O',
  ] },
  { chapter: 1, place: 'aeroport', tier: 2, rows: [
    '.....C.....',
    '...22222...',
    '..2.....2..',
    '.2..B.B..2.',
    '2....3....2',
    '.2.......2.',
    '..22###22..',
    '....1.1....',
  ] },
  { chapter: 1, place: 'station', tier: 2, rows: [
    'B.B.B.B.B.B',
    '2.2.2.2.2.2',
    '2.2.2C2.2.2',
    '##.##.##.##',
    '...........',
    '.3BB3.3BB3.',
    '.3333.3333.',
  ] },
  { chapter: 1, place: 'station', tier: 2, rows: [
    '.222222222.',
    '.2.......2.',
    '.2.#####.2.',
    '.2.#CBC..2.',
    '.2.#####.2.',
    '.2.......2.',
    '.222.B.222.',
  ] },
  { chapter: 1, place: 'observatoire', tier: 2, rows: [
    '....444....',
    '..444A444..',
    '.44C333C44.',
    '.4333G3334.',
    '.44T333T44.',
    '#.........#',
    '.S.3.S.3.S.',
  ] },
  { chapter: 1, place: 'observatoire', tier: 2, rows: [
    '..3C3.3C3..',
    '.33.....33.',
    '.3.......3.',
    '...#...#...',
    '.2.#...#.2.',
    '.2.#...#.2.',
    '.2.#...#.2.',
    '.22#...#22.',
    '..B.....B..',
  ] },
  { chapter: 1, place: 'observatoire', tier: 2, rows: [
    '...33333...',
    '..3.....3..',
    '.3..222..3.',
    '.3.2.U.2.3.',
    '.3.2C..2.3.',
    '.3..2.2..3.',
    '..3.....3..',
    '...33.33...',
  ] },
  { chapter: 1, place: 'parc', tier: 3, rows: [
    '4.3.3.3.3.4',
    '...........',
    '.U...C...U.',
    '...3.3.3...',
    '.....U.....',
    '...3.3.3...',
    '.B...C...B.',
    '...U...U...',
    '3333...3333',
  ] },
  { chapter: 1, place: 'parc', tier: 3, belts: { 0: 1, 2: -1, 4: 1, 6: -1 }, rows: [
    '333.333.333',
    '...........',
    '33..3C3..33',
    '...........',
    '3C3.3B3.3C3',
    '...........',
    '33.33.33.33',
    '#..#...#..#',
  ] },
  // --- Chapitre 2 : sous la terre ---
  { chapter: 2, place: 'ecole', tier: 0, rows: [
    '22222.22222',
    '2C1.222.1C2',
    '211.2M2.112',
    '222.222.222',
    '..1.F.F.1..',
  ] },
  { chapter: 2, place: 'ecole', tier: 0, rows: [
    '.222222222.',
    '...........',
    '.1#1.1#1.1.',
    '...........',
    '1.1#1.1#1.1',
    '...........',
    '.1#1.1#1.1.',
    '...F...F...',
  ] },
  { chapter: 2, place: 'ecole', tier: 0, rows: [
    '#.2222222.#',
    '#.2C2F2C2.#',
    '#.2222222.#',
    '#.........#',
    '#..##.##..#',
    '.1111.1111.',
    '.1.M...M.1.',
  ] },
  { chapter: 2, place: 'metro', tier: 0, rows: [
    '#222222222#',
    '.2C22222C2.',
    '#F.......F#',
    '.313131313.',
    '.1B11A11B1.',
  ] },
  { chapter: 2, place: 'metro', tier: 0, rows: [
    '...........',
    '22222222222',
    '...........',
    '####...####',
    '.2C2.A.2C2.',
    '.222...222.',
    '####...####',
    'W.........W',
    '.1111.1111.',
  ] },
  { chapter: 2, place: 'metro', tier: 0, belts: { 3: 1, 5: -1 }, rows: [
    'O.........O',
    '22.22.22.22',
    '...........',
    '3C3.3B3.3C3',
    '...........',
    '11.11.11.11',
    '...........',
    'O.........O',
  ] },
  { chapter: 2, place: 'cinema', tier: 1, rows: [
    '#.........#',
    '#.3333333.#',
    '#.3C222C3.#',
    '#.........#',
    '##.......##',
    '...........',
    '.2.2.2.2.2.',
    '2.2.2.2.2.2',
    '.M.......M.',
  ] },
  { chapter: 2, place: 'cinema', tier: 1, rows: [
    'Y.#HHHHH#.Y',
    '..#3C3C3#..',
    '..#33333#..',
    '..#######..',
    '2.........2',
    '22.......22',
    '222.F.F.222',
  ] },
  { chapter: 2, place: 'hopital', tier: 1, rows: [
    '....333....',
    '....3C3....',
    '.3333A3333.',
    '.3C32R23C3.',
    '.333333333.',
    '....3B3....',
    '..2.333.2..',
    '.F.......F.',
  ] },
  { chapter: 2, place: 'hopital', tier: 1, rows: [
    '222.....222',
    '2C2.###.2C2',
    '222.....222',
    '.....M.....',
    '222.....222',
    '2B2.###.2B2',
    '222.....222',
    '...F...F...',
  ] },
  { chapter: 2, place: 'hopital', tier: 1, rows: [
    '3.........3',
    '.3.......3.',
    '..3.R.R.3..',
    '...3...3...',
    '....3C3....',
    '...3...3...',
    '..3.B.B.3..',
    '.3.......3.',
    '3...2.2...3',
  ] },
  { chapter: 2, place: 'biblio', tier: 2, rows: [
    '22222.22222',
    '3C2T3.3T2C3',
    '#####.#####',
    '22M22.22M22',
    '22222.22222',
    '...........',
    '.F.2.A.2.F.',
  ] },
  { chapter: 2, place: 'biblio', tier: 2, rows: [
    '2222222....',
    '######.....',
    '....3C33C33',
    '.....######',
    '22T2222....',
    '...........',
    '.22.22.22..',
  ] },
  { chapter: 2, place: 'biblio', tier: 2, rows: [
    '#HHH...HHH#',
    '#3C3...3C3#',
    '#333...333#',
    '####...####',
    '...........',
    '33.3.Y.3.33',
    '3..3.3.3..3',
    '3.F3...3F.3',
  ] },
  { chapter: 2, place: 'immeuble', tier: 3, rows: [
    '.334333433.',
    '.3.3.3.3.3.',
    '.3C3.3.3C3.',
    '.334333433.',
    '.3.3.3.3.3.',
    '.3.3M3M3.3.',
    '.33.....33.',
  ] },
  { chapter: 2, place: 'immeuble', tier: 3, rows: [
    '4444...4444',
    '4C.4.#.4.C4',
    '44.4...4.44',
    '4..4.#.4..4',
    '44.4...4.44',
    '4B.4.#.4.B4',
    '4444...4444',
    '...F...F...',
  ] },
  // --- Chapitre 3 : le coeur des vestiges ---
  { chapter: 3, place: 'usine', tier: 0, rows: [
    '3.3.3.3.3.3',
    '3C3.3G3.3C3',
    '22222222222',
    '.B.22222.B.',
    '..2.2.2.2..',
    'S....S....S',
  ] },
  { chapter: 3, place: 'usine', tier: 0, belts: { 1: 1, 3: -1, 5: 1 }, rows: [
    '...........',
    '3.3C3.3.3.3',
    '###.....###',
    '.3.3.3.3B3.',
    '...........',
    '22.22.22.22',
    '...........',
    'S....G....S',
  ] },
  { chapter: 3, place: 'usine', tier: 0, rows: [
    '33.33333.33',
    '3C.......C3',
    '33.U.3.U.33',
    '....333....',
    '.U..3G3..U.',
    '....333....',
    '33.......33',
    '2B2.S.S.2B2',
  ] },
  { chapter: 3, place: 'bureau', tier: 0, rows: [
    '2222.T.2222',
    '21C2.2.2C12',
    '2222.R.2222',
    '..1..2..1..',
    '2B12.C.21B2',
  ] },
  { chapter: 3, place: 'bureau', tier: 0, rows: [
    '3#3#3.3#3#3',
    '3.3.3.3.3.3',
    '...........',
    '3#3#3.3#3#3',
    '3C3.3T3.3C3',
    '...........',
    '.22.2.2.22.',
  ] },
  { chapter: 3, place: 'bureau', tier: 0, rows: [
    '#HHH...HHH#',
    '#3C3.R.3C3#',
    '#333...333#',
    '###.....###',
    '.....Y.....',
    '.333...333.',
    '.3.3T.T3.3.',
  ] },
  { chapter: 3, place: 'banque', tier: 1, rows: [
    '.....4.....',
    '...44444...',
    '.444444444.',
    '..C.4G4.C..',
    '.4S.4C4.S4.',
    '.4#.4#4.#4.',
    '.333333333.',
  ] },
  { chapter: 3, place: 'banque', tier: 1, rows: [
    '4.........4',
    '4.#HHHHH#.4',
    '4.#C4G4C#.4',
    '4.#44444#.4',
    '4.#######.4',
    '...........',
    '.Y..3.3..Y.',
    '.333...333.',
    'S.........S',
  ] },
  { chapter: 3, place: 'banque', tier: 1, rows: [
    '44444.44444',
    '4.........4',
    '4.3333333.4',
    '4.3C.A.C3.4',
    '4.3333333.4',
    '4.........4',
    '444.....444',
  ] },
  { chapter: 3, place: 'antenne', tier: 2, rows: [
    '4....A....4',
    '44...4...44',
    '4C4.4G4.4C4',
    '.4444T4444.',
    '..4B444B4..',
    '...4R4R4...',
    '..4C444C4..',
    '.4.S...S.4.',
  ] },
  { chapter: 3, place: 'antenne', tier: 2, rows: [
    '.....A.....',
    '....4.4....',
    '...4.C.4...',
    '....444....',
    '...4...4...',
    '..4.4G4.4..',
    '...44444...',
    '..4.....4..',
    '.4.4B.B4.4.',
    '4.........4',
  ] },
  { chapter: 3, place: 'antenne', tier: 2, rows: [
    'U.4.4.4.4.U',
    '...........',
    '.44..A..44.',
    '.4C4...4C4.',
    '..44.U.44..',
    '...........',
    'S.3.3G3.3.S',
    '.3.3...3.3.',
  ] },
  { chapter: 3, place: 'datacenter', tier: 2, rows: [
    '4.4.444.4.4',
    '4C4443444C4',
    '43B3R3R3B34',
    '4332CBC2334',
    '#3.2T2T2.3#',
    'C3.2BBB2.3C',
    '.3.22222.3.',
    '#3.W.C.W.3#',
  ] },
  { chapter: 3, place: 'datacenter', tier: 2, rows: [
    '4#4.4#4.4#4',
    '4#4.4#4.4#4',
    '4C4.4G4.4C4',
    '4#4.4#4.4#4',
    '4#4.4#4.4#4',
    '...........',
    'R..T...T..R',
    '333.....333',
  ] },
  { chapter: 3, place: 'datacenter', tier: 2, rows: [
    '.O.......O.',
    '4.4.444.4.4',
    '...........',
    '444.4C4.444',
    '4B4.444.4B4',
    '...........',
    '4.4.4T4.4.4',
    '.O.......O.',
    '33.3...3.33',
  ] },
  { chapter: 3, place: 'barrage', tier: 3, rows: [
    '...........',
    '.44.4C4.44.',
    '.4.4.4.4.4.',
    '.44.4C4.44.',
    '...........',
    '####HHH####',
    '####HHH####',
    '.3.......3.',
    '.3B3.Y.3B3.',
    '..33...33..',
  ] },
  { chapter: 3, place: 'barrage', tier: 3, belts: { 0: 1, 2: -1, 4: 1 }, rows: [
    '44.44C44.44',
    '...........',
    '4C4.4G4.4C4',
    '...........',
    '44.44.44.44',
    '##.......##',
    '.A.......A.',
    '.333S.S333.',
  ] },
];

/** Difficulté selon la rangée de la carte. */
const TIERS = [0, 0, 1, 1, 2, 3];

/** Lieu du prochain combat : on évite ceux que la run a déjà traversés. */
export function pickPlace(chapter: number, seed: number, row: number, col: number, seen: readonly string[]): string {
  const here = LAYOUTS.filter((l) => l.chapter === chapter);
  const tier = TIERS[Math.min(row, TIERS.length - 1)];
  const near = (gap: number) => here.filter((l) => Math.abs(l.tier - tier) <= gap && !seen.includes(l.place));
  const pool = [near(0), near(1), near(9), here].find((p) => p.length > 0)!;
  // Chaque lieu compte une fois, quel que soit son nombre de dessins.
  return new Rng(deriveSeed(seed, row, `place${col}`)).pick([...new Set(pool.map((l) => l.place))]);
}

/** Remplace des briques ordinaires par une brique spéciale. */
function sprinkle(rows: string[], symbol: string, count: number, rng: Rng): string[] {
  const grid = rows.map((r) => [...r]);
  const cells = grid.flatMap((r, y) => r.flatMap((ch, x) => (/[1-4]/.test(ch) ? [{ x, y }] : [])));
  for (let i = 0; i < count && cells.length > 0; i++) {
    const [cell] = cells.splice(Math.floor(rng.next() * cells.length), 1);
    grid[cell.y][cell.x] = symbol;
  }
  return grid.map((r) => r.join(''));
}

/** Renforts au plus, selon le chapitre. Les trois premières étapes de la run n'en ont pas. */
const waveCount = (chapter: number, row: number): number => (chapter === 1 ? (row < 3 ? 0 : 1) : chapter === 2 ? 3 : 6);
/** Chaque renfort est plus solide que le mur d'avant. */
const WAVE_GROWTH = 1.35;

/** Les premières rangées d'un autre lieu, sans ce qui ne casse pas ni ce qui bloque. */
const waveRows = (rows: readonly string[]): string[] => rows.slice(0, 6).map((r) => r.replace(/[^1-4BCTMRWSF.]/g, '2'));

export function buildLevel(seed: number, row: number, col: number, placeId: string, elite: EliteId | null = null): LevelDef {
  const rng = new Rng(deriveSeed(seed, row, `level${col}`));
  // Un même lieu a plusieurs visages.
  const layout = rng.pick(LAYOUTS.filter((l) => l.place === placeId));
  const mirror = rng.chance(0.5);
  let rows = mirror ? layout.rows.map((r) => [...r].reverse().join('')) : layout.rows;
  const belts = Object.fromEntries(Object.entries(layout.belts ?? {}).map(([y, dir]) => [y, mirror ? -dir : dir]));
  if (elite === 'bavard') rows = sprinkle(rows, 'T', 5, rng);
  if (elite === 'fertile') rows = sprinkle(rows, 'M', 4, rng);
  if (elite === 'cable') rows = sprinkle(rows, 'R', 5, rng);
  if (elite === 'aimante') rows = sprinkle(rows, 'A', 4, rng);
  if (elite === 'garde') rows = sprinkle(rows, 'G', 5, rng);
  const { hp: solid, ballSpeed, shields } = chapterOf(layout.chapter);
  const others = LAYOUTS.filter((l) => l.chapter === layout.chapter && l !== layout);
  const at = (list: readonly number[]) => list[Math.min(row, list.length - 1)];
  const hp = elite === 'blinde' ? 1.7 : elite ? 1.3 : 1;
  return {
    place: PLACES[placeId],
    rows: rows.slice(0, BRICK.rows),
    belts,
    ballSpeed: at(ballSpeed) * (elite === 'presse' ? 1.25 : 1),
    hpScale: at(solid) * hp,
    waves: Array.from({ length: waveCount(layout.chapter, row) + (elite ? 1 : 0) }, (_, i) => ({ rows: waveRows(rng.pick(others).rows), hpScale: at(solid) * hp * WAVE_GROWTH ** (i + 1) })),
    shields: at(shields),
    boss: null,
  };
}

export function buildBoss(chapter: number): LevelDef {
  const { boss } = chapterOf(chapter);
  return { place: PLACES[boss.place], rows: [...boss.rows], belts: {}, ballSpeed: boss.ballSpeed, hpScale: boss.hpScale, shields: 1, boss };
}

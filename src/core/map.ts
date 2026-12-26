import { Rng, deriveSeed } from './rng';

/** Carte d'un chapitre : le joueur choisit son chemin de bas en haut jusqu'au boss. */
export type NodeKind = 'combat' | 'elite' | 'market' | 'camp' | 'event' | 'friend' | 'boss';
export type EliteId = 'blinde' | 'presse' | 'bavard' | 'fertile' | 'cable' | 'aimante' | 'garde';

export interface MapNode {
  row: number;
  col: number;
  kind: NodeKind;
  elite: EliteId | null;
  /** Colonnes accessibles dans la rangée suivante. */
  next: number[];
}

export const MAP_COLS = 4;
/** Six rangées de rencontres, un refuge, puis le boss. */
export const MAP_ROWS = 8;
const CAMP_ROW = MAP_ROWS - 2;

/** "from" : premier chapitre où l'on croise cette élite. */
export const ELITES: Record<EliteId, { name: string; desc: string; from: number }> = {
  blinde: { name: 'Blindés', desc: 'Briques bien plus solides.', from: 1 },
  presse: { name: 'Pressés', desc: 'Balles bien plus rapides.', from: 1 },
  bavard: { name: 'Bourreurs', desc: 'Des cracheurs de papier.', from: 1 },
  fertile: { name: 'Fertiles', desc: 'Des champignons partout.', from: 1 },
  cable: { name: 'Câblés', desc: 'Des boîtes qui réparent.', from: 1 },
  aimante: { name: 'Aimantés', desc: 'Des aimants dévient la balle.', from: 2 },
  garde: { name: 'Gardés', desc: 'Des générateurs protègent.', from: 3 },
};

const isFight = (kind: NodeKind): boolean => kind === 'combat' || kind === 'elite';

function attempt(rng: Rng, chapter: number): MapNode[][] | null {
  const rows: MapNode[][] = Array.from({ length: MAP_ROWS }, () => []);
  const at = (row: number, col: number): MapNode => {
    let node = rows[row].find((n) => n.col === col);
    if (!node) rows[row].push((node = { row, col, kind: 'combat', elite: null, next: [] }));
    return node;
  };

  // Quatre chemins montent en zigzag, sans jamais se croiser.
  for (let path = 0; path < 4; path++) {
    let col = path < 3 ? path + (rng.chance(0.5) ? 1 : 0) : Math.floor(rng.next() * MAP_COLS);
    for (let row = 0; row < CAMP_ROW; row++) {
      const node = at(row, col);
      let to = Math.max(0, Math.min(MAP_COLS - 1, col + rng.pick([-1, 0, 1])));
      if (to !== col && rows[row].some((n) => n.col === to && n.next.includes(col))) to = col;
      if (!node.next.includes(to)) node.next.push(to);
      col = to;
    }
    at(CAMP_ROW, col).next = [0];
  }
  rows.forEach((r) => r.sort((a, b) => a.col - b.col));
  rows[MAP_ROWS - 1] = [{ row: MAP_ROWS - 1, col: 0, kind: 'boss', elite: null, next: [] }];

  let elites = 0;
  let markets = 0;
  let events = 0;
  for (const node of rows.flat()) {
    if (node.kind === 'boss' || node.row === 0) continue;
    if (node.row === CAMP_ROW) {
      node.kind = 'camp';
      continue;
    }
    // Jamais deux haltes d'affilée : la rangée d'avant le refuge est toujours un combat.
    const afterStop = rows[node.row - 1].some((n) => n.next.includes(node.col) && !isFight(n.kind));
    const stops = !afterStop && node.row < CAMP_ROW - 1;
    const pool: [NodeKind, number][] = [['combat', 5], ['elite', node.row >= 2 ? 3 : 0], ['market', stops && node.row >= 2 ? 3 : 0], ['camp', stops && node.row >= 2 ? 0.8 : 0], ['event', stops ? 2.5 : 0], ['friend', stops ? 1.8 : 0]];
    node.kind = rng.weighted(pool, (p) => p[1])[0];
    if (node.kind === 'elite') {
      node.elite = rng.pick((Object.keys(ELITES) as EliteId[]).filter((id) => ELITES[id].from <= chapter));
      elites++;
    }
    if (node.kind === 'market') markets++;
    if (node.kind === 'event') events++;
  }
  const wide = rows.slice(0, CAMP_ROW).every((r) => r.length >= 2);
  // Quel que soit le départ, on peut atteindre un marché, et quelqu'un à qui parler.
  const reach = (n: MapNode, kind: NodeKind): boolean => n.kind === kind || n.next.some((c) => reach(rows[n.row + 1].find((m) => m.col === c)!, kind));
  return wide && elites >= 3 && markets >= 2 && events >= 2 && rows[0].every((n) => reach(n, 'market') && reach(n, 'friend')) ? rows : null;
}

const cache = new Map<string, MapNode[][]>();

/** Une même graine redonne toujours la même carte : inutile de la sauvegarder. */
export function buildMap(seed: number, chapter = 1): MapNode[][] {
  const key = `${seed}-${chapter}`;
  let map = cache.get(key);
  for (let i = 0; !map; i++) map = attempt(new Rng(deriveSeed(seed, i, 'map')), chapter) ?? undefined;
  cache.set(key, map);
  return map;
}

import { SIGNS, signCost } from './cipher';
import { BALLS, CRAFTS, PADDLES, scrapFor, type Gear, type GearItem } from './meta';
import { WALL, canStrike } from './wall';
import type { Descent } from './descent';
import type { Factory } from './factory';
import type { FamilyId } from './families';
import { EMPTY_KIT, type Kit } from './portal';
import type { RunState } from './run';
import { taleById, taleEvent, type TaleProgress } from './tales';

/** Sauvegarde locale : la méta progression survit aux runs. */
export interface SaveData {
  version: 2;
  /** Record du score au temps et aux vies. L'ancien score, par brique, ne se compare pas. */
  best: number;
  /** Victoire la plus rapide, en secondes. */
  bestTime: number | null;
  /** Choix faits avec chaque personnage : ils s'en souviennent. */
  tales: TaleProgress;
  /** Cinématique de début déjà vue. */
  intro: boolean;
  /** Briques cassées dans le mur derrière le dernier boss, dans l'ordre. */
  wall: number[];
  /** Coups gagnés contre le mur et pas encore donnés. */
  strikes: number;
  wins: number;
  runs: number;
  muted: boolean;
  music: boolean;
  /** Lettres de l'alphabet perdu déjà déchiffrées. */
  known: string;
  fragments: number;
  /** Lieux du passé découverts. */
  places: string[];
  run: RunState | null;
  /** Ferraille à dépenser au campement. */
  scrap: number;
  /** Améliorations, raquettes et balles achetées, avec leur niveau. */
  owned: Record<string, number>;
  paddle: string;
  ball: string;
  /** Bonus gagnés dans l'acte 1 et gardés pour l'acte 2. */
  kit: Kit;
  /** Dernier acte ouvert, de 1 à 4. */
  act: number;
  /** Familles fortes des victoires de l'acte 1, en attendant le portail. */
  marks: FamilyId[];
  /** Le portail a déjà été franchi. */
  crossed: boolean;
  descent: Descent | null;
  factory: Factory | null;
  /** L'atelier a été présenté. */
  toured: boolean;
  /** L'histoire est finie. */
  ended: boolean;
}

/** Victoires de l'acte 1 qui ouvrent le portail. */
export const PORTAL_WINS = 3;

const KEY = 'siede.save';
const EMPTY: SaveData = {
  version: 2, best: 0, bestTime: null, tales: {}, intro: false, wall: [], strikes: 0, wins: 0, runs: 0, muted: false, music: true, known: '', fragments: 0, places: [], run: null, scrap: 0, owned: {}, paddle: 'machoire', ball: 'os', kit: EMPTY_KIT,
  act: 1, marks: [], crossed: false, descent: null, factory: null, toured: false, ended: false,
};

function load(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const data = { ...EMPTY, ...(JSON.parse(raw) as Partial<SaveData>), version: 2 } as SaveData;
      // Une run d'une ancienne version ne connaît pas la carte : on garde la progression, pas la run.
      if (data.run?.version !== 11) data.run = null;
      // Les runs commencées avant les invitations continuent.
      if (data.run) data.run = { ...data.run, invited: data.run.invited ?? null, loot: data.run.loot ?? null, rolls: data.run.rolls ?? 0 };
      // Le campement n'existait pas encore : les runs passées lui rapportent leur ferraille.
      if (!('scrap' in JSON.parse(raw))) data.scrap = Math.min(80, data.runs * 6 + data.wins * 20);
      // Le mur n'existait pas encore : chaque victoire passée vaut un coup.
      if (!('strikes' in JSON.parse(raw))) data.strikes = Math.min(WALL.length, data.wins);
      // Les autres actes n'existaient pas encore : trois victoires passées ouvrent le portail tout de suite.
      const old = JSON.parse(raw) as Partial<SaveData>;
      if (old.act === undefined) data.act = data.wins >= PORTAL_WINS ? 2 : 1;
      if (old.toured === undefined) data.toured = Object.keys(data.owned).length > 0;
      // Mur ouvert sans avoir fini la lettre : la langue est acquise quand même.
      if (data.wall.length === WALL.length) data.known = SIGNS;
      // Les histoires ne gardaient d'abord que leur nombre de pas.
      data.tales = Object.fromEntries(Object.entries(data.tales).map(([id, t]) => [id, typeof t === 'number' ? Array<number>(t).fill(0) : t]));
      return data;
    }
  } catch {
    // Stockage indisponible (navigation privée) : on joue sans sauvegarde.
  }
  return { ...EMPTY, places: [], owned: {}, tales: {}, wall: [], marks: [] };
}

export const save: SaveData = load();

export function persist(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Même raison que ci-dessus.
  }
}

/** Équipement emporté à la prochaine run. */
export const currentGear = (): Gear => ({
  paddle: save.paddle, ball: save.ball,
  crafts: Object.fromEntries(CRAFTS.map((c) => [c.id, save.owned[c.id] ?? 0])),
  wall: [...save.wall],
});

/** Prix du prochain niveau, ou null si tout est acheté. */
export function craftCost(id: string): number | null {
  const costs = CRAFTS.find((c) => c.id === id)?.costs ?? [[...PADDLES, ...BALLS].find((g) => g.id === id)!.cost];
  return costs[save.owned[id] ?? 0] ?? null;
}

export const ownsGear = (g: GearItem): boolean => g.cost === 0 || (save.owned[g.id] ?? 0) > 0;

export function buy(id: string): boolean {
  const cost = craftCost(id);
  if (cost === null || save.scrap < cost) return false;
  save.scrap -= cost;
  save.owned[id] = (save.owned[id] ?? 0) + 1;
  persist();
  return true;
}

/** Un niveau réussi rapporte de la ferraille et des fragments, davantage si le lieu est nouveau. */
export function discover(run: RunState, placeId: string, kind: 'combat' | 'elite' | 'boss'): { fragments: number; scrap: number; isNew: boolean } {
  const isNew = !save.places.includes(placeId);
  if (isNew) save.places.push(placeId);
  const fragments = (isNew ? 3 : 1) + { combat: 0, elite: 1, boss: 5 }[kind];
  const scrap = scrapFor(run.chapter, kind);
  run.scrap += scrap;
  save.scrap += scrap;
  run.fragments += fragments;
  save.fragments += fragments;
  return { fragments, scrap, isNew };
}

/** Le livre d'images, dans la pièce derrière le mur, apprend tous les signes d'un coup. */
export function learnAll(): void {
  save.known += [...SIGNS].filter((s) => !save.known.includes(s)).join('');
  persist();
}

export function decipher(sign: string): boolean {
  const cost = signCost(save.known);
  if (save.fragments < cost || !SIGNS.includes(sign) || save.known.includes(sign)) return false;
  save.fragments -= cost;
  save.known += sign;
  persist();
  return true;
}

/** Combien de signes les fragments paient d'un coup, et à quel prix. */
export function bulk(): { count: number; cost: number } {
  let known = save.known;
  let cost = 0;
  let count = 0;
  while (known.length < SIGNS.length && cost + signCost(known) <= save.fragments) {
    cost += signCost(known);
    known += '?';
    count++;
  }
  return { count, cost };
}

/** Déchiffre autant de signes que possible, dans l'ordre donné. */
export function decipherAll(order: string): string {
  let done = '';
  for (const sign of order) if (!save.known.includes(sign) && decipher(sign)) done += sign;
  return done;
}

/** Retient pour toujours le choix fait avec un personnage. L'histoire avance d'un pas. */
export function rememberTale(key: string, index: number): void {
  const event = taleEvent(key);
  if (!event?.tale) return;
  const past = key.split('-')[1];
  const picked = taleById(event.tale).steps[past.length].choices.findIndex((c) => c.label === event.choices[index].label);
  save.tales[event.tale] = [...[...past].map(Number), picked];
}

export interface RunRecords {
  score: boolean;
  time: boolean;
}

/** Casse une brique du mur, pour toujours. */
export function strike(i: number): boolean {
  if (save.strikes <= 0 || !canStrike(save.wall, i)) return false;
  save.strikes--;
  save.wall.push(i);
  persist();
  return true;
}

/** Ouvre un acte. Vrai la première fois. */
export function openAct(act: number): boolean {
  if (save.act >= act) return false;
  save.act = act;
  persist();
  return true;
}

/** Clôt la run en cours et dit quels records tombent. */
export function endRun(run: RunState, won: boolean): RunRecords {
  const records: RunRecords = { score: run.score > save.best, time: won && (save.bestTime === null || run.time < save.bestTime) };
  save.best = Math.max(save.best, run.score);
  if (records.time) save.bestTime = run.time;
  save.runs++;
  if (won) save.wins++;
  if (won && save.wall.length + save.strikes < WALL.length) save.strikes++;
  save.run = null;
  persist();
  return records;
}

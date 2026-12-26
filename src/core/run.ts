import { MAX_LIVES, START_LIVES } from '../config';
import { CHAPTERS } from './chapters';
import { hasPerk } from './cipher';
import { EVENTS, canChoose, eventById, familiesOf, type Effect, type Outcome } from './events';
import { buildBoss, buildLevel, pickPlace, type LevelDef } from './levels';
import { MAP_ROWS, buildMap, type MapNode } from './map';
import { ALWAYS, DRAWN_FAMILIES, FAMILIES, type FamilyId } from './families';
import { Rng, deriveSeed } from './rng';
import { NO_GEAR, ballById, craftLevel, equip, paddleById, type Gear } from './meta';
import { TALES, taleDone, taleEvent, taleKey, type TaleProgress } from './tales';
import { levelScore, type LevelScore } from './score';
import { STYLE_AT } from './styles';
import type { Source } from './world';
import { RARITIES, UPGRADES, computeStats, drawOffers, type DrawOptions, familyCount, familyTier, isAvailable, isDuo, upgradeById, type Kind, type Owned, type Stats, type Upgrade } from './upgrades';

/** Récompense d'un combat, ou marché de la carte. */
export interface Shop {
  /** Pouvoirs après un combat, reliques après une élite ou au marché. null : déjà pris. */
  offers: (string | null)[];
  taken: number;
  rerolls: number;
  freeRerolls: number;
  /** Soins déjà achetés au marché. */
  heals: number;
  /** Gains versés à la fin du niveau, pour les afficher. */
  income: number;
}

export type Phase = 'map' | 'level' | 'reward' | 'market' | 'camp' | 'event';

/** État d'une run. Uniquement des données simples, pour pouvoir le sauvegarder tel quel. */
export interface RunState {
  version: 11;
  /** Chapitre en cours, à partir de 1. */
  chapter: number;
  gear: Gear;
  seed: number;
  /** Position sur la carte. La rangée vaut -1 avant le premier choix. */
  row: number;
  col: number;
  phase: Phase;
  /** Lieux déjà traversés, le dernier étant celui du combat en cours. */
  seen: string[];
  lives: number;
  /** Défibrillateurs : chacun relance un niveau perdu. */
  revives: number;
  score: number;
  coins: number;
  bricks: number;
  owned: Owned;
  shop: Shop | null;
  /** Rencontre en cours, puis toutes celles déjà faites. */
  event: string | null;
  met: string[];
  /** Fragments de langue gagnés pendant la run. */
  fragments: number;
  /** Lettres connues au départ : elles fixent les avantages de la run. */
  known: string;
  /** Ferraille gagnée pendant la run. */
  scrap: number;
  /** Familles présentes dans cette run. */
  families: FamilyId[];
  /** Butins de suite sans duo alors qu'un duo était possible. */
  duoDry: number;
  /** Dernier combat parfait : il paie une carte de plus. */
  aced: boolean;
  /** Famille invitée pour ce chapitre : elle vient plus souvent. */
  invited: FamilyId | null;
  /** Famille annoncée du combat en cours. */
  loot: FamilyId | null;
  /** Relances des familles annoncées, depuis la dernière étape. */
  rolls: number;
  /** La page des familles a été vue pour ce chapitre. */
  briefed: boolean;
  /** Histoires des personnages au départ de la run. */
  tales: TaleProgress;
  /** Pour le bilan : secondes de jeu, vies perdues, niveaux finis, dégâts par origine. */
  time: number;
  hurt: number;
  cleared: number;
  dealt: Partial<Record<Source, number>>;
}

/** Les familles fixes, celle de la balle, puis des familles au hasard. */
function drawFamilies(seed: number, gear: Gear): FamilyId[] {
  const rng = new Rng(deriveSeed(seed, 0, 'families'));
  const own = ballById(gear.ball).family;
  const out = [...ALWAYS];
  const free = (Object.keys(FAMILIES) as FamilyId[]).filter((f) => f !== 'maudit' && !out.includes(f));
  while (out.length < ALWAYS.length + DRAWN_FAMILIES && free.length > 0) {
    const next = own && free.includes(own) ? own : rng.pick(free);
    free.splice(free.indexOf(next), 1);
    out.push(next);
  }
  return out;
}

/** Les Maudites se glissent dans toutes les runs. */
export const inRun = (run: RunState, family: FamilyId): boolean => family === 'maudit' || run.families.includes(family);

/** Tirage limité aux familles de la run. */
const offers = (run: RunState, kind: Kind, rng: Rng, o: DrawOptions = {}): string[] =>
  drawOffers(run.owned, kind, rng, { like: likes(run), ...o, fits: (u) => u.families.every((f) => inRun(run, f)) && (o.fits?.(u) ?? true) });

export function newRun(seed: number, known = '', gear: Gear = NO_GEAR, tales: TaleProgress = {}): RunState {
  const friend = (id: string) => (taleDone(tales, id) ? 1 : 0);
  const run: RunState = {
    version: 11, chapter: 1, gear, seed, row: -1, col: 0, phase: 'map', seen: [],
    lives: Math.min(MAX_LIVES, START_LIVES + (hasPerk(known, 14) ? 1 : 0) + craftLevel(gear, 'souffle') + (paddleById(gear.paddle).lives ?? 0)),
    revives: 1 + (hasPerk(known, 7) ? 1 : 0) + (hasPerk(known, 17) ? 1 : 0) + friend('lueur'),
    score: 0, coins: (hasPerk(known, 9) ? 30 : 0) + 20 * friend('ilo') + 15 * craftLevel(gear, 'bourse'), bricks: 0, owned: {}, shop: null, event: null, met: [], fragments: 0, known, scrap: 0,
    families: drawFamilies(seed, gear), duoDry: 0, aced: false, invited: null, loot: null, rolls: 0, briefed: false, tales: { ...tales }, time: 0, hurt: 0, cleared: 0, dealt: {},
  };
  const gifts = (hasPerk(known, 20) ? 1 : 0) + craftLevel(gear, 'lecon') + friend('suie');
  const rng = new Rng(deriveSeed(seed, 0, 'gift'));
  for (let i = 0; i < gifts; i++) grant(run, offers(run, 'pouvoir', rng, { count: 1 })[0]);
  if (hasPerk(known, 36)) grant(run, offers(run, 'relique', rng, { count: 1 })[0]);
  return run;
}

/** Pouvoirs que la raquette et la balle de départ imitent. */
const likes = (run: RunState): string[] => [paddleById(run.gear.paddle), ballById(run.gear.ball)].flatMap((g) => g.like ?? []);

/** Toutes les valeurs de jeu de la run : pouvoirs, reliques, équipement. */
export const statsOf = (run: RunState): Stats => equip(computeStats(run.owned), run.gear);

/** Les trois familles les plus avancées de la run, parmi celles dont on connaît la façon de jouer. */
export const bestFamilies = (run: RunState): FamilyId[] => (Object.keys(FAMILIES) as FamilyId[])
  .map((id) => ({ id, n: familyCount(run.owned, id) })).filter((f) => f.n >= STYLE_AT).sort((a, b) => b.n - a.n).slice(0, 3).map((f) => f.id);

/** Plafond de vies. Le coeur de rouille l'abaisse, sauf si toute la famille maudite est réunie. */
export const maxLives = (run: RunState): number => (run.owned['m-rouille'] && familyTier(run.owned, 'maudit') < 4 ? 2 : MAX_LIVES);

/** Ajoute un pouvoir ou une relique, avec ses effets immédiats. */
function grant(run: RunState, id: string): void {
  run.owned[id] = (run.owned[id] ?? 0) + 1;
  if (id === 'coeur') {
    run.lives++;
    run.revives++;
  }
  if (id === 'm-sang') run.lives = Math.max(1, run.lives - 1);
  if (id === 'm-rouille') run.revives += 2;
  run.lives = Math.min(maxLives(run), run.lives);
}

const isFight = (node: MapNode): boolean => node.kind === 'combat' || node.kind === 'elite';

/** Une famille invitée, ou servie par un talisman, revient d'autant plus souvent sur la carte. */
export const INVITED = 3;

/**
 * Famille du butin d'un combat. Deux étapes d'une même rangée n'ont jamais la même.
 * Au départ d'un chapitre, la famille invitée attend toujours derrière une des étapes.
 */
export function lootFamily(run: RunState, node: MapNode): FamilyId | null {
  if (!isFight(node)) return null;
  // Sur place, c'est celle qui était annoncée, même si un talisman a changé les chances depuis.
  if (run.loot && node.row === run.row && node.col === run.col) return run.loot;
  const row = mapOf(run)[node.row].filter(isFight);
  const weight = (f: FamilyId) => (f === run.invited ? INVITED : 1) * (run.owned[`t-${f}`] ? INVITED : 1);
  let shown: FamilyId[] = [];
  // Chaque relance écarte les familles qu'elle remplace.
  for (let roll = 0; roll <= (node.row === run.row + 1 ? run.rolls : 0); roll++) {
    const rng = new Rng(deriveSeed(seedOf(run), node.row, `loot-${roll}`));
    const fresh = run.families.filter((f) => !shown.includes(f));
    const pool = fresh.length >= row.length ? fresh : [...run.families];
    const drawn = row.map(() => {
      const f = rng.weighted(pool, weight);
      pool.splice(pool.indexOf(f), 1);
      return f;
    });
    if (node.row === 0 && roll === 0 && run.invited && !drawn.includes(run.invited)) drawn[Math.floor(rng.next() * drawn.length)] = run.invited;
    shown = drawn;
  }
  return shown[row.findIndex((n) => n.col === node.col)];
}

/** Ce que la carte montre : la famille des étapes à portée, jamais celle d'après. */
export const announced = (run: RunState, node: MapNode): FamilyId | null => (choices(run).includes(node) ? lootFamily(run, node) : null);

/** Relancer les familles annoncées coûte de plus en plus cher, jusqu'à l'étape suivante. */
export const rollPrice = (run: RunState): number => cost(run, 5 * (run.rolls + 1));

/** Remplace les familles des étapes à portée. */
export function rollRoads(run: RunState): boolean {
  if (run.phase !== 'map' || !choices(run).some(isFight) || run.coins < rollPrice(run)) return false;
  run.coins -= rollPrice(run);
  run.rolls++;
  return true;
}

// --- Carte ------------------------------------------------------------------

/** Chaque chapitre a sa propre graine. */
export const seedOf = (run: RunState): number => (run.chapter === 1 ? run.seed : deriveSeed(run.seed, run.chapter, 'chapter'));

export const mapOf = (run: RunState): MapNode[][] => buildMap(seedOf(run), run.chapter);

export const currentNode = (run: RunState): MapNode | undefined => mapOf(run)[run.row]?.find((n) => n.col === run.col);

/** Étapes accessibles depuis la position actuelle. */
export function choices(run: RunState): MapNode[] {
  const next = mapOf(run)[run.row + 1] ?? [];
  return run.row < 0 ? next : next.filter((n) => currentNode(run)!.next.includes(n.col));
}

const metInRun = (run: RunState, tale: string): boolean => run.met.some((id) => id.startsWith(`${tale}-`));

/**
 * Qui attend à cette étape. Chacun n'est vu qu'une fois par run.
 * null quand il n'y a plus personne : l'étape devient un signal inconnu.
 */
export function friendAt(run: RunState, node: MapNode): string | null {
  if (node.kind !== 'friend') return null;
  // Sur place, c'est celui que l'on vient de voir.
  if (node.row === run.row && node.col === run.col) return taleEvent(run.met.at(-1) ?? '')?.tale ?? null;
  const open = TALES.filter((t) => !taleDone(run.tales, t.id));
  const start = deriveSeed(run.seed, run.chapter * 10 + node.row, `friend${node.col}`) % Math.max(1, open.length);
  const order = open.map((_, i) => open[(start + i) % open.length].id);
  return order.find((id) => node.row < run.row || !metInRun(run, id)) ?? null;
}

/** Ce qu'une étape montre sur la carte. */
export const kindAt = (run: RunState, node: MapNode): MapNode['kind'] => (node.kind === 'friend' && !friendAt(run, node) ? 'event' : node.kind);

/** Avance sur la carte. Renvoie false si l'étape n'est pas accessible. */
export function enterNode(run: RunState, node: MapNode): boolean {
  if (run.phase !== 'map' || !choices(run).includes(node)) return false;
  const friend = friendAt(run, node);
  run.loot = lootFamily(run, node);
  run.rolls = 0;
  run.row = node.row;
  run.col = node.col;
  if (node.kind === 'market') {
    run.phase = 'market';
    openShop(run);
  } else if (node.kind === 'camp') {
    run.phase = 'camp';
  } else if (friend) {
    run.phase = 'event';
    run.event = taleKey(run.tales, friend);
    run.met.push(run.event);
  } else if (node.kind === 'event' || node.kind === 'friend') {
    run.phase = 'event';
    const rng = new Rng(deriveSeed(seedOf(run), run.row, `event${run.col}`));
    const near = EVENTS.filter((e) => familiesOf(e).every((f) => inRun(run, f)));
    const fresh = near.filter((e) => !run.met.includes(e.id));
    run.event = rng.weighted(fresh.length > 0 ? fresh : near, (e) => (e.character || e.cryptic ? 2 : 1)).id;
    run.met.push(run.event);
  } else {
    run.phase = 'level';
    if (node.kind !== 'boss') run.seen.push(pickPlace(run.chapter, seedOf(run), node.row, node.col, run.seen));
  }
  return true;
}

export const isBoss = (run: RunState): boolean => run.row === MAP_ROWS - 1;
/** Le dernier boss : le battre gagne la partie. */
export const isFinal = (run: RunState): boolean => isBoss(run) && run.chapter === CHAPTERS.length;

export function currentLevel(run: RunState): LevelDef {
  if (isBoss(run)) return buildBoss(run.chapter);
  return buildLevel(seedOf(run), run.row, run.col, run.seen[run.seen.length - 1], currentNode(run)!.elite);
}

/** Niveau que cache une étape à portée, pour aider à choisir sa route. */
export function preview(run: RunState, node: MapNode): LevelDef | null {
  if (node.kind === 'boss') return buildBoss(run.chapter);
  if ((node.kind !== 'combat' && node.kind !== 'elite') || !choices(run).includes(node)) return null;
  return buildLevel(seedOf(run), node.row, node.col, pickPlace(run.chapter, seedOf(run), node.row, node.col, run.seen), node.elite);
}

/** Plus de vies : un défibrillateur remet le joueur au début du niveau. */
export function revive(run: RunState): boolean {
  if (run.phase !== 'level' || run.lives > 0 || run.revives <= 0) return false;
  run.revives--;
  run.lives = Math.min(maxLives(run), START_LIVES);
  return true;
}

/** Repos offert entre deux chapitres. */
export const REST = { lives: 1, revives: 1 };

/** Quitte l'étal ou le refuge et revient à la carte. Après un boss, c'est celle du chapitre suivant. */
export function backToMap(run: RunState): void {
  if (isBoss(run) && !isFinal(run) && run.phase === 'reward') {
    run.chapter++;
    run.row = -1;
    run.col = 0;
    // Nouveau chapitre : on peut inviter une autre famille.
    run.briefed = false;
    run.lives = Math.min(maxLives(run), run.lives + REST.lives);
    run.revives += REST.revives;
  }
  run.shop = null;
  run.event = null;
  run.phase = 'map';
}

// --- Étal -------------------------------------------------------------------

function draw(run: RunState, rerolls: number): string[] {
  const rng = new Rng(deriveSeed(seedOf(run), run.row, `offers${run.col}-${rerolls}`));
  // Les raretés viennent plus tard, et surtout des élites.
  const luck = (run.row + (run.chapter - 1) * 4) * 0.15 + 0.4 * craftLevel(run.gear, 'flair');
  if (run.phase === 'market') return offers(run, 'relique', rng, { luck: luck + 0.3 });
  if (isBoss(run)) {
    // Un boss paie franchement : jamais de relique maudite.
    const fits = (u: Upgrade) => u.families[0] !== 'maudit' && (u.rarity === 'epique' || u.rarity === 'mythe');
    const best = offers(run, 'relique', rng, { luck, fits });
    // S'il n'en reste pas trois, les reliques rares complètent.
    return [...best, ...offers(run, 'relique', rng, { luck, count: 3 - best.length, fits: (u) => !best.includes(u.id) })];
  }
  const node = currentNode(run)!;
  const elite = node.kind === 'elite';
  const kind: Kind = elite ? 'relique' : 'pouvoir';
  const count = !elite && (run.aced || hasPerk(run.known, 26)) ? 4 : 3;
  // Deux cartes viennent de la famille annoncée sur la carte, la dernière est libre.
  const family = lootFamily(run, node);
  const cards = offers(run, kind, rng, { count: 2, luck: elite ? luck + 1 : luck, fits: (u) => !isDuo(u) && u.families[0] === family });
  cards.push(...offers(run, kind, rng, { count: count - cards.length, luck: elite ? luck + 1 : luck, fits: (u) => !cards.includes(u.id) }));
  const put = (id: string | undefined, at: number) => {
    if (id && !cards.includes(id)) cards[at] = id;
  };
  // Une relique maudite se glisse parfois parmi les pouvoirs, plus souvent quand on en porte déjà.
  const curses = familyCount(run.owned, 'maudit');
  if (!elite && run.row > 0 && rng.chance(Math.min(0.5, 0.1 + 0.08 * curses))) {
    put(offers(run, 'relique', rng, { count: 1, fits: (u) => u.families[0] === 'maudit' })[0], cards.length - 1);
  }
  put(missingPiece(run, rng), 0);
  // Un duo possible sort une fois sur deux, et toujours au butin suivant.
  if (!elite && !cards.some((id) => isDuo(upgradeById(id))) && (run.duoDry > 0 || rng.chance(0.5))) {
    put(offers(run, 'pouvoir', rng, { count: 1, fits: isDuo })[0], 1);
  }
  return cards;
}

/** Nombre d'objets à partir duquel une famille fait venir à coup sûr ce qui lui manque. */
export const CALLING = 4;

/**
 * La famille la plus avancée appelle ses pièces manquantes : à partir de quatre objets, une carte de chaque butin
 * en est une, pouvoir ou relique. On ne cherche plus les derniers objets pendant toute la run.
 */
function missingPiece(run: RunState, rng: Rng): string | undefined {
  const lead = run.families.filter((f) => familyCount(run.owned, f) >= CALLING && familyTier(run.owned, f) < 4)
    .sort((a, b) => familyCount(run.owned, b) - familyCount(run.owned, a));
  for (const f of lead) {
    const fits = (u: Upgrade) => !isDuo(u) && u.families[0] === f && !run.owned[u.id];
    const all = [...offers(run, 'pouvoir', rng, { count: 9, fits }), ...offers(run, 'relique', rng, { count: 9, fits })];
    if (all.length > 0) return rng.pick(all);
  }
  return undefined;
}

/** Un combat parfait : fini à temps, sans perdre de vie. */
export const ACE_TIME = 60;

/** Fin d'un combat gagné : le temps et les vies deviennent des points. */
export function scoreLevel(run: RunState, seconds: number, dealt: Record<Source, number>, hurt = 0): LevelScore {
  run.aced = hurt === 0 && seconds < ACE_TIME;
  const kind = isBoss(run) ? 'boss' : currentNode(run)?.kind === 'elite' ? 'elite' : 'combat';
  const won = levelScore(kind, run.chapter, seconds, run.lives);
  run.score += won.total;
  run.cleared++;
  recordFight(run, seconds, dealt);
  return won;
}

/** Ajoute un combat, gagné ou perdu, au bilan de la run. */
export function recordFight(run: RunState, seconds: number, dealt: Record<Source, number>): void {
  run.time += seconds;
  for (const [source, n] of Object.entries(dealt) as [Source, number][]) run.dealt[source] = (run.dealt[source] ?? 0) + n;
}

export const ELITE_COINS = 25;
export const BOSS_COINS = 40;

/** Ouvre l'étal : récompense d'un combat réussi, avec ses revenus, ou marché. */
export function openShop(run: RunState): Shop {
  if (run.shop) return run.shop;
  const n = (id: string) => run.owned[id] ?? 0;
  const market = run.phase === 'market';
  const elite = currentNode(run)?.kind === 'elite';
  let income = 0;
  if (!market) {
    income = Math.min(40, Math.floor(run.coins * 0.3)) * n('tirelire') + 20 * n('pointeuse') + (familyTier(run.owned, 'comptoir') >= 1 ? 10 : 0) + (elite ? ELITE_COINS : isBoss(run) ? BOSS_COINS : 0);
    run.phase = 'reward';
  }
  run.coins += income;
  const cards = draw(run, 0);
  // Tant qu'un duo possible se fait attendre, le butin suivant le garantit.
  if (!market && !elite && !isBoss(run)) {
    const open = UPGRADES.some((u) => isDuo(u) && u.families.every((f) => inRun(run, f)) && isAvailable(u, run.owned));
    run.duoDry = open && !cards.some((id) => isDuo(upgradeById(id))) ? run.duoDry + 1 : 0;
  }
  run.shop = {
    offers: cards, taken: 0, rerolls: 0, heals: 0, income,
    freeRerolls: n('fidelite') + (taleDone(run.tales, 'rouage') ? 1 : 0) + (familyTier(run.owned, 'comptoir') >= 2 ? 1 : 0) + (hasPerk(run.known, 4) ? 1 : 0),
  };
  return run.shop;
}

/** Les prix montent de moitié à chaque chapitre. La poignée de main les baisse. */
const cost = (run: RunState, price: number): number => Math.round(price * (1 + 0.5 * (run.chapter - 1)) * (run.owned.troc ? 0.7 : 1) * (familyTier(run.owned, 'comptoir') >= 3 ? 0.5 : 1));

/** Un pouvoir ou une relique est offert après un combat. Au marché, le prix dépend de la rareté. */
export const priceOf = (run: RunState, id: string): number =>
  (run.phase === 'market' ? cost(run, RARITIES[upgradeById(id).rarity].price) : 0);

/** Le marché soigne aussi, de plus en plus cher. */
export const healPrice = (run: RunState, shop: Shop): number => cost(run, 20 + 15 * shop.heals);

/** La soif de l'or ferme l'infirmerie du marché. */
export const canHeal = (run: RunState): boolean => !run.owned['m-soif'] || familyTier(run.owned, 'maudit') === 4;

export function heal(run: RunState): boolean {
  const shop = run.shop;
  if (!shop || run.phase !== 'market' || !canHeal(run) || run.lives >= maxLives(run) || run.coins < healPrice(run, shop)) return false;
  run.coins -= healPrice(run, shop);
  shop.heals++;
  run.lives++;
  return true;
}

/** Les relances se paient partout, une fois les gratuites utilisées. */
export const rerollPrice = (shop: Shop): number => (shop.rerolls < shop.freeRerolls ? 0 : 8 * (1 + shop.rerolls - shop.freeRerolls));
/** Plus rien à prendre : le butin est épuisé, ou l'étal vide. */
export const isDone = (run: RunState, shop: Shop): boolean =>
  (run.phase === 'reward' && shop.taken > 0) || shop.offers.every((id) => id === null);
/** On ne part pas en oubliant ce qui est offert. */
export const canLeave = (run: RunState, shop: Shop): boolean => run.phase === 'market' || isDone(run, shop);

export function take(run: RunState, index: number): boolean {
  const shop = run.shop;
  const id = shop?.offers[index];
  if (!shop || !id || (run.phase === 'reward' && isDone(run, shop))) return false;
  const price = priceOf(run, id);
  if (run.coins < price || !isAvailable(upgradeById(id), run.owned, likes(run))) return false;
  run.coins -= price;
  grant(run, id);
  shop.offers[index] = null;
  shop.taken++;
  return true;
}

export function reroll(run: RunState): boolean {
  const shop = run.shop;
  if (!shop || (run.phase === 'reward' && isDone(run, shop)) || run.coins < rerollPrice(shop)) return false;
  run.coins -= rerollPrice(shop);
  shop.rerolls++;
  shop.offers = draw(run, shop.rerolls);
  return true;
}

// --- Refuge -----------------------------------------------------------------

export type CampChoice = 'rest' | 'tinker' | 'dig';
export const DIG = { coins: 30, fragments: 2 };

/** Pouvoir que le bricolage améliorerait, connue d'avance. */
export function tinkerTarget(run: RunState): string | null {
  const pool = UPGRADES.filter((u) => u.kind === 'pouvoir' && run.owned[u.id] && run.owned[u.id] < u.max);
  return pool.length > 0 ? new Rng(deriveSeed(seedOf(run), run.row, `tinker${run.col}`)).pick(pool).id : null;
}

export function camp(run: RunState, choice: CampChoice): boolean {
  if (run.phase !== 'camp') return false;
  if (choice === 'rest') {
    if (run.lives >= maxLives(run)) return false;
    run.lives++;
  } else if (choice === 'tinker') {
    const id = tinkerTarget(run);
    if (!id) return false;
    run.owned[id]++;
  } else {
    run.coins += DIG.coins;
    run.fragments += DIG.fragments;
  }
  backToMap(run);
  return true;
}

// --- Rencontres -------------------------------------------------------------

/** Ce qui a vraiment changé, pour l'afficher. */
export interface EventResult {
  text: string;
  coins: number;
  lives: number;
  revives: number;
  fragments: number;
  gained: string[];
  improved: string[];
  lost: string[];
}

export function chooseEvent(run: RunState, index: number): EventResult | null {
  if (run.phase !== 'event' || !run.event) return null;
  const choice = eventById(run.event).choices[index];
  if (!choice || !canChoose(run, choice)) return null;
  const rng = new Rng(deriveSeed(seedOf(run), run.row, `outcome${run.col}-${index}`));
  const o: Outcome = rng.weighted(choice.outcomes, (x) => x.weight);

  const before = { coins: run.coins, lives: run.lives };
  run.coins = Math.max(0, run.coins + (o.coins ?? 0));
  // Une rencontre blesse, mais ne tue jamais.
  run.lives = Math.max(1, Math.min(maxLives(run), run.lives + (o.lives ?? 0)));
  run.revives += o.revives ?? 0;
  run.fragments += o.fragments ?? 0;

  const lost: string[] = [];
  const gained: string[] = [];
  const improved: string[] = [];
  const mine = () => Object.keys(run.owned).filter((id) => upgradeById(id).kind === 'pouvoir');
  for (let i = 0; i < (o.lose ?? 0) && mine().length > 0; i++) {
    const id = rng.pick(mine());
    if (--run.owned[id] === 0) delete run.owned[id];
    lost.push(id);
  }
  const gain = (kind: Kind, from: Effect['from']) => {
    // On ne rend pas ce qu'on vient de prendre. Une famille épuisée laisse la place aux autres.
    const wanted = (u: Upgrade) => !from || (typeof from === 'string' ? u.families.includes(from) : from.includes(u.id));
    const fits = (u: Upgrade) => !lost.includes(u.id) && wanted(u);
    // Un cadeau précis peut venir d'une famille absente de la run.
    const options = { count: 1, luck: 0.8 };
    const [id] = [
      ...(from ? drawOffers(run.owned, kind, rng, { ...options, like: likes(run), fits }) : []),
      ...offers(run, kind, rng, { ...options, fits: (u) => !lost.includes(u.id) }),
    ];
    if (!id) return;
    const known = run.owned[id] > 0;
    grant(run, id);
    (known ? improved : gained).push(id);
  };
  for (let i = 0; i < (o.powers ?? 0); i++) gain('pouvoir', o.from);
  for (let i = 0; i < (o.relics ?? 0); i++) gain('relique', o.from);
  if (o.talisman) {
    if (run.owned[`t-${o.talisman}`]) gain('pouvoir', o.talisman);
    else gain('relique', [`t-${o.talisman}`]);
  }
  for (let i = 0; i < (o.improve ?? 0); i++) {
    const pool = mine().filter((id) => run.owned[id] < upgradeById(id).max && !improved.includes(id));
    if (pool.length === 0) break;
    const id = rng.pick(pool);
    run.owned[id]++;
    improved.push(id);
  }
  backToMap(run);
  return {
    text: o.text, coins: run.coins - before.coins, lives: run.lives - before.lives,
    revives: o.revives ?? 0, fragments: o.fragments ?? 0, gained, improved, lost,
  };
}

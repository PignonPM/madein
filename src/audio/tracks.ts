import { save } from '../core/save';
import { audioContext } from './sfx';

/**
 * Musiques enregistrées, en boucle, une seule à la fois. Chaque fichier déborde d'une demi-seconde de part et d'autre
 * de sa boucle : le raccord tombe ainsi au milieu d'un passage identique, quel que soit le décodeur.
 * Les introductions presque muettes sont coupées.
 */
export interface Track {
  title: string;
  author: string;
  /** Page d'origine, à citer avec la licence. */
  url: string;
  licence: string;
  /** Moment du jeu, affiché dans les crédits. */
  use: string;
  /** Fichiers de public/music, avec la durée exacte de leur boucle en secondes. */
  files: Record<string, number>;
}

export const TRACKS: readonly Track[] = [
  {
    title: 'Life of the Tribe', author: 'Alexandr Zhelanov', url: 'https://opengameart.org/content/tribal-music', licence: 'CC BY 4.0', use: 'Combats, chapitre 1',
    files: { tribu: 168 },
  },
  {
    title: 'Exotic Drums', author: 'Scribe', url: 'https://opengameart.org/content/exotic-drums', licence: 'CC BY 3.0', use: 'Combats, chapitre 2',
    files: { tambours: 44 },
  },
  {
    title: 'Krakatoa', author: 'Kistol', url: 'https://opengameart.org/content/krakatoa', licence: 'CC0', use: 'Combats, chapitre 3',
    files: { krakatoa: 72 },
  },
  {
    title: 'Apocalyptic Loops E, G', author: 'RUOK', url: 'https://ruok2000.itch.io/', licence: 'CC BY 4.0', use: 'Rencontres, histoire',
    files: { 'ruok-e-court': 48, 'ruok-g': 95.9999 },
  },
  {
    title: 'Desert Wasteland', author: 'tcarisland', url: 'https://opengameart.org/content/desert-wasteland', licence: 'CC BY 4.0', use: 'Menu, carte, campement',
    files: { desert: 103.1391 },
  },
];

/** Quel morceau pour quel moment. */
export const MUSIC = { road: 'desert', meeting: 'ruok-g', story: 'ruok-e-court', fights: ['tribu', 'tambours', 'krakatoa'] } as const;

/** Un morceau reprend là où on l'a quitté. La première fois, il part d'ici, en secondes, si son début est trop calme. */
const positions = new Map<string, number>([['desert', 37.5]]);

const LENGTHS: Record<string, number> = Object.assign({}, ...TRACKS.map((t) => t.files));
const VOLUME = 0.4;
const FADE = 0.4;
const EDGE = 0.5;

let wanted: string | null = null;
let playing: { id: string; source: AudioBufferSourceNode; gain: GainNode; since: number } | null = null;
const buffers = new Map<string, AudioBuffer>();
const loading = new Set<string>();
const failed = new Set<string>();

/** Demande un morceau, ou le silence. Il part dès que le son est permis et le fichier arrivé. */
export function playTrack(id: string | null): void {
  wanted = id;
  updateTracks();
}

/** Vrai si ce morceau ne viendra pas : le jeu ouvert depuis un simple fichier, par exemple. */
export const trackFailed = (id: string): boolean => failed.has(id);

/** Aligne ce qu'on entend sur ce qui est demandé. À appeler à chaque image. */
export function updateTracks(): void {
  const ctx = audioContext();
  if (!ctx || ctx.state !== 'running') return;
  const target = save.muted || !save.music ? null : wanted;
  if (target !== null && !buffers.has(target)) void load(ctx, target);
  // Le morceau d'avant tient jusqu'à l'arrivée du suivant : pas de blanc pendant le chargement.
  const waiting = target !== null && !buffers.has(target) && !failed.has(target);
  if (playing && playing.id !== target && !waiting) {
    const { id, source, gain, since } = playing;
    positions.set(id, (ctx.currentTime - since) % LENGTHS[id]);
    gain.gain.cancelScheduledValues(ctx.currentTime);
    gain.gain.setTargetAtTime(0, ctx.currentTime, FADE / 2);
    source.stop(ctx.currentTime + FADE * 3);
    playing = null;
  }
  const buffer = target === null ? undefined : buffers.get(target);
  if (target === null || playing || !buffer) return;
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = EDGE / 2;
  source.loopEnd = EDGE / 2 + LENGTHS[target];
  gain.gain.setValueAtTime(0, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(VOLUME, ctx.currentTime + FADE);
  source.connect(gain).connect(ctx.destination);
  // Le fichier commence EDGE avant sa boucle.
  const from = positions.get(target) ?? 0;
  source.start(0, EDGE + from);
  playing = { id: target, source, gain, since: ctx.currentTime - from };
}

async function load(ctx: AudioContext, id: string): Promise<void> {
  if (loading.has(id) || failed.has(id)) return;
  loading.add(id);
  try {
    const answer = await fetch(`music/${id}.mp3`);
    if (!answer.ok) throw new Error(String(answer.status));
    const buffer = await ctx.decodeAudioData(await answer.arrayBuffer());
    // Un morceau décodé pèse une vingtaine de Mo : on n'en garde que deux.
    for (const old of buffers.keys()) if (buffers.size > 1 && old !== playing?.id) buffers.delete(old);
    buffers.set(id, buffer);
  } catch {
    // Fichier absent ou illisible : le jeu continue sans ce morceau.
    failed.add(id);
  } finally {
    loading.delete(id);
  }
}

import { save } from '../core/save';

/** Bruitages rétro synthétisés à la volée : aucun fichier son à charger. */
let ctx: AudioContext | null = null;
let master: GainNode | null = null;

/** À appeler depuis un geste du joueur : les navigateurs bloquent le son avant. */
export function unlockAudio(): void {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
  } catch {
    // Pas de son disponible : le jeu continue en silence.
  }
}

// Une page cachée se tait. Au retour, le son reprend, au plus tard au prochain geste.
document.addEventListener('visibilitychange', () => {
  if (!ctx) return;
  void (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {});
});

function tone(from: number, to: number, time: number, type: OscillatorType = 'square', gain = 1, delay = 0): void {
  if (!ctx || !master || save.muted || ctx.state !== 'running') return;
  const t = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + time);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + time);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + time);
}

function noise(time: number, gain = 1, delay = 0): void {
  if (!ctx || !master || save.muted || ctx.state !== 'running') return;
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * time), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
  const src = ctx.createBufferSource();
  const g = ctx.createGain();
  src.buffer = buffer;
  g.gain.value = gain;
  src.connect(g).connect(master);
  src.start(ctx.currentTime + delay);
}

/** Sortie son partagée avec la musique, ou null avant le premier geste. */
export const audioContext = (): AudioContext | null => ctx;

/** Heure de la carte son, ou null si le son n'est pas encore permis. */
export const audioTime = (): number | null => (ctx && ctx.state === 'running' ? ctx.currentTime : null);
/** Voix de la musique : une note tenue, une grosse caisse ou une cymbale. */
export const note = (freq: number, time: number, type: OscillatorType, gain: number, delay: number): void => tone(freq, freq, time, type, gain, delay);
export const drum = (kick: boolean, gain: number, delay: number): void => (kick ? tone(130, 42, 0.12, 'sine', gain * 1.6, delay) : noise(0.04, gain, delay));

/** Gamme de cinq notes : une série de casses monte toujours juste. */
const LADDER = [0, 3, 5, 7, 10];
const rung = (n: number): number => 294 * 2 ** (Math.floor(n / LADDER.length) + LADDER[n % LADDER.length] / 12);

/** Un même bruitage ne se rejoue pas avant ce délai : à 40 balles, tout se couvrirait. */
const GAP_MS = 45;
const lastPlayed = new Map<string, number>();

const sounds = {
  paddle: () => tone(210, 320, 0.08),
  swing: () => tone(520, 260, 0.05, 'triangle', 0.35),
  smash: () => {
    tone(180, 640, 0.12);
    tone(900, 1400, 0.09, 'triangle', 0.8);
  },
  wall: () => tone(150, 130, 0.04, 'square', 0.4),
  hit: () => tone(300, 220, 0.06, 'square', 0.7),
  clang: () => tone(1100, 900, 0.07, 'triangle', 0.9),
  /** La note monte avec la série de briques cassées. */
  break: (combo: number) => { const f = rung(Math.min(Math.max(0, combo - 1), 14)); tone(f, f * 0.98, 0.11, 'square', 0.75); },
  /** Le multiplicateur monte d'un cran. */
  streak: (level: number) => [0, 2, 4].forEach((d, i) => tone(rung(Math.min(level + d, 14)), rung(Math.min(level + d, 14)), 0.07, 'triangle', 0.9, i * 0.045)),
  /** Dernière brique : une chute grave sous le ralenti. */
  last: () => { tone(98, 30, 0.5, 'sine', 2); noise(0.3, 1); },
  blast: () => { noise(0.35, 1.6); tone(120, 40, 0.3, 'sawtooth', 0.9); },
  arc: () => tone(1500, 200, 0.12, 'sawtooth', 0.6),
  shoot: () => tone(900, 400, 0.05, 'square', 0.35),
  power: () => [523, 659, 784].forEach((f, i) => tone(f, f, 0.09, 'square', 0.8, i * 0.06)),
  wave: () => { tone(140, 70, 0.22, 'sine', 1.4); tone(280, 140, 0.12, 'triangle', 0.5); },
  spit: () => noise(0.12, 0.5),
  jam: () => tone(180, 90, 0.25, 'sawtooth', 0.8),
  repair: () => { tone(600, 900, 0.08, 'triangle', 0.7); tone(900, 1300, 0.08, 'triangle', 0.7, 0.08); },
  lose: () => tone(300, 60, 0.6, 'sawtooth', 1),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.16, 'square', 0.9, i * 0.1)),
  coin: () => { tone(990, 990, 0.05, 'square', 0.4); tone(1320, 1320, 0.09, 'square', 0.4, 0.05); },
  spore: () => tone(180, 420, 0.09, 'triangle', 0.6),
  nuke: () => { noise(0.9, 2.2); tone(90, 25, 0.9, 'sawtooth', 1.2); },
  beam: () => { noise(0.4, 1.8); tone(1400, 90, 0.4, 'sawtooth', 1); },
  phase: () => { tone(110, 45, 0.8, 'sawtooth', 1.2); noise(0.6, 1.2); },
  overheat: () => [220, 330, 220, 330].forEach((f, i) => tone(f, f, 0.1, 'sawtooth', 0.6, i * 0.1)),
  freeze: () => { tone(880, 110, 0.5, 'triangle', 1); tone(660, 82, 0.6, 'triangle', 0.6, 0.05); },
  haste: () => tone(300, 1200, 0.25, 'triangle', 0.8),
  select: () => tone(440, 880, 0.1, 'square', 0.7),
};

/** Même liste de bruitages, avec un délai minimal entre deux lectures du même son. */
export const sfx = Object.fromEntries(
  Object.entries(sounds).map(([name, play]) => [
    name,
    (arg = 0) => {
      const now = performance.now();
      if (now - (lastPlayed.get(name) ?? -Infinity) < GAP_MS) return;
      lastPlayed.set(name, now);
      play(arg);
    },
  ]),
) as Record<keyof typeof sounds, (arg?: number) => void>;

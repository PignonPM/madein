import { save } from '../core/save';
import { drum, note } from './sfx';

/**
 * Musique générée pas à pas, sur seize temps par mesure. L'intensité, de 0 à 3, ajoute des voix
 * et accélère le tempo. Elle avance avec la boucle du niveau : en pause, elle se tait.
 */
interface Song {
  /** Fréquence de la note grave de référence. */
  root: number;
  tempo: number;
  /** Basse : demi-tons par mesure, sur quatre mesures. */
  chords: readonly [number, number, number, number];
  scale: readonly number[];
  arp: string;
  lead: string;
}

/** Dans un motif, un chiffre est un degré de la gamme et un point un silence. */
const SONGS: readonly Song[] = [
  { root: 73.4, tempo: 100, chords: [0, 0, -4, -2], scale: [0, 3, 5, 7, 10], arp: '0.2.3.2.0.2.4.3.', lead: '4...3.2...0.....' },
  { root: 82.4, tempo: 96, chords: [0, 1, 0, -4], scale: [0, 1, 5, 7, 8], arp: '0..2..3..2..4.3.', lead: '..4...3...1...0.' },
  { root: 65.4, tempo: 108, chords: [0, -4, 3, -1], scale: [0, 2, 3, 7, 8], arp: '0240.24.0340.34.', lead: '4..3..2.4..3..1.' },
];
const BASS = 'x..x..x.x..x.x..';
const AHEAD = 0.12;

let song: Song | null = null;
let boss = false;
let step = 0;
let next = 0;

export function startMusic(chapter: number, isBoss: boolean): void {
  song = SONGS[(chapter - 1) % SONGS.length];
  boss = isBoss;
  step = 0;
  next = 0;
}

export function stopMusic(): void {
  song = null;
}

/** Programme les prochaines notes. À appeler à chaque image. */
export function playMusic(now: number, intensity: number): void {
  if (!song || !save.music || save.muted) return;
  // Premier passage, ou retour de pause : on repart de maintenant.
  if (next < now) next = now + 0.02;
  while (next < now + AHEAD) {
    schedule(song, step, next - now, intensity);
    next += 60 / (song.tempo + intensity * 9 + (boss ? 14 : 0)) / 4;
    step = (step + 1) % 64;
  }
}

function schedule({ root, chords, scale, arp, lead }: Song, at: number, delay: number, intensity: number): void {
  const s = at % 16;
  const base = root * 2 ** (chords[Math.floor(at / 16)] / 12);
  const degree = (pattern: string, octave: number) => (pattern[s] === '.' ? null : base * 2 ** (octave + scale[Number(pattern[s])] / 12));
  if (BASS[s] === 'x') note(base, 0.16, 'triangle', 0.75, delay);
  if (s % 8 === 0 || (intensity >= 2 && s % 4 === 0)) drum(true, 0.7, delay);
  if (intensity >= 1 && s % 4 === 2) drum(false, 0.16, delay);
  if (intensity >= 3 && s % 2 === 1) drum(false, 0.09, delay);
  if (boss && s === 12) drum(false, 0.4, delay);
  const a = intensity >= 1 ? degree(arp, 2) : null;
  if (a) note(a, 0.09, 'square', 0.13, delay);
  const l = intensity >= 2 ? degree(lead, 3) : null;
  if (l) note(l, 0.2, 'square', 0.12, delay);
}

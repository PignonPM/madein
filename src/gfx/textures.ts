import Phaser from 'phaser';
import { BRICK, FIELD, H, PADDLE_H, W } from '../config';
import type { FamilyId } from '../core/families';
import type { NodeKind } from '../core/map';
import { EVENTS } from '../core/events';
import { ART } from '../core/story';
import { TALES } from '../core/tales';
import { PLACES, type Look } from '../core/places';
import { Rng } from '../core/rng';
import { UPGRADES, isDuo } from '../core/upgrades';
import type { Brick } from '../core/world';
import { EMBLEMS, PALETTE, PIXEL_ICONS, RECT_ICONS } from './icons';

type Ctx = CanvasRenderingContext2D;
type Tones = [light: string, base: string, dark: string];

const INK = '#17110f';

const px = (c: Ctx, color: string, x: number, y: number, w = 1, h = 1) => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};

/** Dessine une suite de rectangles « ton x,y,l,h ». */
function rects(c: Ctx, spec: string, colors: Record<string, string>, scale = 1): void {
  for (const part of spec.split(' ')) {
    const [x, y, w, h] = part.slice(1).split(',').map(Number);
    px(c, colors[part[0]], x * scale, y * scale, w * scale, h * scale);
  }
}

function bitmap(c: Ctx, rows: string, color: string, x0 = 0, y0 = 0): void {
  rows.split('/').forEach((line, y) => [...line].forEach((ch, x) => ch === '#' && px(c, color, x0 + x, y0 + y)));
}

function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: (c: Ctx) => void): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h)!;
  draw(tex.getContext());
  tex.refresh();
}

/** Les objets ordinaires portent la patine de leur chapitre : sable, mousse ou lueur des machines. */
export const brickTexture = (b: Pick<Brick, 'kind' | 'look'>, chapter = 1): string => (b.look ? `brick-${b.look}-${chapter}` : `brick-${b.kind}`);

const PATINAS = [
  't2,0,3,1 t11,0,4,1 T1,8,2,1 T14,8,4,1',
  'N1,0,4,1 n2,1,1,2 N10,0,5,1 n12,1,1,2 n17,0,2,2 N0,7,2,2 M6,8,2,1',
  'b1,0,18,1 c3,0,3,1 c14,0,2,1 b1,8,18,1 c9,8,2,1',
];

const DEBRIS: Record<string, number> = {
  tole: 0xb9603c, pneus: 0x645d74, grillepain: 0xc9d6dc, radio: 0x4fa08f, tv: 0xa06040, micro: 0xfff6e0,
  voiture: 0xc9473f, ordi: 0xd8cba8, lavelinge: 0xffffff, camion: 0xe8b83a, serveur: 0x5c7088, distributeur: 0xe5484d,
  barrel: 0xf5873a, chest: 0x7de8e0, turret: 0xfff6e0, repair: 0x8fcf5b, mushroom: 0xf58ac4, moss: 0xb0568c, livre: 0xd39a62, siege: 0x8a5cc0, lit: 0xcfe4e8, coffre: 0x7f8f9c, turbine: 0x4a8a80, baril: 0xd8b83a,
  crawler: 0xc98a4a, shell: 0x4f9a5a, roach: 0x7a3f2a, magnet: 0xd23a44, generator: 0x7de8e0, gland: 0xd7f23c, eye: 0x7de8e0, core: 0xffb04a, iron: 0x7b756d, portal: 0x7de8e0, bumper: 0xf5873a, gate: 0x8f8aa0, lock: 0xffd75e,
};

/** Couleur des éclats d'une brique. */
export const brickColor = (b: Pick<Brick, 'kind' | 'look'>): number => DEBRIS[b.look ?? b.kind];

function block(c: Ctx, [light, base, dark]: Tones, w: number = BRICK.w, h: number = BRICK.h): void {
  px(c, INK, 0, 0, w, h);
  px(c, base, 1, 0, w - 2, h - 1);
  px(c, base, 0, 1, w, h - 3);
  px(c, light, 1, 0, w - 2, 1);
  px(c, light, 0, 1, 1, h - 4);
  px(c, dark, 1, h - 2, w - 2, 1);
  px(c, dark, w - 1, 2, 1, h - 4);
}

/** Chaque brique est un objet : un fond en relief, puis ses détails en rectangles. */
const OBJECTS: Record<Look | 'shell-shut' | Exclude<Brick['kind'], 'normal' | 'eye' | 'core'>, { tones: Tones; detail: string }> = {
  tole: { tones: ['#e8a06a', '#b9603c', '#743324'], detail: 'd3,1,1,7 d7,1,1,7 d11,1,1,7 d15,1,1,7 l4,1,1,7 l8,1,1,7 l12,1,1,7 l16,1,1,7 b5,3,2,2' },
  pneus: { tones: ['#746d84', '#3a3444', '#231e2c'], detail: 'k1,1,5,7 k7,1,6,7 k14,1,5,7 g2,3,3,3 g9,3,2,3 g15,3,3,3 k3,4,1,1 k16,4,1,1 G1,1,4,1 G8,1,4,1 G15,1,3,1' },
  grillepain: { tones: ['#ffffff', '#c9d6dc', '#7f8f9c'], detail: 'k4,0,4,1 k12,0,4,1 t4,0,4,1 t12,0,4,1 T4,1,4,1 T12,1,4,1 r17,4,1,2 d3,5,11,1 w2,2,1,4' },
  radio: { tones: ['#a5e0c8', '#4fa08f', '#2a5f5f'], detail: 'k2,2,5,5 k13,2,5,5 d3,3,3,3 d14,3,3,3 w4,4,1,1 w15,4,1,1 k8,5,4,2 y8,2,4,1 w9,5,1,1 w11,5,1,1' },
  tv: { tones: ['#d39a62', '#a06040', '#5c3230'], detail: 'k2,1,11,7 B3,2,9,5 b3,2,9,2 c4,3,2,1 c9,3,2,1 c5,5,5,1 y15,2,2,1 r15,4,2,1 k15,6,3,1' },
  micro: { tones: ['#ffffff', '#ddd2bd', '#8f8576'], detail: 'k2,1,11,7 o3,2,9,5 y5,3,5,3 w6,4,3,1 n15,1,3,1 k15,3,1,1 k17,3,1,1 k15,5,1,1 k17,5,1,1' },
  voiture: { tones: ['#f59a86', '#c9473f', '#7c2230'], detail: 'M4,0,12,2 c5,0,4,1 k2,3,4,3 k14,3,4,3 y3,3,2,3 y15,3,2,3 w3,3,2,1 w15,3,2,1 k7,3,6,3 g8,3,1,3 g10,3,1,3 g12,3,1,3 w2,7,16,1' },
  ordi: { tones: ['#fff6d8', '#d8cba8', '#8f8468'], detail: 'k2,1,9,6 N3,2,7,4 n4,2,1,1 n6,2,3,1 n4,4,2,1 k12,2,6,1 k12,4,6,1 n17,6,1,1 d2,7,16,1' },
  lavelinge: { tones: ['#ffffff', '#e4e8ea', '#93a0a8'], detail: 'k6,1,8,7 b7,2,6,5 c8,3,4,2 w8,3,1,1 r16,1,2,1 n16,3,2,1 d2,1,3,1 d2,3,3,1' },
  camion: { tones: ['#fff0a0', '#e8b83a', '#9a6420'], detail: 'k2,1,2,1 k6,1,2,1 k10,1,2,1 k14,1,2,1 k2,3,16,2 r4,3,3,2 r13,3,3,2 w5,3,1,1 w14,3,1,1 d2,6,16,2 w3,6,2,1 w6,6,2,1 w9,6,2,1 w12,6,2,1 w15,6,2,1' },
  serveur: { tones: ['#8fa6bd', '#45586c', '#273442'], detail: 'k1,1,18,3 k1,5,18,3 n2,2,1,1 n4,2,1,1 r6,2,1,1 G9,2,9,1 n2,6,1,1 o4,6,1,1 n6,6,1,1 G9,6,9,1' },
  distributeur: { tones: ['#ff9a90', '#d23a44', '#7c1f33'], detail: 'k2,1,11,7 c3,2,2,2 y6,2,2,2 n9,2,2,2 o3,5,2,2 p6,5,2,2 w9,5,2,2 w15,1,3,2 k15,4,3,1 y15,6,3,1' },
  livre: { tones: ['#d39a62', '#8a5a3a', '#4c2a24'], detail: 'r2,1,2,7 b5,1,3,7 y9,2,2,6 n12,1,2,7 w15,1,3,7 k4,1,1,7 k8,1,1,7 k11,1,1,7 k14,1,1,7 y5,3,3,1 k15,3,3,1' },
  siege: { tones: ['#c79bff', '#8a5cc0', '#4c2f74'], detail: 'k2,1,7,7 k11,1,7,7 m3,1,5,4 m12,1,5,4 M3,6,5,1 M12,6,5,1' },
  lit: { tones: ['#ffffff', '#cfe4e8', '#7f9aa8'], detail: 'w2,2,5,3 b8,2,10,4 c8,2,10,1 k2,7,2,1 k16,7,2,1 r12,3,2,2' },
  coffre: { tones: ['#c9d6dc', '#7f8f9c', '#3f4a58'], detail: 'k3,1,14,7 g4,2,12,5 k8,3,4,3 y9,3,2,3 y8,4,4,1 w4,2,3,1 r14,3,1,1 n14,5,1,1' },
  turbine: { tones: ['#a5e0c8', '#4a8a80', '#24504e'], detail: 'k3,1,6,7 k11,1,6,7 g5,2,2,5 g4,4,4,1 g13,2,2,5 g12,4,4,1 w5,4,2,1 w13,4,2,1 y1,3,1,3 y18,3,1,3' },
  baril: { tones: ['#fff0a0', '#d8b83a', '#8a6a1c'], detail: 'd6,0,1,9 d13,0,1,9 k8,2,4,1 k9,3,2,2 k7,5,2,2 k11,5,2,2' },
  magnet: { tones: ['#ff9a90', '#d23a44', '#7c1f33'], detail: 'k4,3,12,7 d4,2,12,1 w0,6,4,3 w16,6,4,3 c7,4,1,1 c12,4,1,1 c9,6,2,1 c6,7,1,1 c13,7,1,1' },
  generator: { tones: ['#cfe4ff', '#3f6fa8', '#1f2f4a'], detail: 'k2,1,16,7 B3,2,14,5 y10,1,3,3 y8,4,5,1 y8,5,2,3 w10,1,1,1 c4,3,2,1 c14,3,2,1 c4,5,2,1 c14,5,2,1' },
  crawler: { tones: ['#ffd0a0', '#c98a4a', '#6b4326'], detail: 'k0,0,20,1 g2,1,3,6 g7,1,3,6 g12,1,3,6 k5,1,1,7 k10,1,1,7 k15,1,1,7 r16,2,3,3 w17,2,1,1 k1,7,2,3 k6,7,2,3 k11,7,2,3 k16,7,2,3' },
  shell: { tones: ['#b8f0b0', '#4f9a5a', '#24503a'], detail: 'k5,2,10,5 l6,3,8,3 k7,3,2,2 k11,3,2,2 w7,3,1,1 w11,3,1,1 d2,2,2,4 d16,2,2,4' },
  'shell-shut': { tones: ['#dfe6ee', '#7f8f9c', '#3f4a58'], detail: 'd4,1,1,7 d9,1,1,7 d14,1,1,7 k1,4,18,1 l2,2,2,1 l6,2,2,1 l11,2,2,1 l16,2,2,1' },
  roach: { tones: ['#d79a6a', '#7a3f2a', '#3a1c18'], detail: 'k9,1,2,8 l3,2,5,2 l12,2,5,2 y1,1,2,1 y17,1,2,1 k2,8,2,2 k8,8,2,2 k15,8,2,2 w1,3,1,2 w18,3,1,2' },
  gland: { tones: ['#e9ff9a', '#a8c83a', '#5a7a1e'], detail: 'l3,1,7,2 m6,2,8,5 M8,5,5,2 w7,3,2,1 d2,4,2,3 d16,3,2,3' },
  iron: { tones: ['#a8a298', '#7b756d', '#4f4a47'], detail: 'd6,2,1,3 d7,4,2,1 d14,5,1,3 l3,6,2,1 l11,3,3,1 O0,2,2,1 O18,6,2,1' },
  portal: { tones: ['#17110f', '#17110f', '#17110f'], detail: 'b3,0,14,10 b1,2,18,6 c4,1,12,8 c2,3,16,4 B5,2,10,6 B4,3,12,4 w5,2,3,1 w14,6,2,1 k8,4,4,2' },
  bumper: { tones: ['#17110f', '#17110f', '#17110f'], detail: 'r3,0,14,10 r1,2,18,6 o4,1,12,7 o3,2,14,5 w6,2,5,2 y7,4,6,2 R4,8,12,1' },
  gate: { tones: ['#17110f', '#17110f', '#17110f'], detail: 'g1,0,2,10 G3,0,1,10 g6,0,2,10 G8,0,1,10 g11,0,2,10 G13,0,1,10 g16,0,2,10 G18,0,1,10 G0,4,20,2 g0,4,20,1' },
  lock: { tones: ['#fff0a0', '#e8b83a', '#9a6420'], detail: 'k5,1,10,7 y6,3,8,4 g7,1,1,2 g12,1,1,2 g7,1,6,1 k9,4,2,2 w6,3,3,1' },
  barrel: { tones: ['#ffb46a', '#e8702a', '#94391f'], detail: 'd5,0,1,9 d14,0,1,9 k8,1,4,6 y9,3,2,3 y10,2,1,1 w9,5,2,1' },
  chest: { tones: ['#ffffff', '#3f9fc4', '#275a86'], detail: 'w0,1,20,2 g0,3,20,1 k8,2,4,1 c9,5,2,3 c8,6,4,1' },
  turret: { tones: ['#fffaf0', '#cfc6b4', '#857b70'], detail: 'w5,0,10,2 d4,2,12,1 r16,4,2,1 n16,6,2,1 k3,5,11,2 w5,6,7,3' },
  repair: { tones: ['#6b7a6a', '#3a463e', '#1f2a26'], detail: 'k0,0,20,3 l1,3,18,1 g3,0,1,3 g16,0,1,3 n3,0,1,1 n16,0,1,1 n4,6,2,1 n7,6,2,1 n10,6,2,1 w13,5,3,3 N14,6,1,1' },
  mushroom: { tones: ['#ffc0de', '#e0609f', '#84305f'], detail: 'k0,6,6,4 k14,6,6,4 w6,6,8,3 w3,2,3,2 w9,1,2,2 w14,3,3,2 k8,7,1,1 k11,7,1,1' },
  moss: { tones: ['#d078a8', '#984a7c', '#5a2a50'], detail: 'm3,3,2,2 m9,2,2,1 m14,5,2,2 d6,5,2,2 d12,2,1,2 w4,3,1,1' },
};

/** Coeur de chaque boss, à sa taille en jeu. */
const CORES: Record<string, { h: number; tones: Tones; detail: string }> = {
  'core-reine': { h: 30, tones: ['#ffc0de', '#b0487f', '#5a1f45'], detail: 'M3,3,54,24 m8,4,12,8 m40,4,12,8 m24,2,12,8 w11,5,6,6 k13,7,3,3 w43,5,6,6 k44,7,3,3 w27,3,6,6 k29,5,3,3 k7,15,46,11 R9,18,42,6 w11,15,4,4 w19,15,4,3 w27,15,4,5 w35,15,4,3 w43,15,4,4 w15,23,4,3 w31,22,4,4 w46,23,4,3' },
  'core-soleil': { h: 30, tones: ['#fff6e0', '#59606e', '#22222e'], detail: 'k3,3,54,24 O5,4,50,22 o9,5,42,20 y14,6,32,18 w20,8,20,14 l24,10,12,10 k28,13,4,4 L23,8,5,4 L32,8,5,4 L27,18,6,4 k3,14,8,2 k49,14,8,2' },
  'core-noir': { h: 30, tones: ['#ffd75e', '#17110f', '#e8702a'], detail: 'k1,1,58,28 O6,2,48,26 R9,3,42,24 k12,4,36,22 w22,11,16,8 y24,11,12,8 k28,10,4,10 O6,13,4,3 O50,13,4,3 R20,5,20,1 R20,24,20,1' },
};

const LOOKS = Object.fromEntries(Object.values(PLACES).flatMap((p) => p.looks.map((l) => [l, true])));

function bricks(scene: Phaser.Scene): void {
  for (const [id, { tones, detail }] of Object.entries(OBJECTS)) {
    make(scene, `brick-${id}`, BRICK.w, BRICK.h, (c) => {
      block(c, tones);
      rects(c, detail, { ...PALETTE, l: tones[0], d: tones[2] });
    });
    if (id in LOOKS) {
      PATINAS.forEach((patina, i) => make(scene, `brick-${id}-${i + 1}`, BRICK.w, BRICK.h, (c) => {
        block(c, tones);
        rects(c, detail, { ...PALETTE, l: tones[0], d: tones[2] });
        rects(c, patina, PALETTE);
      }));
    }
  }
  // Le Colosse : deux yeux de téléviseur et une gueule de chaudière qui protège son cœur.
  make(scene, 'brick-eye', 40, 20, (c) => {
    block(c, ['#ffe28a', '#b9803a', '#5c3a24'], 40, 20);
    rects(c, 'k3,2,34,15 B5,4,30,11 b5,4,30,5 c13,5,14,9 w16,6,8,7 r19,8,3,3 k5,12,30,1 w6,5,4,1', PALETTE);
  });
  for (const [id, { h, tones, detail }] of Object.entries(CORES)) {
    make(scene, `brick-${id}`, 60, h, (c) => {
      block(c, tones, 60, h);
      rects(c, detail, PALETTE);
    });
  }
  make(scene, 'brick-core-colosse', 60, 20, (c) => {
    block(c, ['#c9d6dc', '#59606e', '#2a2f3a'], 60, 20);
    rects(c, 'k3,2,54,15 R5,4,50,11 r9,5,42,9 o16,5,28,9 y22,6,16,7 w27,7,6,5 k3,2,54,1', PALETTE);
    for (let x = 6; x < 54; x += 8) { rects(c, `w${x},3,5,3 g${x},5,5,1 w${x + 3},13,5,3 g${x + 3},13,5,1`, PALETTE); }
  });
  // Fissures posées par-dessus, quel que soit l'objet.
  make(scene, 'crack1', BRICK.w, BRICK.h, (c) => rects(c, 'k5,0,1,2 k6,2,1,2 k7,4,1,1 k14,5,1,2 k13,7,1,2', PALETTE));
  make(scene, 'crack2', BRICK.w, BRICK.h, (c) =>
    rects(c, 'k5,0,1,2 k6,2,1,2 k7,4,2,1 k9,5,1,2 k8,7,1,2 k4,3,2,1 k2,4,2,1 k14,5,1,2 k13,7,1,2 k15,3,1,2 k16,1,1,2 k11,4,3,1 k0,0,2,1 k18,8,2,1', PALETTE));
}

/** Teintes de chaque raquette : poing, reflet, ombre, clou, manche, reflet, ombre. */
const PADDLE_SKINS: Record<string, string[]> = {
  machoire: ['#e2553f', '#ff9a7a', '#8f2438', '#ffd75e', '#efe0b8', '#fffaf0', '#b89a6a'],
  cloueuse: ['#9db8ff', '#dbe6ff', '#4a5fa0', '#fff6e0', '#a9a3b5', '#d8d4e0', '#645d74'],
  fronde: ['#d39a62', '#ffd0a0', '#7a4a35', '#7ddc8f', '#e5a07a', '#ffd6bc', '#9a5a40'],
  rempart: ['#7b756d', '#b8b2a8', '#4f4a47', '#e8b83a', '#c9d6dc', '#ffffff', '#7f8f9c'],
  jumelles: ['#b978e0', '#e4c0ff', '#6b3f94', '#7de8e0', '#f0c8d8', '#fff0f6', '#a87a98'],
  marteau: ['#4a4458', '#8f8aa0', '#231e2c', '#f5873a', '#8f8aa0', '#c9c4d6', '#4a4458'],
};

function machines(scene: Phaser.Scene): void {
  // Raquette des casseurs, en trois morceaux : deux poings ferrés, et un os lié de cuir qui s'allonge.
  for (const [id, [cap, glow, shade, stud, bone, shine, dim]] of Object.entries(PADDLE_SKINS)) {
    make(scene, `paddle-cap-${id}`, 9, PADDLE_H + 2, (c) => {
      px(c, INK, 1, 0, 8, 10); px(c, INK, 0, 1, 9, 8);
      px(c, cap, 1, 1, 8, 8); px(c, glow, 1, 1, 7, 1); px(c, shade, 1, 8, 8, 1);
      px(c, INK, 6, 1, 1, 8); px(c, stud, 2, 3, 3, 3); px(c, '#fff6e0', 2, 3, 2, 1); px(c, '#9a4a24', 4, 5, 1, 1);
      px(c, bone, 7, 1, 2, 7); px(c, dim, 7, 8, 2, 1);
    });
    make(scene, `paddle-mid-${id}`, 12, PADDLE_H + 2, (c) => {
      px(c, INK, 0, 0, 12, 10);
      px(c, bone, 0, 1, 12, 8); px(c, shine, 0, 1, 12, 2); px(c, dim, 0, 7, 12, 2);
      px(c, '#7a4a35', 1, 1, 2, 8); px(c, '#d39a62', 1, 1, 1, 7); px(c, '#7a4a35', 5, 4, 5, 1);
    });
  }
  // Bras de plus : une main ouverte, tournée vers le ciel.
  make(scene, 'arm', 28, 10, (c) =>
    rects(c, 'k0,0,28,6 k9,5,10,5 t1,1,26,4 T1,4,26,1 w2,0,3,1 w7,0,3,1 w12,0,3,1 w17,0,3,1 w23,0,3,1 t10,5,8,5 T16,5,2,5', PALETTE));
  make(scene, 'shroom', 18, 12, (c) => rects(c, 'k2,0,14,8 k0,2,18,5 M3,1,12,6 M1,3,16,3 m4,1,9,3 w5,2,3,2 w11,2,2,2 w7,7,4,5 g10,7,1,5 k4,11,10,1', PALETTE));
  make(scene, 'ember', 7, 9, (c) => rects(c, 'r2,2,3,7 r1,4,5,4 o2,4,3,4 y3,5,1,3 r3,0,1,2 o3,2,1,2', PALETTE));
  make(scene, 'landing', 9, 5, (c) => rects(c, 'c0,0,2,1 c7,0,2,1 c1,1,2,1 c6,1,2,1 c2,2,2,1 c5,2,2,1 c3,3,3,1 c4,4,1,1', PALETTE));
  make(scene, 'robot', 26, 9, (c) =>
    rects(c, 'k1,0,24,9 k0,2,26,5 G1,1,24,6 g2,1,22,1 g1,2,1,3 k8,3,10,2 n9,3,2,1 n15,3,2,1 r12,6,2,1 k3,7,4,2 k19,7,4,2', PALETTE));
  make(scene, 'spore', 5, 5, (c) => rects(c, 'M1,0,3,5 M0,1,5,3 m1,1,3,3 w1,1,1,1', PALETTE));
  for (const [name, light, base, dark] of [
    ['ball-os', '#ffffff', '#fff3d0', '#c9a878'],
    ['ball-braise', '#ffe28a', '#ff8a4a', '#a8322a'],
    ['ball-fil', '#ffffff', '#7de8e0', '#2f7f9a'],
    ['ball-bogue', '#ffd6ea', '#e0609f', '#84305f'],
    ['ball-plomb', '#d6dde6', '#8f8aa0', '#4a4458'],
    ['ball-luisante', '#ffffff', '#d7f23c', '#7f9a1e'],
    ['ball-agrafe', '#ffffff', '#9db8ff', '#4a5a9a'],
    ['ball-sou', '#fff6b0', '#e8b83a', '#8a5a1a'],
    ['ball-balancier', '#f0e0ff', '#c79bff', '#6b3f94'],
    ['ball-oeuf', '#ffe0d8', '#ff8a8a', '#a8323a'],
    ['ball-brume', '#ffffff', '#cfd8f5', '#7a86b0'],
    ['ball-benie', '#fffbe8', '#e8c9a0', '#9a6a44'],
    ['ball-noire', '#d0506e', '#3a2430', '#17110f'],
    ['ball-paire', '#ffffff', '#ffd75e', '#b9803a'],
    ['fireball', '#fff6e0', '#ffd75e', '#f5873a'],
  ]) {
    make(scene, name, 6, 6, (c) => {
      for (let y = 0; y < 6; y++) {
        for (let x = 0; x < 6; x++) {
          const dx = x - 2.5;
          const dy = y - 2.5;
          if (Math.hypot(dx, dy) > 3) continue;
          px(c, dx + dy > 2 ? dark : dx + dy < -1.3 ? light : base, x, y);
        }
      }
    });
  }
}

type OpenSky = 'noon' | 'dusk' | 'night';

/** Trois ciels, du haut vers l'horizon, puis soleil, ruines, pylônes et sols. */
const SKIES: Record<OpenSky, { sky: string[]; sun: [string, string]; far: string; window: string; near: string; ground: [string, string] }> = {
  dusk: {
    sky: ['#14232a', '#182b31', '#1f3436', '#33393a', '#4d3f3a', '#6d4637', '#8f5036', '#ab5f38'],
    sun: ['#e8a04a', '#d9803f'], far: '#5a3230', window: '#7c4636', near: '#2c1c1e', ground: ['#43282a', '#1f1517'],
  },
  noon: {
    sky: ['#1f4650', '#2a525a', '#3b6062', '#567064', '#767c60', '#948557', '#ab884d', '#b98545'],
    sun: ['#ffeeb0', '#f0cf7a'], far: '#8a5c3c', window: '#a8744a', near: '#5c3a28', ground: ['#8f6238', '#6b4429'],
  },
  night: {
    sky: ['#121526', '#171a30', '#20203b', '#2c2745', '#3c2f4f', '#503858', '#66425e', '#7d4e62'],
    sun: ['#f0d8d0', '#c9a0a8'], far: '#43304c', window: '#6b4a60', near: '#1f1a2b', ground: ['#30263a', '#17131f'],
  },
};

function background(scene: Phaser.Scene, id: OpenSky): void {
  const t = SKIES[id];
  make(scene, `bg-${id}`, W, H, (c) => {
    const rng = new Rng(7 + id.length * 13);
    const horizon = 304;
    const last = t.sky.length - 1;
    for (let y = 0; y < horizon; y++) {
      const k = Math.pow(y / horizon, 1.5) * last;
      const i = Math.floor(k);
      px(c, t.sky[i], 0, y, W, 1);
      // Trame : quelques pixels de la bande suivante, de plus en plus serrés.
      const gap = k - i > 0.75 ? 2 : k - i > 0.5 ? 4 : 0;
      if (gap) for (let x = (y % 2) * (gap / 2); x < W; x += gap) px(c, t.sky[Math.min(last, i + 1)], x, y);
    }
    for (let i = 0; i < 40; i++) px(c, '#5f7f80', Math.floor(rng.range(0, W)), Math.floor(rng.range(30, 170)));
    px(c, t.sky[last], 0, horizon, W, 12);
    const sunX = id === 'noon' ? 76 : 160;
    for (let y = -34; y < 0; y++) {
      const half = Math.floor(Math.sqrt(34 * 34 - y * y));
      if (y > -14 && y % 4 === 0) continue;
      px(c, y < -20 ? t.sun[0] : t.sun[1], sunX - half, horizon + y, half * 2, 1);
    }
    // Mesas au loin : le désert est vide, les ruines y sont rares.
    for (const [x, w, h] of [[8, 46, 34], [30, 16, 46], [172, 54, 28], [190, 22, 40]]) {
      px(c, t.far, x, horizon - h, w, h);
      px(c, t.window, x, horizon - h, w, 2);
      for (let y = horizon - h + 8; y < horizon; y += 9) px(c, t.window, x + 2, y, w - 6, 1);
    }
    for (let x = 0; x < W; ) {
      const bw = 8 + Math.floor(rng.next() * 16);
      const bh = 6 + Math.floor(rng.next() * 30);
      if (rng.chance(0.25)) {
        px(c, t.far, x, horizon - bh, bw, bh + 8);
        px(c, t.far, x + 2, horizon - bh - 3, 3, 3);
        for (let wy = horizon - bh + 4; wy < horizon - 3; wy += 5) if (rng.chance(0.5)) px(c, t.window, x + 3, wy, 2, 2);
      }
      x += bw + 3;
    }
    for (const x of id === 'night' ? [30, 120, 210] : [44, 206]) {
      for (let y = 0; y < 62; y++) {
        const s = Math.floor(2 + y / 8);
        px(c, t.near, x - s, horizon - 56 + y); px(c, t.near, x + s, horizon - 56 + y);
        if (y % 10 === 0) px(c, t.near, x - s, horizon - 56 + y, s * 2, 1);
      }
      px(c, t.near, x - 12, horizon - 46, 25, 1); px(c, t.near, x - 9, horizon - 36, 19, 1);
    }
    for (let x = 0; x < W; x++) {
      const y = horizon - 2 + Math.round(4 * Math.sin(x / 23) + 3 * Math.sin(x / 9 + 2));
      px(c, t.ground[0], x, y, 1, H - y);
      const y2 = horizon + 18 + Math.round(6 * Math.sin(x / 31 + 1) + 2 * Math.sin(x / 7));
      px(c, t.near, x, y2, 1, H - y2);
      px(c, t.ground[1], x, y2 + 26 + Math.round(4 * Math.sin(x / 19)), 1, H);
    }
    // Carcasse à moitié ensablée.
    rects(c, 'k26,318,34,8 k33,311,18,8 w35,313,6,4 w43,313,6,4 k184,326,12,6 k186,321,10,5', { k: INK, w: t.window });
    for (let i = 0; i < 60; i++) px(c, t.ground[0], Math.floor(rng.range(10, 230)), Math.floor(rng.range(345, H)), 2, 1);
  });
}

/** Écran titre : un chantier de fouille en coupe, avec sa fosse en gradins et les couches de terre dessous. */
function dig(scene: Phaser.Scene): void {
  make(scene, 'bg-dig', W, H, (c) => {
    const rng = new Rng(41);
    const { sky, sun, far, window: lit, near } = SKIES.dusk;
    const ground = 142;
    for (let y = 0; y < ground; y++) {
      const k = Math.pow(y / ground, 1.3) * (sky.length - 1);
      const i = Math.floor(k);
      px(c, sky[i], 0, y, W, 1);
      const gap = k - i > 0.75 ? 2 : k - i > 0.5 ? 4 : 0;
      if (gap) for (let x = (y % 2) * (gap / 2); x < W; x += gap) px(c, sky[Math.min(sky.length - 1, i + 1)], x, y);
    }
    for (let y = -26; y < 0; y++) {
      const half = Math.floor(Math.sqrt(26 * 26 - y * y));
      if (y > -12 && y % 4 === 0) continue;
      px(c, y < -15 ? sun[0] : sun[1], 158 - half, ground + y, half * 2, 1);
    }
    // Tours mortes à l'horizon.
    for (const [x, w, h] of [[2, 15, 30], [19, 9, 18], [31, 13, 41], [70, 10, 22], [84, 14, 34], [101, 8, 14], [128, 11, 26], [180, 12, 36], [196, 17, 22], [218, 12, 44], [232, 8, 27]]) {
      px(c, far, x, ground - h, w, h);
      px(c, far, x + 2, ground - h - 3, Math.max(2, Math.floor(w / 3)), 3);
      for (let y = ground - h + 4; y < ground - 3; y += 5) for (let k = x + 2; k < x + w - 2; k += 4) if (rng.chance(0.4)) px(c, lit, k, y, 2, 2);
    }
    // Couches de terre, de la plus claire à la plus ancienne.
    const layers: [number, string, string][] = [[ground, '#7a4e32', '#936241'], [166, '#5f3b2e', '#74493a'], [198, '#4a2d29', '#5c3a33'], [244, '#372221', '#452b29'], [318, '#28191a', '#342122'], [376, '#1b1214', '#251819']];
    layers.forEach(([top, base, grain], i) => {
      for (let x = 0; x < W; x++) {
        const y = top + (i ? Math.round(3 * Math.sin(x / 17 + i * 2) + 2 * Math.sin(x / 7 + i)) : 0);
        px(c, base, x, y, 1, H - y);
        px(c, grain, x, y, 1, i ? 1 : 2);
      }
      for (let k = 0; k < 46; k++) px(c, grain, Math.floor(rng.range(0, W)), Math.floor(rng.range(top + 6, (layers[i + 1]?.[0] ?? H) - 3)), 1 + Math.floor(rng.range(0, 3)), 1);
    });
    // La fosse, en trois gradins tenus par des planches.
    const steps = [[44, ground - 4, 154, 22], [58, 160, 126, 22], [72, 182, 98, 48]];
    for (const [x, y, w, h] of steps) {
      px(c, '#20151a', x, y, w, h);
      if (y > ground) px(c, '#2b1c20', x, y, w, 2);
      for (const side of [x, x + w - 2]) px(c, '#8a5a36', side, y + 4, 2, h - 4);
    }
    // Le ciel reste visible au-dessus de la fosse.
    for (const [x, y, w] of [[36, 142, 8], [198, 142, 8], [46, 158, 12], [184, 158, 12], [60, 180, 12], [170, 180, 12]]) px(c, '#a06c40', x, y, w, 2);
    px(c, '#3a2624', 72, 226, 98, 6);
    for (let i = 0; i < 26; i++) px(c, i % 3 ? '#5c3a33' : '#7a4e32', Math.floor(rng.range(74, 166)), Math.floor(rng.range(222, 230)), 3, 2);
    // Une échelle, et la grue de bois.
    for (const x of [174, 180]) px(c, '#8a5a36', x, 146, 1, 34);
    for (let y = 149; y < 180; y += 5) px(c, '#a06c40', 174, y, 7, 1);
    rects(c, 'k35,101,4,41 w36,101,2,41 k33,101,92,4 w34,102,90,2 k28,140,18,3', { k: INK, w: '#8a5a36' });
    for (let i = 0; i < 24; i++) px(c, '#8a5a36', 38 + i, 126 - i, 2, 2);
    // La tente du camp.
    for (let i = 0; i < 21; i++) px(c, i % 5 === 4 ? '#5a2c2c' : '#8f4238', 212 - Math.floor(i * 0.8), 121 + i, Math.floor(i * 1.6) + 1, 1);
    rects(c, 'k210,130,5,12 k212,115,1,7 g213,115,6,4', { k: INK, g: '#ffd75e' });
    // Trois casseurs au travail : l'un creuse, l'un descend, l'un regarde.
    const person = (x: number, y: number, coat: string) => rects(c, `h${x + 1},${y},3,3 c${x},${y + 3},5,5 k${x},${y + 8},2,3 k${x + 3},${y + 8},2,3`, { h: '#d8a47a', c: coat, k: near });
    person(50, 147, '#4fa08f');
    rects(c, 'w55,149,5,1 w59,146,1,3 w60,145,3,1 w60,148,1,2', { w: '#c9d6dc' });
    person(175, 157, '#c9473f');
    person(190, 131, '#e8b83a');
    // Les cailloux tirés de la fosse.
    for (let i = 0; i < 10; i++) px(c, i % 2 ? '#5f3b2e' : '#936241', 4 + (i * 7) % 24, 139 - (i % 3) * 2, 5, 3);
  });
}

/** Sous la terre : parois de roche, racines, et lumière des champignons ou des lanternes. */
function cave(scene: Phaser.Scene, id: 'cave' | 'roots'): void {
  const t = id === 'cave'
    ? { deep: ['#0b1418', '#101d22', '#16282d', '#1d3438'], rock: '#0a1013', edge: '#2f4c4e', glow: '#5fb0a0', light: '#a5e0c8', root: '#3a2c26' }
    : { deep: ['#160f1c', '#1f1528', '#2a1c35', '#382443'], rock: '#0f0a14', edge: '#54365f', glow: '#e0609f', light: '#ffc0de', root: '#5a3c34' };
  make(scene, `bg-${id}`, W, H, (c) => {
    const rng = new Rng(id === 'cave' ? 31 : 77);
    for (let y = 0; y < H; y++) {
      const k = (Math.min(1, y / 330) * (t.deep.length - 1));
      const i = Math.floor(k);
      px(c, t.deep[i], 0, y, W, 1);
      if (k - i > 0.5) for (let x = (y % 2) * 2; x < W; x += 4) px(c, t.deep[Math.min(t.deep.length - 1, i + 1)], x, y);
    }
    // Couches de pierre et vieux os pris dans la paroi.
    for (let i = 0; i < 46; i++) {
      const y = Math.floor(rng.range(40, 330));
      const w = Math.floor(rng.range(8, 34));
      px(c, t.deep[3], Math.floor(rng.range(0, W)), y, w, 2);
    }
    // Parois resserrées, plafond et sol en dents de pierre.
    for (let y = 0; y < H; y++) {
      const l = 12 + Math.round(6 * Math.sin(y / 17) + 5 * Math.sin(y / 41 + 2) + (y > 300 ? (y - 300) / 6 : 0));
      const q = 12 + Math.round(6 * Math.sin(y / 21 + 4) + 5 * Math.sin(y / 37) + (y > 300 ? (y - 300) / 6 : 0));
      px(c, t.rock, 0, y, l, 1); px(c, t.edge, l, y, 1, 1);
      px(c, t.rock, W - q, y, q, 1); px(c, t.edge, W - q - 1, y, 1, 1);
    }
    for (let x = 0; x < W; x += 13) {
      const h = Math.floor(rng.range(10, 46));
      for (let y = 0; y < h; y++) {
        const half = Math.ceil(((h - y) / h) * 6);
        px(c, t.rock, x + 6 - half, 24 + y, half * 2, 1); px(c, t.edge, x + 6 - half, 24 + y);
      }
      const g = Math.floor(rng.range(12, 50));
      for (let y = 0; y < g; y++) {
        const half = Math.ceil((y / g) * 7);
        px(c, t.rock, x + 6 - half, H - g + y, half * 2, 1); px(c, t.edge, x + 6 - half, H - g + y);
      }
    }
    // Racines qui pendent, plus nombreuses au fond.
    for (let i = 0; i < (id === 'roots' ? 11 : 5); i++) {
      let x = rng.range(20, W - 20);
      const end = rng.range(110, 260);
      for (let y = 26; y < end; y++) {
        x += Math.sin(y / 11 + i) * 0.7;
        px(c, t.root, Math.round(x), y, y < end / 2 ? 2 : 1, 1);
      }
    }
    // Champignons et vers luisants.
    for (let i = 0; i < 16; i++) {
      const side = rng.chance(0.5);
      const x = Math.floor(side ? rng.range(16, 46) : rng.range(W - 50, W - 20));
      const y = Math.floor(rng.range(250, 400));
      px(c, t.glow, x, y, 6, 2); px(c, t.light, x + 1, y, 2, 1); px(c, t.root, x + 2, y + 2, 2, 3);
    }
    for (let i = 0; i < 34; i++) px(c, t.glow, Math.floor(rng.range(24, W - 24)), Math.floor(rng.range(60, 390)));
  });
}

/** Coeur des vestiges : murs d'acier, tuyaux et voyants encore allumés. */
function machinery(scene: Phaser.Scene, id: 'hall' | 'core'): void {
  const t = id === 'hall'
    ? { wall: '#101a28', panel: '#17263a', line: '#24405c', pipe: '#2f4f6b', shine: '#5c88a8', lamp: '#7de8e0', warm: '#ffd75e', low: '#0b111b' }
    : { wall: '#1d0f14', panel: '#2c151b', line: '#4e2224', pipe: '#6b2f2a', shine: '#b0563a', lamp: '#d7f23c', warm: '#ff9a4a', low: '#12090c' };
  make(scene, `bg-${id}`, W, H, (c) => {
    const rng = new Rng(id === 'hall' ? 11 : 52);
    px(c, t.wall, 0, 0, W, H);
    for (let y = 24; y < H; y += 36) {
      for (let x = (y / 36) % 2 < 1 ? 0 : -20; x < W; x += 40) {
        px(c, t.panel, x + 1, y + 1, 38, 34); px(c, t.line, x + 1, y + 1, 38, 1);
        px(c, t.line, x + 3, y + 4); px(c, t.line, x + 36, y + 4); px(c, t.line, x + 3, y + 31); px(c, t.line, x + 36, y + 31);
        if (!rng.chance(0.35)) continue;
        // Une rangée de voyants, dont quelques-uns veillent encore.
        for (let i = 0; i < 5; i++) px(c, rng.chance(0.3) ? t.lamp : rng.chance(0.2) ? t.warm : t.line, x + 8 + i * 5, y + 14, 3, 2);
        px(c, t.line, x + 8, y + 20, 23, 1); px(c, t.line, x + 8, y + 23, 16, 1);
      }
    }
    for (const x of [22, 62, 176, 212]) {
      px(c, t.low, x - 1, 0, 11, H); px(c, t.pipe, x, 0, 9, H); px(c, t.shine, x + 1, 0, 2, H); px(c, t.line, x + 7, 0, 2, H);
      for (let y = 60 + (x % 30); y < H; y += 86) { px(c, t.low, x - 3, y, 15, 8); px(c, t.shine, x - 2, y + 1, 13, 2); px(c, t.pipe, x - 2, y + 3, 13, 4); }
    }
    // Au centre, une grande cuve : éteinte dans les salles, brûlante au coeur.
    const cy = 316;
    for (let y = -58; y <= 58; y++) {
      const half = Math.floor(Math.sqrt(58 * 58 - y * y));
      px(c, t.low, 120 - half, cy + y, half * 2, 1);
      const inner = Math.floor(Math.sqrt(Math.max(0, 50 * 50 - y * y)));
      px(c, t.pipe, 120 - inner, cy + y, inner * 2, 1);
      const heart = Math.floor(Math.sqrt(Math.max(0, 38 * 38 - y * y)));
      px(c, id === 'core' ? (y % 4 === 0 ? '#5c6a1c' : '#3f4a16') : t.low, 120 - heart, cy + y, heart * 2, 1);
      const eye = Math.floor(Math.sqrt(Math.max(0, 17 * 17 - y * y)));
      px(c, id === 'core' ? '#a8c83a' : t.panel, 120 - eye, cy + y, eye * 2, 1);
    }
    for (let i = 0; i < 12; i++) px(c, t.warm, Math.round(119 + Math.cos((i * Math.PI) / 6) * 45), Math.round(cy - 1 + Math.sin((i * Math.PI) / 6) * 45), 2, 2);
    px(c, t.low, 0, 392, W, 40);
    for (let x = 0; x < W; x += 12) px(c, t.line, x, 394, 10, 1);
  });
}

function frame(scene: Phaser.Scene): void {
  /** Un cadre par chapitre : poutrelles rouillées, pierre et racines, acier et voyants. */
  const top = FIELD.top - 6;
  make(scene, 'frame-2', W, H, (c) => {
    const rng = new Rng(5);
    for (const x of [0, W - 10]) {
      px(c, INK, x, top, 10, H);
      for (let y = top; y < H; y += 11) {
        px(c, '#4a5650', x + 1, y + 1, 8, 9); px(c, '#6b7a70', x + 1, y + 1, 8, 1); px(c, '#2f3a36', x + 7, y + 2, 2, 8);
        if (rng.chance(0.45)) { px(c, '#5a7a3a', x + 1, y + 1, 5, 2); px(c, '#7f9a4a', x + 2, y + 1, 2, 1); }
        if (rng.chance(0.2)) { px(c, '#7de8e0', x + 4, y + 5, 2, 2); px(c, '#ffffff', x + 4, y + 5, 1, 1); }
      }
    }
    px(c, INK, 0, 0, W, FIELD.top);
    for (let x = 0; x < W; x += 15) {
      px(c, '#4a5650', x, top, 14, 5); px(c, '#6b7a70', x, top, 14, 1);
      if (rng.chance(0.6)) px(c, '#5a7a3a', x + 2, top + 3, 8, 2);
    }
  });
  make(scene, 'frame-3', W, H, (c) => {
    for (const x of [0, W - 10]) {
      px(c, INK, x, top, 10, H);
      px(c, '#3f5468', x + 1, top, 8, H); px(c, '#7f9ab0', x + 1, top, 1, H); px(c, '#24323f', x + 8, top, 1, H);
      for (let y = FIELD.top + 4; y < H; y += 28) {
        px(c, INK, x + 3, y, 4, 12); px(c, '#7de8e0', x + 4, y + 1, 2, 4); px(c, '#2f7f9a', x + 4, y + 6, 2, 5);
        px(c, '#24323f', x + 1, y + 19, 8, 1);
      }
    }
    px(c, INK, 0, 0, W, FIELD.top);
    px(c, '#3f5468', 0, top, W, 5); px(c, '#7f9ab0', 0, top, W, 1);
    for (let x = 6; x < W; x += 14) px(c, x % 4 === 0 ? '#ffd75e' : '#7de8e0', x, top + 2, 5, 1);
  });
  make(scene, 'frame-1', W, H, (c) => {
    // Poutrelles rouillées et bande de danger, sur lesquelles la balle rebondit.
    for (const x of [0, W - 10]) {
      px(c, INK, x, top, 10, H);
      px(c, '#7a4632', x + 1, top, 8, H); px(c, '#b0683f', x + 1, top, 1, H); px(c, '#4c2a24', x + 8, top, 1, H);
      for (let y = FIELD.top + 2; y < H; y += 24) {
        px(c, '#4c2a24', x + 3, y + 4, 4, 14); px(c, INK, x + 3, y + 4, 4, 1);
        px(c, '#d9a066', x + 2, y, 2, 2); px(c, '#d9a066', x + 6, y, 2, 2);
      }
    }
    px(c, INK, 0, 0, W, FIELD.top);
    px(c, '#e8b83a', 0, top, W, 5);
    for (let x = -4; x < W; x += 12) for (let i = 0; i < 5; i++) px(c, INK, x + i, top + i, 6, 1);
  });
}

const FAMILY_HEX: Record<FamilyId, string> = {
  courant: '#7de8e0', brasier: '#ff9a4a', souche: '#f58ac4', atelier: '#9db8ff', comptoir: '#ffd75e', atome: '#d7f23c',
  forge: '#7ddc8f', horloge: '#c79bff', chair: '#ff8a8a', maudit: '#d0506e', rebond: '#e8c9a0', spectre: '#e6ecff',
};

function icons(scene: Phaser.Scene): void {
  for (const [id, rows] of Object.entries(PIXEL_ICONS)) {
    make(scene, `icon-${id}`, 12, 12, (c) =>
      rows.forEach((line, y) => [...line].forEach((ch, x) => ch !== '.' && px(c, PALETTE[ch], x, y))));
  }
  for (const [id, spec] of Object.entries(RECT_ICONS)) make(scene, `icon-${id}`, 12, 12, (c) => rects(c, spec, PALETTE));
  for (const [id, rows] of Object.entries(EMBLEMS)) make(scene, `emblem-${id}`, 7, 7, (c) => bitmap(c, rows, '#ffffff'));
  // L'icône d'une relique porte son identifiant. Celle d'un duo réunit les emblèmes de ses deux familles.
  for (const u of UPGRADES) {
    if (isDuo(u)) {
      make(scene, `icon-${u.id}`, 12, 12, (c) =>
        u.families.forEach((f, i) => bitmap(c, EMBLEMS[f], FAMILY_HEX[f], i * 5, i * 5)));
    } else if (u.id.startsWith('t-')) {
      // Talisman : l'emblème de sa famille, planté sur un piquet.
      make(scene, `icon-${u.id}`, 12, 12, (c) => {
        rects(c, 'T5,8,2,4 t5,8,1,4 k1,0,10,9 k0,1,12,7 w1,8,1,2 w10,8,1,2', PALETTE);
        bitmap(c, EMBLEMS[u.families[0]], FAMILY_HEX[u.families[0]], 2, 1);
      });
    } else if (u.id === 'imprimante') {
      make(scene, 'icon-imprimante', 12, 12, (c) => c.drawImage(scene.textures.get('icon-multi').getSourceImage() as HTMLCanvasElement, 0, 0));
    } else if (u.id === 'parechocs') {
      make(scene, 'icon-parechocs', 12, 12, (c) => c.drawImage(scene.textures.get('icon-wide').getSourceImage() as HTMLCanvasElement, 0, 0));
    }
  }
}

/** Étapes de la carte, sur 16 × 16. */
const NODES = {
  combat: 'b1,4,6,4 c1,4,6,1 r8,4,7,4 o8,4,7,1 y1,9,3,4 w1,9,3,1 b5,9,6,4 c5,9,6,1 r12,9,3,4 o12,9,3,1',
  elite: 'r2,2,12,8 r1,4,14,4 R3,10,10,4 k3,5,4,3 k9,5,4,3 y4,6,2,1 y10,6,2,1 k7,9,2,2 w4,12,2,2 w7,12,2,2 w10,12,2,2 o1,0,2,4 o13,0,2,4',
  market: 'O1,1,14,3 y1,1,3,3 y7,1,2,3 y12,1,3,3 t2,4,1,10 t13,4,1,10 T1,9,14,5 t1,9,14,1 y4,6,3,3 c9,6,3,3 w4,6,1,1',
  camp: 'y7,2,2,3 o6,4,4,4 r5,6,6,4 y7,7,2,3 w7,8,2,1 G4,10,8,5 g4,10,8,1 k6,12,1,2 k9,12,1,2 T1,13,3,2 T12,13,3,2',
  event: 'P1,1,14,14 p1,1,14,1 p1,1,1,14 y5,3,6,2 y4,4,2,2 y10,4,2,4 y7,7,4,2 y7,8,2,3 y7,12,2,2',
  boss: 'y1,0,3,3 y12,0,3,3 y2,2,12,2 r1,4,14,6 k2,5,5,3 k9,5,5,3 c3,6,3,1 c10,6,3,1 b2,10,12,4 k4,11,8,2 o5,11,6,1 O2,14,3,2 O11,14,3,2',
  friend: 'P1,1,14,14 t5,4,6,6 k6,6,1,1 k9,6,1,1 b4,10,8,5',
} satisfies Record<NodeKind, string>;

function effects(scene: Phaser.Scene): void {
  for (const [id, spec] of Object.entries(NODES)) make(scene, `node-${id}`, 16, 16, (c) => rects(c, spec, PALETTE));
  for (const t of TALES) make(scene, `node-friend-${t.id}`, 16, 16, (c) => rects(c, `P0,0,16,16 ${t.face}`, PALETTE));
  // Les bonus tombent dans une caisse dorée, les malus dans un cadre rouge barré.
  make(scene, 'crate', 18, 18, (c) => rects(c, 'k1,0,16,18 k0,1,18,16 y1,1,16,16 x2,2,14,14 w1,1,16,1', { ...PALETTE, x: '#2a4a4c' }));
  make(scene, 'sheet', 13, 15, (c) => rects(c, 'k0,0,13,15 r1,1,11,13 w3,3,7,9 r4,4,1,2 r8,4,1,2 r5,5,3,2 r6,7,1,1 r5,8,3,1 r4,9,1,2 r8,9,1,2 r5,8,1,2 r7,8,1,2', PALETTE));
  make(scene, 'seed', 17, 17, (c) => rects(c, 'k5,0,7,17 k2,2,13,13 k0,5,17,7 l5,1,7,15 l3,3,11,11 l1,6,15,5 M4,4,9,9 m5,4,6,6 w6,5,2,2 k7,8,4,4 y8,9,2,2', PALETTE));
  make(scene, 'mold', 13, 13, (c) => rects(c, 'k3,0,7,13 k0,3,13,7 k1,1,11,11 r2,1,9,11 r1,2,11,9 M3,2,7,9 M2,3,9,7 m4,3,4,4 w5,4,1,1 l8,7,2,2 l4,8,1,1', PALETTE));
  make(scene, 'drum', 18, 24, (c) =>
    rects(c, 'k0,0,18,24 a1,1,16,22 b2,1,3,22 d14,1,3,22 d1,1,16,1 d1,8,16,1 d1,15,16,1 d1,22,16,1 y5,4,2,2 y10,11,2,2 o6,18,3,2', {
      ...PALETTE, a: '#7a4632', b: '#b0683f', d: '#4c2a24',
    }));
  make(scene, 'dot', 2, 2, (c) => px(c, '#ffffff', 0, 0, 2, 2));
  make(scene, 'glow', 64, 64, (c) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.3)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 64, 64);
  });
  make(scene, 'ring', 64, 64, (c) => {
    c.strokeStyle = '#ffffff';
    c.lineWidth = 5;
    c.beginPath();
    c.arc(32, 32, 28, 0, Math.PI * 2);
    c.stroke();
  });
}

function frescoes(scene: Phaser.Scene): void {
  for (const p of Object.values(PLACES)) {
    make(scene, `place-${p.id}`, 180, 96, (c) => rects(c, p.art, { a: '#3d6066', b: '#5f9490', c: '#c8e6c8' }, 3));
  }
}

function encounters(scene: Phaser.Scene): void {
  for (const [id, art] of Object.entries(ART)) make(scene, `story-${id}`, 180, 120, (c) => rects(c, art, PALETTE, 3));
  make(scene, 'hand', 13, 17, (c) => rects(c, 'o4,0,6,3 o2,3,10,6 o0,4,2,3 o2,9,3,8 o6,9,2,3 o9,9,2,3', PALETTE));
  make(scene, 'wall-brick', 60, 40, (c) => rects(c, 'k0,0,60,40 G1,1,58,38 g1,1,58,2 g1,1,2,38 k8,12,10,1 k18,12,1,5 k40,26,12,1 k40,22,1,5 g30,8,6,2 g12,30,8,2', PALETTE));
  for (const e of [...EVENTS, ...TALES]) make(scene, `event-${e.id}`, 180, 78, (c) => rects(c, e.art, PALETTE, 3));
}

export function createTextures(scene: Phaser.Scene): void {
  for (const id of ['noon', 'dusk', 'night'] as const) background(scene, id);
  dig(scene);
  for (const id of ['cave', 'roots'] as const) cave(scene, id);
  for (const id of ['hall', 'core'] as const) machinery(scene, id);
  frame(scene);
  bricks(scene);
  machines(scene);
  icons(scene);
  effects(scene);
  frescoes(scene);
  encounters(scene);
}

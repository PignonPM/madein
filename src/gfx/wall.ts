import type Phaser from 'phaser';
import { FAMILIES } from '../core/families';
import { WALL } from '../core/wall';

export const WALL_CELL = { x: 30, w: 60, h: 40 };

/** Le mur de neuf briques, et ce qu'il cache. Rend une brique par case, ou null là où elle est cassée. */
export function drawWall(scene: Phaser.Scene, top: number, broken: readonly number[]): (Phaser.GameObjects.Container | null)[] {
  const { x, w, h } = WALL_CELL;
  scene.add.image(120, top + h * 1.5, 'story-piece');
  return WALL.map(({ family }, i) => {
    if (broken.includes(i)) return null;
    return scene.add.container(x + (i % 3) * w, top + Math.floor(i / 3) * h, [
      scene.add.image(0, 0, 'wall-brick').setOrigin(0),
      scene.add.image(w / 2, h / 2, `emblem-${family}`).setScale(2).setTint(FAMILIES[family].color),
    ]);
  });
}

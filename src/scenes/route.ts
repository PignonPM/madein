import type Phaser from 'phaser';
import { newRun, type Phase, type RunState } from '../core/run';
import { FLOORS, kitOf, newDescent } from '../core/descent';
import { currentGear, persist, save } from '../core/save';
import { FAMILIES, type FamilyId } from '../core/families';
import { PORTAL, type Page } from '../core/story';
import type { IntroData } from './IntroScene';
import type { StoryData } from './StoryScene';

const SCENES: Record<Phase, string> = { map: 'Map', level: 'Level', reward: 'Upgrade', market: 'Upgrade', camp: 'Camp', event: 'Event' };

/** Écran qui correspond à l'état d'une run. */
export const sceneOf = (run: RunState): string => SCENES[run.phase];

/** Sauvegarde la run telle qu'elle est, pour pouvoir la reprendre ici. */
export function keep(run: RunState): void {
  save.run = run;
  persist();
}

/** Part pour une nouvelle run avec l'équipement choisi au campement. La toute première s'ouvre sur l'histoire. */
export function startRun(scene: Phaser.Scene): void {
  const run = () => newRun(Math.floor(Math.random() * 2 ** 31), save.known, currentGear(), save.tales);
  if (save.intro) scene.scene.start('Map', { run: run() });
  else {
    playIntro(scene, (s) => {
      save.intro = true;
      s.scene.start('Map', { run: run() });
    });
  }
}

/** Ouvre la descente là où elle en est, ou une nouvelle. */
export function enterDescent(scene: Phaser.Scene): void {
  if (!save.crossed) {
    save.crossed = true;
    persist();
    // Les victoires d'avant cette version n'ont pas laissé de marques : toutes les familles sont alors proposées.
    const offered = save.marks.length > 0 ? save.marks : (Object.keys(FAMILIES) as FamilyId[]);
    tell(scene, PORTAL, (s) => s.scene.start('Kit', { offered, all: true, then: enterDescent }), 'Un passage');
    return;
  }
  if (!save.descent) {
    save.descent = newDescent(Math.floor(Math.random() * 2 ** 31), save.kit);
    persist();
  }
  scene.scene.start('Descent', { mode: 'camp' });
}

/** Lance l'étage en cours de la descente. */
export function playFloor(scene: Phaser.Scene): void {
  const d = save.descent!;
  scene.scene.start('Portal', { kit: kitOf(d, save.kit), depth: FLOORS[d.floor].depth });
}

/** Joue la cinématique de début, puis passe à la suite. */
export function playIntro(scene: Phaser.Scene, then: IntroData['then']): void {
  scene.scene.start('Intro', { then } satisfies IntroData);
}

/** Montre des pages d'histoire, puis passe à la suite. */
export function tell(scene: Phaser.Scene, pages: readonly Page[], then: StoryData['then'], title?: string): void {
  scene.scene.start('Story', { pages, then, title } satisfies StoryData);
}

/** Donne un coup gagné contre le mur, s'il en reste un. */
export function strikeWall(scene: Phaser.Scene, then: StoryData['then']): void {
  if (save.strikes > 0) scene.scene.start('Story', { wall: true, then } satisfies StoryData);
  else then(scene);
}

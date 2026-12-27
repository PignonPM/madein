import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/press-start-2p/latin-ext-400.css';
import Phaser from 'phaser';
import { unlockAudio } from './audio/sfx';
import { updateTracks } from './audio/tracks';
import { H, W } from './config';
import { ArchiveScene } from './scenes/ArchiveScene';
import { BootScene } from './scenes/BootScene';
import { CampScene } from './scenes/CampScene';
import { DescentScene } from './scenes/DescentScene';
import { EndScene } from './scenes/EndScene';
import { EventScene } from './scenes/EventScene';
import { FactoryScene } from './scenes/FactoryScene';
import { IntroScene } from './scenes/IntroScene';
import { KitScene } from './scenes/KitScene';
import { LabScene } from './scenes/LabScene';
import { LevelScene } from './scenes/LevelScene';
import { MapScene } from './scenes/MapScene';
import { PortalScene } from './scenes/PortalScene';
import { SkyScene } from './scenes/SkyScene';
import { StoryScene } from './scenes/StoryScene';
import { TitleScene } from './scenes/TitleScene';
import { WorkshopScene } from './scenes/WorkshopScene';
import { UpgradeScene } from './scenes/UpgradeScene';

// Canevas proche de la résolution de l'écran : les pixels restent nets et réguliers, même à une échelle non entière.
const fit = Math.min(innerWidth / W, innerHeight / H) * devicePixelRatio;
const zoom = Math.min(5, Math.max(3, Math.ceil(fit)));

const touch = matchMedia('(pointer: coarse)').matches;

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: W * zoom,
  height: H * zoom,
  backgroundColor: '#17110f',
  pixelArt: true,
  banner: false,
  // Temps réel, sans lissage : la simulation avance déjà par pas fixes.
  fps: { smoothStep: false },
  audio: { noAudio: true },
  scale: { mode: Phaser.Scale.FIT, autoCenter: touch ? Phaser.Scale.CENTER_HORIZONTALLY : Phaser.Scale.CENTER_BOTH },
  scene: [BootScene, TitleScene, MapScene, LevelScene, CampScene, EventScene, UpgradeScene, EndScene, ArchiveScene, WorkshopScene, StoryScene, IntroScene, PortalScene, KitScene, DescentScene, FactoryScene, SkyScene, LabScene],
});

// Le premier geste, où qu'il tombe, ouvre le son et donc la musique du menu.
for (const gesture of ['pointerup', 'keydown']) addEventListener(gesture, unlockAudio);
game.events.on('step', updateTracks);
game.events.once('ready', () => {
  game.canvas.style.imageRendering = 'auto';
  if (!touch) return;
  // Sur un téléphone tout en hauteur, l'image monte un peu : le pouce a de la place sous la raquette.
  const lift = () => {
    const { canvas, scale } = game;
    canvas.style.marginTop = `${Math.max(0, Math.floor((scale.parentSize.height - scale.displaySize.height) * 0.3))}px`;
    scale.updateBounds();
  };
  game.scale.on('resize', lift);
  lift();
});

if (import.meta.env.DEV) Object.assign(window, { game });

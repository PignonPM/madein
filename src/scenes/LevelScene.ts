import Phaser from 'phaser';
import { playMusic, startMusic, stopMusic } from '../audio/music';
import { audioTime, sfx, unlockAudio } from '../audio/sfx';
import { MUSIC, playTrack, trackFailed } from '../audio/tracks';
import { BARRIER_Y, BRICK, FIELD, H, PADDLE_Y, START_LIVES, STEP, W } from '../config';
import { FAMILIES, type FamilyId } from '../core/families';
import { paddleById } from '../core/meta';
import type { Place } from '../core/places';
import { powerById, type PowerId } from '../core/powers';
import { Rng, deriveSeed } from '../core/rng';
import { MAP_ROWS } from '../core/map';
import { skyAt } from '../core/chapters';
import { bestFamilies, currentLevel, currentNode, isBoss, isFinal, maxLives, openShop, recordFight, revive, scoreLevel, seedOf, statsOf, type RunState } from '../core/run';
import { clock } from '../core/score';
import { PORTAL_WINS, discover, endRun, openAct, persist, save } from '../core/save';
import { BEAM_HALF, EYE_COOLDOWN, JAM_TIME, SLEEP_TIME, World, type Brick, type Source, type WorldEvent } from '../core/world';
import { brickColor, brickTexture } from '../gfx/textures';
import { showBag, showHelp } from '../gfx/details';
import { COLORS, button, cipherText, coins, reducedMotion, revives, setupCamera, text } from '../gfx/ui';
import { AFTER_BOSS, DEFEAT, OMENS, TOUR, TRACES } from '../core/story';
import { wrap } from '../core/wrap';
import { Thumb } from '../input/thumb';
import { enterDescent, strikeWall, tell } from './route';

const KEYBOARD_SPEED = 280;
/** Nombre d'étapes accompagnées de conseils. */
const COACHED_ROWS = 3;
/** Vitesse du ralenti, et sa durée totale par niveau en secondes. */
const SLOW_MOTION = 0.3;
const SLOW_BUDGET = 1.6;
/** Zone où glisser le doigt, sous la raquette. */
const SLIDE = { x: 14, y: 380, w: 212, h: 46 };
const PAUSE_ZONE = { x: 200, h: 30 };
/** Bouton de l'oeil du dedans, sous le pouce droit. */
const EYE = { x: 212, y: 411, r: 15 };
const LASTING = ['wide', 'big', 'fire', 'laser', 'bolt', 'power', 'robot', 'arm', 'slow', 'magnet', 'shield'] as const;
/** Teintes d'une brique en feu, irradiée, les deux, ou protégée par un générateur. */
const TINT = { burn: 0xff9a4a, dose: 0xc8ff50, both: 0xffe14a, guard: 0x8fc4ff };

/** Couleur de chaque origine de dégâts : on voit quelle famille frappe. */
const HIT_COLOR: Partial<Record<Source, number>> = {
  arc: FAMILIES.courant.color, fire: FAMILIES.brasier.color, blast: FAMILIES.brasier.color, nuke: FAMILIES.atome.color,
  spore: FAMILIES.souche.color, shot: FAMILIES.atelier.color, wave: FAMILIES.rebond.color, ghost: FAMILIES.spectre.color,
};
/** Durée de l'éclat coloré d'une brique frappée, en secondes, puis nombre d'éclats affichés à la fois. */
const GLINT = 0.18;
const MAX_FLASHES = 40;
/** Arrêt sur image d'un coup réussi, puis repos avant le suivant. */
const HIT_STOP = 0.05;
const HIT_STOP_REST = 0.35;
/** Les identifiants des halos suivent ceux des balles, bien au-dessus de tous les autres. */
const HALO = 1e7;

/** Affiche un niveau et transmet les commandes du joueur à la simulation. */
export class LevelScene extends Phaser.Scene {
  private run!: RunState;
  /** État au début du niveau : c'est lui qui est sauvegardé, et que rejoue une relance. */
  private start!: RunState;
  private world!: World;
  private accumulator = 0;
  private tick = 0;
  /** Morceau du niveau, ou null pour la musique synthétisée. */
  private track: string | null = null;
  private paused = false;
  private finished = false;
  private slowLeft = SLOW_BUDGET;
  /** Vies perdues dans ce niveau : à zéro, le butin compte une carte de plus. */
  private hurtHere = 0;
  /** Le coup de raquette a été expliqué dans ce niveau. */
  private taught = false;
  /** Recul de la raquette après un coup, de 1 à 0. */
  private kick = 0;
  /** Effets redessinés à chaque image : flammes, doses, éclats, auras. */
  private fx!: Phaser.GameObjects.Graphics;
  private glints = new Map<number, { color: number; t: number }>();
  private flashes = 0;
  /** Dernier affichage de chaque emblème, et place du prochain. */
  private shown = new Map<FamilyId, number>();
  private emblems = 0;
  private stack = 0;
  private announcedAt = -Infinity;
  private hold = 0;
  private thumb = new Thumb();
  /** Zone de glisse, visible au début de la run jusqu'à la première vraie glissade. */
  private slide: Phaser.GameObjects.GameObject[] = [];
  private slid = 0;
  /** Nuit du dernier boss : seules la raquette, les balles et le coeur éclairent. */
  private night: Phaser.GameObjects.Graphics | null = null;
  private seriesText!: Phaser.GameObjects.BitmapText;
  /** Compteurs des façons de jouer : boulons à la suite, braises en réserve. */
  private counters: { family: FamilyId; label: Phaser.GameObjects.BitmapText; value: () => string }[] = [];
  /** Dernier multiplicateur entendu. */
  private streak = 1;
  private calm = false;
  /** Conseils à l'écran : seulement au début de la toute première run. Ensuite, ils se relisent dans l'aide. */
  private coaching = false;
  /** Vrai si l'appui en cours a commencé dans la zone de jeu. */
  private pressInField = false;

  private place!: Place;
  private belts: Readonly<Record<number, number>> = {};
  private fresco!: Phaser.GameObjects.Image;
  private brickImages = new Map<number, { img: Phaser.GameObjects.Image; crack?: Phaser.GameObjects.Image; state: string }>();
  private sprites = new Map<number, Phaser.GameObjects.Image>();
  private paddleParts!: { left: Phaser.GameObjects.Image; mid: Phaser.GameObjects.TileSprite; right: Phaser.GameObjects.Image };
  private barrier!: Phaser.GameObjects.Rectangle;
  private landing!: Phaser.GameObjects.Image;
  /** Voile violet quand le temps ralentit ou s'arrête. */
  private veil!: Phaser.GameObjects.Rectangle;
  private eye: { ring: Phaser.GameObjects.Graphics; icon: Phaser.GameObjects.Image } | null = null;
  private beam!: Phaser.GameObjects.Graphics;
  private bossBar: Phaser.GameObjects.Rectangle | null = null;
  private coinIcon!: Phaser.GameObjects.Image;
  private jamBar!: Phaser.GameObjects.Rectangle;
  /** Le premier papier du niveau s'accompagne d'un avertissement. */
  private warned = false;
  /** Bonus déjà expliqués pendant ce niveau. */
  private told = new Set<PowerId>();
  private notice: Phaser.GameObjects.GameObject[] = [];
  /** Emblème et valeur de la ferveur, visibles dès qu'un objet du Bounce est porté. */
  private fervor: { icon: Phaser.GameObjects.Image; count: Phaser.GameObjects.BitmapText } | null = null;
  private coinText!: Phaser.GameObjects.BitmapText;
  private shards!: Phaser.GameObjects.Particles.ParticleEmitter;
  private trail!: Phaser.GameObjects.Particles.ParticleEmitter;
  private hearts: Phaser.GameObjects.Image[] = [];
  private clockText!: Phaser.GameObjects.BitmapText;
  private comboText!: Phaser.GameObjects.BitmapText;
  private hint!: Phaser.GameObjects.BitmapText;
  private powerIcons = new Map<string, { icon: Phaser.GameObjects.Image; count: Phaser.GameObjects.BitmapText }>();
  private pauseMenu: Phaser.GameObjects.GameObject[] = [];
  private keys?: Record<'left' | 'right' | 'q' | 'd', Phaser.Input.Keyboard.Key>;

  constructor() {
    super('Level');
  }

  create({ run }: { run: RunState }): void {
    // Copie de travail : quitter en cours de niveau revient au début, sauf pour les vies perdues.
    this.start = run;
    this.run = structuredClone(run);
    this.accumulator = 0;
    this.paused = false;
    this.finished = false;
    this.pressInField = false;
    this.warned = false;
    this.slowLeft = SLOW_BUDGET;
    this.streak = 1;
    this.hurtHere = 0;
    this.taught = false;
    this.kick = 0;
    this.hold = 0;
    this.flashes = 0;
    this.glints.clear();
    this.shown.clear();
    this.announcedAt = -Infinity;
    this.thumb = new Thumb();
    this.slid = 0;
    this.night = null;
    // Les boss gardent la musique du jeu, qui suit leur colère. Elle remplace aussi un morceau introuvable.
    this.track = isBoss(run) ? null : MUSIC.fights[(run.chapter - 1) % MUSIC.fights.length];
    playTrack(this.track);
    startMusic(run.chapter, isBoss(run));
    this.events.once('shutdown', stopMusic);
    this.told.clear();
    this.notice = [];
    this.calm = reducedMotion();
    this.coaching = save.runs === 0 && run.chapter === 1 && run.row < COACHED_ROWS;
    this.brickImages.clear();
    this.sprites.clear();
    this.powerIcons.clear();
    this.hearts = [];
    this.pauseMenu = [];

    const level = currentLevel(run);
    this.place = level.place;
    this.belts = level.belts;
    this.world = new World(level, statsOf(run), new Rng(deriveSeed(seedOf(run), run.row, `world${run.col}`)), run.coins);

    setupCamera(this);
    this.add.image(0, 0, `bg-${skyAt(run.chapter, run.row, MAP_ROWS)}`).setOrigin(0);
    this.createAir();
    this.createField();
    this.createHud();
    this.showSlide();
    this.listen();
    if (run.lives <= 0) this.fall();
  }

  // --- Mise en place --------------------------------------------------------

  /** L'air du chapitre : sable qui file, poussière de spores sous terre, étincelles des machines. */
  private createAir(): void {
    if (this.calm) return;
    const air = [
      { x: { min: -20, max: 0 }, y: { min: 40, max: 420 }, speedX: { min: 70, max: 130 }, speedY: { min: -6, max: 10 }, lifespan: 3200, frequency: 90, tint: 0xe8c98a, alpha: { start: 0.4, end: 0 } },
      { x: { min: 14, max: 226 }, y: { min: 30, max: 60 }, speedX: { min: -8, max: 8 }, speedY: { min: 12, max: 30 }, lifespan: 9000, frequency: 260, tint: 0xa5e0c8, alpha: { start: 0.6, end: 0 } },
      { x: { min: 14, max: 226 }, y: { min: 400, max: 430 }, speedX: { min: -12, max: 12 }, speedY: { min: -70, max: -30 }, lifespan: 4200, frequency: 150, tint: 0xffc060, alpha: { start: 0.65, end: 0 } },
    ][(this.run.chapter - 1) % 3];
    this.add.particles(0, 0, 'dot', { scale: { min: 0.4, max: 0.9 }, ...air });
  }

  /** Une piste sombre et des flèches sous chaque rangée qui avance. */
  private createBelts(): void {
    const g = this.add.graphics();
    for (const [row, dir] of Object.entries(this.belts)) {
      const y = BRICK.top + Number(row) * BRICK.h;
      g.fillStyle(COLORS.dark, 0.6).fillRect(FIELD.left, y - 1, FIELD.right - FIELD.left, BRICK.h + 2);
      g.fillStyle(0xffd75e, 0.5);
      for (let x = FIELD.left + 10; x < FIELD.right; x += 20) for (let i = 0; i < 4; i++) g.fillRect(x + (dir > 0 ? i : -i), y + 1 + i, 1, 8 - 2 * i);
    }
  }

  private createField(): void {
    // Le lieu du passé apparaît derrière les briques à mesure qu'elles tombent.
    this.fresco = this.add.image(W / 2, isBoss(this.run) ? 200 : 96, `place-${this.place.id}`).setAlpha(0.45);
    // La main peinte montre le bas, de mur en mur.
    if (!isBoss(this.run)) this.add.image(46 + ((this.run.row * 53) % 150), 318, 'hand').setScale(2).setAlpha(0.3);
    this.createBelts();
    for (const b of this.world.bricks) this.addBrick(b, b.row * 35 + b.col * 12);
    this.fx = this.add.graphics().setDepth(3);
    this.beam = this.add.graphics().setDepth(4);
    this.barrier = this.add.rectangle(W / 2, BARRIER_Y, FIELD.right - FIELD.left, 2, 0xf58ac4).setVisible(false);
    this.trail = this.add.particles(0, 0, 'dot', {
      lifespan: 220, scale: { start: 1.6, end: 0.2 }, alpha: { start: 0.55, end: 0 }, emitting: false,
    });
    const skin = paddleById(this.run.gear.paddle).id;
    this.paddleParts = {
      left: this.add.image(0, PADDLE_Y - 1, `paddle-cap-${skin}`).setOrigin(0),
      mid: this.add.tileSprite(0, PADDLE_Y - 1, 10, 10, `paddle-mid-${skin}`).setOrigin(0),
      right: this.add.image(0, PADDLE_Y - 1, `paddle-cap-${skin}`).setOrigin(0).setFlipX(true),
    };
    this.landing = this.add.image(0, PADDLE_Y - 7, 'landing').setDepth(3).setVisible(false);
    this.veil = this.add.rectangle(0, 0, W, H, 0x6a4ac8, 0.28).setOrigin(0).setDepth(9).setVisible(false);
    this.jamBar = this.add.rectangle(0, PADDLE_Y + 14, 40, 2, COLORS.red).setOrigin(0, 0.5).setDepth(5).setVisible(false);
    this.shards = this.add.particles(0, 0, 'dot', {
      speed: { min: 25, max: 95 }, gravityY: 220, lifespan: { min: 250, max: 550 },
      scale: { start: 1.5, end: 0.4 }, emitting: false,
    }).setDepth(5);
    this.add.image(0, 0, `frame-${((this.run.chapter - 1) % 3) + 1}`).setOrigin(0).setDepth(10);
  }

  private addBrick(b: Brick, delay: number): void {
    const img = this.add.image(b.x + b.w / 2, b.y + b.h / 2, b.kind === 'core' ? `brick-${this.world.boss!.look}` : brickTexture(b, ((this.run.chapter - 1) % 3) + 1)).setDepth(1);
    this.brickImages.set(b.id, { img, state: '' });
    if (this.calm) return;
    img.setScale(0);
    this.tweens.add({ targets: img, scale: 1, delay, duration: 180, ease: 'Back.out' });
  }

  private createHud(): void {
    for (let i = 0; i < 6; i++) this.hearts.push(this.add.image(9 + i * 11, 11, 'icon-heart').setDepth(11));
    this.clockText = text(this, 206, 11, '0:00', { origin: [1, 0.5] }).setDepth(11);
    const purse = coins(this, 82, 11, this.run.coins);
    this.coinIcon = purse.icon.setDepth(11);
    const charges = revives(this, 128, 11, this.run.revives);
    charges.icon.setDepth(11);
    charges.label.setDepth(11);
    this.coinText = purse.label.setDepth(11);
    const g = this.add.graphics().setDepth(11);
    g.fillStyle(COLORS.ink).fillRect(222, 6, 3, 10).fillRect(228, 6, 3, 10);
    this.comboText = text(this, 120, PADDLE_Y - 60, '', { origin: [0.5, 0.5], scale: 2, color: COLORS.gold }).setAlpha(0);

    this.bossBar = null;
    if (isBoss(this.run)) {
      this.add.rectangle(W / 2, 33, 204, 6, COLORS.dark).setDepth(11);
      this.bossBar = this.add.rectangle(20, 33, 200, 4, COLORS.red).setOrigin(0, 0.5).setDepth(11);
    }
    for (const id of LASTING) {
      this.powerIcons.set(id, {
        icon: this.add.image(0, 420, `icon-${powerById(id).icon}`).setDepth(11).setVisible(false),
        count: text(this, 0, 420, '', { origin: [0, 0.5], color: COLORS.gold }).setDepth(11).setVisible(false),
      });
    }
    this.fervor = null;
    if (this.world.fervorMax > 0) {
      this.fervor = {
        icon: this.add.image(17, 390, 'emblem-rebond').setTint(FAMILIES.rebond.color).setDepth(11),
        count: text(this, 25, 391, '0', { origin: [0, 0.5] }).setDepth(11),
      };
    }
    this.seriesText = text(this, 222, 391, '', { origin: [1, 0.5], color: COLORS.gold }).setDepth(11);
    const { style } = statsOf(this.run);
    this.counters = [
      ...(style.comptoir > 0 ? [{ family: 'comptoir' as const, value: () => `${this.world.purse}/${this.world.jackpot}` }] : []),
      ...(style.brasier > 0 ? [{ family: 'brasier' as const, value: () => String(this.world.hot) }] : []),
      ...(style.chair > 0 ? [{ family: 'chair' as const, value: () => String(Math.floor(this.world.growth)) }] : []),
      ...(style.forge > 0 ? [{ family: 'forge' as const, value: () => `×${this.world.smashes}` }] : []),
    ].map((c, i) => {
      const x = (this.fervor ? 58 : 17) + i * 40;
      this.add.image(x, 390, `emblem-${c.family}`).setTint(FAMILIES[c.family].color).setDepth(11);
      return { ...c, label: text(this, x + 7, 391, '', { origin: [0, 0.5] }).setDepth(11) };
    });
    this.eye = null;
    if (this.run.owned.oeil) {
      this.eye = { ring: this.add.graphics().setDepth(11), icon: this.add.image(EYE.x, EYE.y, 'icon-oeil').setScale(1.5).setDepth(12) };
    }
    const touch = matchMedia('(pointer: coarse)').matches;
    this.hint = text(this, 120, 300, touch ? 'Glisse, puis relâche' : 'Clic ou espace', { origin: [0.5, 0.5] }).setDepth(11);

    const trace = save.wall.length > 0 ? TRACES[this.place.id] ?? '' : '';
    const title = [
      text(this, 120, 226, currentNode(this.run)?.kind === 'elite' ? 'Élite' : `Chapitre ${this.run.chapter}, étape ${this.run.row + 1}/${MAP_ROWS}`, { origin: [0.5, 0.5], color: COLORS.dim }),
      text(this, 120, 242, this.place.folk, { origin: [0.5, 0.5], color: COLORS.gold }),
      cipherText(this, 120, 260, `{${this.place.old}}`, { origin: [0.5, 0.5], color: COLORS.cyan }),
      // Une autre main a écrit dessous, dans les derniers temps.
      cipherText(this, 120, 276, trace, { origin: [0.5, 0], maxWidth: 212, align: 'center' }),
    ].map((t) => t.setDepth(11));
    this.tweens.add({
      targets: title, alpha: 0, delay: trace ? 3400 : 2400, duration: 500, onComplete: () => title.forEach((t) => t.destroy()),
    });
    this.refreshHud();
  }

  /** Montre où poser le doigt, au tout début de la run : la raquette reste visible. */
  private showSlide(): void {
    this.slide = [];
    if (!matchMedia('(pointer: coarse)').matches || this.run.chapter > 1 || this.run.row > 0) return;
    const g = this.add.graphics().setDepth(11);
    g.fillStyle(COLORS.dark, 0.6).fillRect(SLIDE.x, SLIDE.y, SLIDE.w, SLIDE.h).lineStyle(1, COLORS.gold, 0.9).strokeRect(SLIDE.x + 0.5, SLIDE.y + 0.5, SLIDE.w - 1, SLIDE.h - 1);
    g.fillStyle(COLORS.gold);
    for (let i = 0; i < 6; i++) g.fillRect(SLIDE.x + 8 + i, SLIDE.y + 23 - i, 1, 2 * i + 1).fillRect(SLIDE.x + SLIDE.w - 9 - i, SLIDE.y + 23 - i, 1, 2 * i + 1);
    this.slide = [g, text(this, 120, SLIDE.y + 23, 'Glisse ton doigt ici', { origin: [0.5, 0.5], color: COLORS.gold }).setDepth(11)];
    if (!this.calm) this.tweens.add({ targets: this.slide, alpha: 0.55, duration: 700, yoyo: true, repeat: -1 });
  }

  private hideSlide(): void {
    if (this.slide.length === 0) return;
    const parts = this.slide;
    this.slide = [];
    this.tweens.killTweensOf(parts);
    this.tweens.add({ targets: parts, alpha: 0, duration: 400, onComplete: () => parts.forEach((o) => o.destroy()) });
  }

  private listen(): void {
    // On écoute toute la fenêtre : le doigt ou la souris peut sortir du canevas sans perdre la raquette.
    const toGame = (e: PointerEvent) => {
      const r = this.game.canvas.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    };
    const move = (e: PointerEvent) => {
      if (this.paused || !e.isPrimary) return;
      const p = toGame(e);
      if (e.pointerType === 'mouse') {
        this.world.movePaddle(p.x);
        return;
      }
      if (!this.pressInField) return;
      // Au doigt, la raquette suit le glissé, où que le doigt se pose. Un geste vif vers le haut donne un coup.
      const { dx, flick } = this.thumb.drag(p.x, p.y, performance.now());
      this.world.movePaddle(this.world.aim + dx);
      this.slid += Math.abs(dx);
      if (this.slid > 60) this.hideSlide();
      if (flick) this.swing();
    };
    const down = (e: PointerEvent) => {
      const p = toGame(e);
      const onEye = this.eye !== null && Math.hypot(p.x - EYE.x, p.y - EYE.y) < EYE.r + 7;
      unlockAudio();
      if (onEye || e.button === 2) {
        this.useEye();
        return;
      }
      // Un second doigt, ou un clic pendant le jeu : coup de raquette.
      if (!e.isPrimary) {
        this.swing();
        return;
      }
      const onPause = p.y < PAUSE_ZONE.h && p.x > PAUSE_ZONE.x;
      this.pressInField = !this.paused && !onPause;
      if (this.pressInField && e.pointerType !== 'mouse') this.thumb.press(p.x, p.y, performance.now());
      else if (this.pressInField) {
        this.world.movePaddle(p.x);
        this.swing();
      }
      else if (onPause) this.setPaused(true);
    };
    const up = (e: PointerEvent) => {
      const tap = e.isPrimary && this.thumb.release(performance.now());
      if (e.isPrimary && this.pressInField && !this.paused && !this.finished) {
        if (this.world.canLaunch) this.world.launch();
        else if (tap) this.swing();
      }
      this.pressInField = false;
    };
    const hide = () => {
      if (document.hidden) this.setPaused(true);
    };
    const blur = () => this.setPaused(true);
    // Le clic droit sert à l'oeil du dedans : pas de menu du navigateur en plein combat.
    const menu = (e: Event) => e.preventDefault();
    addEventListener('contextmenu', menu);
    addEventListener('pointermove', move);
    addEventListener('pointerdown', down);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    addEventListener('blur', blur);
    document.addEventListener('visibilitychange', hide);
    this.events.once('shutdown', () => {
      removeEventListener('pointermove', move);
      removeEventListener('pointerdown', down);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
      removeEventListener('blur', blur);
      removeEventListener('contextmenu', menu);
      document.removeEventListener('visibilitychange', hide);
    });

    const kb = this.input.keyboard;
    if (!kb) return;
    this.keys = kb.addKeys({ left: 'LEFT', right: 'RIGHT', q: 'Q', d: 'D' }) as LevelScene['keys'];
    kb.on('keydown-SPACE', () => {
      unlockAudio();
      if (this.paused || this.finished) return;
      if (this.world.canLaunch) this.world.launch();
      else this.swing();
    });
    kb.on('keydown-UP', () => this.swing());
    kb.on('keydown-E', () => this.useEye());
    const toggle = () => this.setPaused(!this.paused);
    kb.on('keydown-ESC', toggle);
    kb.on('keydown-P', toggle);
  }

  private swing(): void {
    if (!this.paused && !this.finished && !this.world.canLaunch) this.world.swing();
  }

  private useEye(): void {
    if (!this.paused && !this.finished) this.world.stopTime();
  }

  // --- Boucle ---------------------------------------------------------------

  update(_time: number, deltaMs: number): void {
    if (this.paused) return;
    let dt = Math.min(deltaMs / 1000, 0.05);
    const now = audioTime();
    if (now !== null && (this.track === null || trackFailed(this.track))) playMusic(now, this.intensity());
    // Ralenti avant le dernier choc, avec une réserve par niveau pour ne jamais lasser.
    if (!this.finished && !this.calm && this.slowLeft > 0 && this.world.climax) {
      this.slowLeft -= dt;
      dt *= SLOW_MOTION;
    }
    // Un coup réussi fige l'image un instant : on sent le choc.
    this.hold -= dt;
    if (this.hold > 0) dt *= 0.08;
    if (!this.finished) {
      const dir = (this.keys?.right.isDown || this.keys?.d.isDown ? 1 : 0) - (this.keys?.left.isDown || this.keys?.q.isDown ? 1 : 0);
      if (dir !== 0) this.world.movePaddle(this.world.aim + dir * KEYBOARD_SPEED * dt);
      this.accumulator += dt;
      while (this.accumulator >= STEP && !this.finished) {
        this.accumulator -= STEP;
        this.world.step(STEP);
        this.flushEvents();
      }
    }
    const time = clock(this.world.time);
    if (this.clockText.text !== time) this.clockText.setText(time);
    this.draw();
  }

  /** Tension du moment, de 0 à 3 : la musique suit la série, la surchauffe et la colère du boss. */
  private intensity(): number {
    const w = this.world;
    if (this.finished) return 0;
    const combo = w.combo >= 20 ? 2 : w.combo >= 8 ? 1 : 0;
    return Math.min(3, combo + (w.boss ? 1 + w.phase : 1) + (w.overheat > 0 ? 1 : 0));
  }

  private flushEvents(): void {
    const events = this.world.events;
    this.world.events = [];
    for (const e of events) this.handle(e);
  }

  private handle(e: WorldEvent): void {
    switch (e.type) {
      case 'wall': sfx.wall(); break;
      case 'serve':
        sfx.paddle();
        if (this.coaching && !this.taught) {
          this.taught = true;
          const touch = matchMedia('(pointer: coarse)').matches;
          this.floatLabel(120, 300, touch ? 'Glisse le doigt vers le haut\nquand la balle arrive :\ncoup plus fort !' : 'Clique quand la balle\narrive : coup plus fort !', COLORS.gold, 4200);
        }
        break;
      case 'swing': this.kick = 1; sfx.swing(); break;
      case 'smash':
        sfx.smash();
        this.kick = 1;
        if (!this.calm && this.hold < -HIT_STOP_REST) this.hold = HIT_STOP;
        // Plus la suite de coups est longue, plus l'éclat est grand.
        this.shockwave(e.x, e.y, 0xffd75e, 2.4 + 0.4 * Math.min(6, e.series - 1));
        this.flash(e.x, e.y, 0xffd75e, 1 + 0.15 * Math.min(6, e.series - 1));
        this.burst(e.x, e.y, 0xffd75e, 14);
        if (e.series > 1) this.floatLabel(e.x, e.y - 14, `Coup ×${e.series}`, COLORS.gold, 600);
        break;
      case 'miss': this.floatLabel(e.x, e.y - 12, 'Série /2', COLORS.dim, 700); break;
      case 'back': this.burst(e.x, e.y, 0xffffff, 3); break;
      case 'boing':
        sfx.wall();
        this.flash(e.x, e.y, 0xf5873a, 0.4);
        break;
      case 'recall':
        sfx.haste();
        this.shockwave(e.x, e.y, FAMILIES.spectre.color, 4);
        break;
      case 'haunt':
        sfx.spore();
        this.flash(e.x, e.y, FAMILIES.spectre.color, 0.7);
        break;
      case 'knock':
        sfx.wave();
        for (const h of e.hits) {
          this.flash(h.x, h.y, FAMILIES.spectre.color, 0.8);
          this.shockwave(h.x, h.y, FAMILIES.spectre.color, 0.7);
        }
        break;
      case 'style': this.showStyle(e.family); break;
      case 'ember':
        sfx.power();
        this.burst(e.x, e.y, 0xf5873a, 10);
        break;
      case 'jackpot':
        sfx.streak(8);
        this.floatLabel(120, 250, 'Jackpot !', COLORS.gold, 1200);
        this.shockwave(e.x, e.y, FAMILIES.comptoir.color, 4);
        this.burst(e.x, e.y, FAMILIES.comptoir.color, 24);
        break;
      case 'sacrifice':
        this.flash(e.x, e.y, FAMILIES.maudit.color, 2.2);
        this.shockwave(e.x, e.y, FAMILIES.maudit.color, 4);
        this.burst(e.x, e.y, FAMILIES.maudit.color, 20);
        break;
      case 'warp':
        sfx.spore();
        for (const p of [e.from, e.to]) this.flash(p.x, p.y, 0x7de8e0, 0.5);
        break;
      case 'open':
        sfx.phase();
        this.floatLabel(120, 230, 'Les grilles s\'ouvrent', COLORS.gold, 1300);
        for (const b of e.bricks) {
          this.burst(b.x + b.w / 2, b.y + b.h / 2, brickColor(b), 5);
          const view = this.brickImages.get(b.id);
          if (view) this.tweens.killTweensOf(view.img);
          view?.img.destroy();
          this.brickImages.delete(b.id);
        }
        break;
      case 'paddle': sfx.paddle(); break;
      case 'shieldUsed':
        sfx.clang();
        this.burst(e.x, e.y, 0xf58ac4, 14);
        break;
      case 'clang': sfx.clang(); break;
      case 'hit': {
        sfx.hit();
        this.glint(e.brick, e.source);
        const img = this.brickImages.get(e.brick.id)?.img;
        this.burst(e.brick.x + e.brick.w / 2, e.brick.y + e.brick.h / 2, brickColor(e.brick), 2);
        if (img && !this.calm && !this.tweens.isTweening(img)) {
          // Les grandes pièces du boss tremblent moins que les petites briques.
          if (e.brick.w > BRICK.w) img.setScale(1.03, 0.96);
          else img.setScale(1.15, 0.75);
          this.tweens.add({ targets: img, scale: 1, duration: 110 });
        }
        break;
      }
      case 'break': {
        sfx.break(this.world.combo);
        this.run.bricks++;
        const view = this.brickImages.get(e.brick.id);
        if (view) {
          this.tweens.killTweensOf(view.img);
          view.img.destroy();
          view.crack?.destroy();
        }
        this.brickImages.delete(e.brick.id);
        this.burst(e.brick.x + e.brick.w / 2, e.brick.y + e.brick.h / 2, HIT_COLOR[e.source] ?? brickColor(e.brick), 7);
        if (HIT_COLOR[e.source]) this.flash(e.brick.x + e.brick.w / 2, e.brick.y + e.brick.h / 2, HIT_COLOR[e.source]!, 0.45);
        this.glints.delete(e.brick.id);
        this.showCombo();
        break;
      }
      case 'wave':
        sfx.wave();
        // Une grande onde se voit de loin.
        this.shockwave(e.x, e.y, FAMILIES.rebond.color, Math.min(9, 2 + e.hits.length * 0.35));
        for (const h of e.hits) this.flash(h.x, h.y, FAMILIES.rebond.color, 0.5);
        break;
      case 'blast':
        sfx.blast();
        this.flash(e.x, e.y, 0xf5873a, 1.5);
        this.shockwave(e.x, e.y, 0xff9a4a, 1.2);
        this.burst(e.x, e.y, 0xffd75e, 14);
        break;
      case 'nuke':
        sfx.nuke();
        this.flash(e.x, e.y, 0xd7f23c, 2.8);
        this.shockwave(e.x, e.y, 0xfff6e0, 3.4);
        this.shockwave(e.x, e.y, FAMILIES.atome.color, 2.2);
        this.burst(e.x, e.y, 0xd7f23c, 30);
        break;
      case 'arc':
        sfx.arc();
        for (let i = 1; i < e.path.length; i++) this.drawBolt(e.path[i - 1], e.path[i]);
        break;
      case 'coin':
        sfx.coin();
        this.run.coins = this.world.coins;
        this.coinText.setText(String(this.world.coins));
        this.payCoin(e.x, e.y, e.value);
        break;
      case 'crit':
        this.flash(e.x, e.y, 0xff8a8a, 1);
        this.slash(e.x, e.y);
        this.burst(e.x, e.y, 0xffffff, 6);
        break;
      case 'freeze': sfx.freeze(); break;
      case 'slow': sfx.freeze(); break;
      case 'haste':
        sfx.haste();
        break;
      case 'saved':
        sfx.haste();
        this.floatLabel(e.x, e.y, 'Non.', FAMILIES.spectre.color);
        break;
      case 'rewind':
        sfx.freeze();
        this.shockwave(e.x, e.y, FAMILIES.horloge.color);
        this.floatLabel(120, 250, 'Le temps remonte', FAMILIES.horloge.color, 1400);
        break;
      case 'spore':
        sfx.spore();
        this.flash(e.x, e.y, FAMILIES.souche.color, 0.5);
        break;
      case 'robot': sfx.paddle(); break;
      case 'grow': this.addBrick(e.brick, 0); break;
      case 'phase':
        sfx.phase();
        this.floatLabel(120, 230, this.world.boss!.cries[e.phase - 1], COLORS.red, 1500);
        break;
      case 'wave_in':
        sfx.phase();
        for (const b of e.bricks) this.addBrick(b, b.row * 25 + b.col * 8);
        this.floatLabel(120, 210, e.n > 1 ? `Renfort ×${e.n}` : 'Un renfort descend', COLORS.gold, 1100);
        break;
      case 'parry':
      case 'seedBack':
        sfx.smash();
        this.kick = 1;
        this.shockwave(e.x, e.y, 0xffffff, 3);
        this.floatLabel(e.x, e.y - 12, 'Renvoyé !', COLORS.gold, 700);
        if (e.type === 'parry') {
          const core = this.world.core!;
          this.drawBolt(e, { x: core.x + core.w / 2, y: core.y + core.h / 2 });
        }
        break;
      case 'seedHit':
        sfx.nuke();
        this.flash(e.x, e.y, FAMILIES.souche.color, 3);
        this.shockwave(e.x, e.y, 0xffffff, 3);
        this.burst(e.x, e.y, 0xa8c83a, 24);
        this.floatLabel(120, 230, 'Son coeur s\'ouvre', COLORS.gold, 1200);
        break;
      case 'root':
        sfx.repair();
        this.burst(e.x, e.y, 0xa8c83a, 10);
        this.floatLabel(e.x, e.y - 10, 'Elle prend racine', COLORS.red, 1000);
        break;
      case 'fakeDeath': this.playDead(e.bricks); break;
      case 'awake': this.wakeUp(e.bricks); break;
      case 'beam':
        sfx.beam();
        this.burst(e.x, e.y, 0xffd75e, 20);
        break;
      case 'burned':
        this.run.coins = this.world.coins;
        this.coinText.setText(String(this.world.coins));
        this.floatLabel(e.x, e.y, '-5', COLORS.red);
        break;
      case 'blocked':
        sfx.clang();
        this.floatLabel(e.x, e.y, 'Bloqué', COLORS.cyan);
        break;
      case 'overheat':
        sfx.overheat();
        if (this.coaching) this.floatLabel(120, 220, e.level === 1 ? 'Surchauffe : +1 dégât' : `Surchauffe : +${e.level} dégâts`, COLORS.red, 1500);
        break;
      case 'power':
        sfx.power();
        this.announce(e.power, e.x, e.y);
        break;
      case 'shoot':
        sfx.shoot();
        this.flash(e.x, PADDLE_Y - 2, FAMILIES.atelier.color, 0.35);
        break;
      case 'spit': {
        sfx.spit();
        const img = this.brickImages.get(e.brick.id)?.img;
        if (img && !this.calm && !this.tweens.isTweening(img)) this.tweens.add({ targets: img, y: img.y + 2, duration: 60, yoyo: true });
        this.warn('Évite le papier !');
        break;
      }
      case 'rain':
        sfx.spit();
        this.warn('Évite la moisissure !');
        break;
      case 'jam':
        sfx.jam();
        if (this.coaching) this.floatLabel(e.x, e.y, 'Bourrage : raquette réduite', COLORS.red, 1500);
        this.burst(e.x, e.y, 0xe5484d, 12);
        break;
      case 'repair':
        sfx.repair();
        for (const b of e.healed) this.flash(b.x + b.w / 2, b.y + b.h / 2, 0x8fcf5b, 0.5);
        break;
      case 'lifeLost':
        this.run.lives--;
        this.hurtHere++;
        this.start.hurt = ++this.run.hurt;
        // Quitter puis revenir ne rend pas les vies.
        this.start.lives = this.run.lives;
        persist();
        sfx.lose();
        if (!this.calm) this.cameras.main.flash(160, 150, 50, 30);
        this.refreshHud();
        if (this.run.lives <= 0) this.fall();
        break;
      case 'cleared': this.finish(); break;
      case 'flee':
        sfx.wall();
        break;
    }
  }

  /** Plus de vies : un défibrillateur peut relancer le niveau, sinon la run s'arrête. */
  private fall(): void {
    this.finished = true;
    const end = () => {
      recordFight(this.run, this.world.time, this.world.dealt);
      const records = endRun(this.run, false);
      const lines = DEFEAT.filter((d) => save.wall.length >= d.from);
      const line = lines[Math.floor(Math.random() * lines.length)];
      // La première chute ouvre l'atelier.
      const tour = save.toured ? [] : TOUR;
      save.toured = true;
      persist();
      tell(this, [line, ...tour], (s) => s.scene.start('End', { run: this.run, won: false, records }));
    };
    if (this.start.revives <= 0) {
      this.time.delayedCall(700, end);
      return;
    }
    this.time.delayedCall(600, () => this.overlay(() => {
      const left = this.start.revives - 1;
      const icon = this.add.image(120, 120, 'icon-defib').setScale(5);
      if (!this.calm) this.tweens.add({ targets: icon, scale: 5.6, duration: 320, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      text(this, 120, 70, 'Ton coeur lâche', { origin: [0.5, 0.5], scale: 1, color: COLORS.red });
      text(this, 120, 172, `Le défibrillateur peut\nrelancer ce niveau\navec ${Math.min(maxLives(this.start), START_LIVES)} vies.`, { origin: [0.5, 0], align: 'center' });
      button(this, 232, 'Relancer le niveau', () => {
        if (!revive(this.start)) return;
        // La tentative perdue compte dans le bilan.
        recordFight(this.start, this.world.time, this.world.dealt);
        persist();
        sfx.nuke();
        this.scene.restart({ run: this.start });
      });
      text(this, 120, 276, left === 0 ? 'C\'est le dernier.' : `Il en restera ${left}.`, { origin: [0.5, 0.5], color: COLORS.dim });
      button(this, 306, 'Finir la run', end);
    }));
  }

  private finish(): void {
    this.finished = true;
    sfx.last();
    this.time.delayedCall(260, () => sfx.win());
    Object.assign(this.world, { balls: [], drops: [], shots: [], sheets: [] });
    this.draw();
    const { boss } = this.world;
    const elite = currentNode(this.run)?.kind === 'elite';
    // L'écran ne tremble qu'ici, quand tout s'écroule.
    if (boss) this.collapse(this.world.bricks);
    else this.shake(260, 0.01);
    const { fragments, scrap, isNew } = discover(this.run, this.place.id, boss ? 'boss' : elite ? 'elite' : 'combat');
    const points = scoreLevel(this.run, this.world.time, this.world.dealt, this.hurtHere);
    // Le lieu se révèle : c'est la récompense du niveau.
    this.tweens.add({ targets: this.fresco, alpha: 1, duration: 500 });
    // Sous la fresque, que le boss repousse plus bas.
    const y = boss ? 270 : 178;
    this.add.rectangle(120, y + 41, 232, 108, COLORS.dark, 0.7).setDepth(11);
    text(this, 120, y, boss ? boss.fall : isNew ? 'Lieu découvert' : 'Niveau réussi', { origin: [0.5, 0.5], color: COLORS.gold }).setDepth(12);
    cipherText(this, 120, y + 20, `{${this.place.old}}`, { origin: [0.5, 0.5], color: COLORS.cyan }).setDepth(12);
    text(this, 120, y + 32, `+${fragments} fragment${fragments > 1 ? 's' : ''}\n+${scrap} ferraille`, { origin: [0.5, 0], align: 'center' }).setDepth(12);
    text(this, 120, y + 66, `${clock(this.world.time)} : +${points.time} points\n${this.run.lives} vie${this.run.lives > 1 ? 's' : ''} : +${points.lives} points`, {
      origin: [0.5, 0], align: 'center', color: COLORS.gold,
    }).setDepth(12);
    if (isFinal(this.run)) {
      const records = endRun(this.run, true);
      this.time.delayedCall(3000, () => {
        const finish = (s: Phaser.Scene) => s.scene.start('End', { run: this.run, won: true, records });
        // Tant que le portail est fermé, le jeu retient seulement les familles fortes. Ensuite, chaque victoire ajoute un bonus de chaque.
        const offered = bestFamilies(this.run);
        const locked = save.act < 2;
        if (locked) save.marks = [...new Set([...save.marks, ...offered])];
        const opens = save.wins >= PORTAL_WINS && openAct(2);
        persist();
        const end = (s: Phaser.Scene) => {
          if (opens) enterDescent(s);
          else if (locked) tell(s, [OMENS[Math.min(OMENS.length, save.wins) - 1]], finish);
          else if (offered.length > 0) s.scene.start('Kit', { offered, then: finish });
          else finish(s);
        };
        if (save.strikes > 0) tell(this, [AFTER_BOSS[this.run.chapter - 1]], (s) => strikeWall(s, end), boss!.fall);
        else end(this);
      });
      return;
    }
    openShop(this.run);
    save.run = this.run;
    persist();
    let left = false;
    const next = () => {
      if (left) return;
      left = true;
      const loot = (s: Phaser.Scene) => s.scene.start('Upgrade', { run: this.run });
      if (boss) tell(this, [AFTER_BOSS[this.run.chapter - 1]], loot, boss.fall);
      else loot(this);
    };
    this.time.delayedCall(boss ? 3000 : 1500, next);
    // Un appui passe le bilan, une fois qu'on a pu le voir.
    if (!boss) this.time.delayedCall(600, () => this.input.once('pointerdown', next));
  }

  /** Le dernier boss a l'air fini : tout s'écroule, la musique se tait, puis deux yeux s'ouvrent dans le noir. */
  private playDead(bricks: Brick[]): void {
    this.collapse(bricks);
    stopMusic();
    sfx.last();
    this.time.delayedCall(260, () => sfx.win());
    const label = text(this, 120, 200, this.world.boss!.fall, { origin: [0.5, 0.5], color: COLORS.gold }).setDepth(12);
    const dark = this.add.rectangle(0, FIELD.top, W, H - FIELD.top, 0x000000).setOrigin(0).setDepth(9).setAlpha(0);
    this.tweens.add({ targets: label, alpha: 0, delay: 1500, duration: 500, onComplete: () => label.destroy() });
    this.tweens.add({ targets: dark, alpha: 0.94, delay: 1300, duration: 900 });
    this.time.delayedCall(2900, () => {
      sfx.phase();
      const eyes = this.add.graphics().setDepth(12);
      eyes.fillStyle(0xffd75e).fillRect(98, 118, 14, 4).fillRect(128, 118, 14, 4).fillStyle(0x17110f).fillRect(103, 118, 4, 4).fillRect(133, 118, 4, 4);
      if (!this.calm) this.tweens.add({ targets: eyes, scaleY: { from: 0, to: 1 }, y: { from: 120, to: 0 }, duration: 260 });
      this.time.delayedCall(SLEEP_TIME * 1000 - 2900, () => {
        eyes.destroy();
        this.tweens.add({ targets: dark, alpha: 0, duration: 300, onComplete: () => dark.destroy() });
      });
    });
  }

  private wakeUp(bricks: Brick[]): void {
    const { name } = this.world.boss!;
    bricks.forEach((b, i) => this.addBrick(b, i * 40));
    this.night = this.add.graphics().setDepth(7);
    startMusic(this.run.chapter, true);
    sfx.nuke();
    this.shake(700, 0.012);
    this.shockwave(120, 120, 0xffd75e, 6);
    this.floatLabel(120, 250, `Il se relève\n${name}`, COLORS.red, 2600);
  }

  /** La nuit tombe avec le Soleil Noir. Chaque chose vive garde son rond de lumière. */
  private drawNight(): void {
    if (!this.night) return;
    this.night.clear();
    if (this.finished) return;
    const w = this.world;
    const core = w.core!;
    const lights = [
      { x: core.x + core.w / 2, y: core.y + core.h / 2, r: 92 }, { x: w.paddle.x, y: PADDLE_Y, r: 62 },
      ...w.balls.slice(0, 14).map((b) => ({ x: b.x, y: b.y, r: 34 })), ...w.beams.map((b) => ({ x: b.x, y: 250, r: 60 })),
    ];
    // Des pavés de 8 pixels : le noir a des bords francs, comme le reste de l'image.
    const size = 8;
    for (let y = FIELD.top; y < H; y += size) {
      for (let x = 0; x < W; x += size) {
        const d = Math.min(...lights.map((l) => Math.hypot(l.x - x - 4, l.y - y - 4) - l.r));
        if (d > 0) this.night.fillStyle(0x05030a, d > 16 ? 0.8 : 0.45).fillRect(x, y, size, size);
      }
    }
  }

  /** Le boss tombe en morceaux, du cœur vers les bords. */
  private collapse(bricks: Brick[]): void {
    const core = this.world.core!;
    const cx = core.x + core.w / 2;
    const cy = core.y + core.h / 2;
    this.beam.clear();
    sfx.nuke();
    this.flash(cx, cy, 0xffd75e, 4);
    this.shockwave(cx, cy, 0xffd75e);
    this.shake(900, 0.012);
    for (const b of bricks) {
      const view = this.brickImages.get(b.id);
      if (!view) continue;
      this.brickImages.delete(b.id);
      const x = b.x + b.w / 2;
      const y = b.y + b.h / 2;
      this.time.delayedCall(150 + Math.hypot(x - cx, y - cy) * 9, () => {
        this.burst(x, y, brickColor(b), 9);
        this.flash(x, y, 0xf5873a, 0.7);
        sfx.blast();
        this.tweens.killTweensOf(view.img);
        view.img.destroy();
        view.crack?.destroy();
      });
    }
    this.world.bricks = [];
  }

  // --- Affichage ------------------------------------------------------------

  private draw(): void {
    const w = this.world;
    const { x, w: width } = w.paddle;
    const left = x - width / 2;
    // La raquette monte d'un coup sec, puis redescend.
    this.kick = Math.max(0, this.kick - 0.12);
    const lift = Math.round(5 * this.kick);
    this.paddleParts.left.y = this.paddleParts.right.y = PADDLE_Y - 1 - lift;
    this.paddleParts.left.x = left;
    this.paddleParts.right.x = left + width - 9;
    this.paddleParts.mid.setPosition(left + 9, PADDLE_Y - 1 - lift).setSize(width - 18, 10);
    // Raquette rouge et jauge tant que le malus dure.
    const jammed = w.jam > 0;
    for (const part of Object.values(this.paddleParts)) part.setTint(jammed ? 0xff6a60 : 0xffffff);
    this.jamBar.setVisible(jammed).setPosition(left, PADDLE_Y + 14).setSize(width * Math.min(1, w.jam / JAM_TIME), 2);

    const alive = new Set<number>();
    const place = (id: number, px: number, py: number, texture: string) => {
      alive.add(id);
      let img = this.sprites.get(id);
      if (!img) this.sprites.set(id, (img = this.add.image(px, py, texture).setDepth(6)));
      if (img.texture.key !== texture) img.setTexture(texture);
      return img.setPosition(px, py);
    };
    const fire = w.powers.fire > 0;
    // Au-delà d'une vingtaine de balles, une traînée sur deux suffit.
    const sparse = w.balls.length > 20;
    w.balls.forEach((b, i) => {
      place(b.id, b.x, b.y, b.spore ? 'spore' : fire || b.hot ? 'fireball' : `ball-${this.run.gear.ball}`).setScale(w.radiusOf(b) / (b.spore ? 2 : 3)).setAlpha(b.ghost ? 0.6 : 1);
      if (b.stuck !== null || this.finished || (sparse && (i + this.tick) % 2)) return;
      this.trail.setParticleTint(b.spore ? 0xb0568c : b.ghost ? FAMILIES.spectre.color : b.boost > 1 ? 0xffd75e : b.volts > 0 ? 0x7de8e0 : fire || b.hot ? 0xf5873a : 0x3f9fc4);
      this.trail.emitParticleAt(b.x, b.y, 1);
      // Un halo dit ce que la balle porte : coup réussi, éclairs, braise ou rappel.
      const aura = b.spore ? 0 : b.ghost ? FAMILIES.spectre.color : b.hot ? FAMILIES.brasier.color : b.volts > 0 ? FAMILIES.courant.color : b.boost > 1 ? COLORS.gold : 0;
      if (aura) place(HALO + b.id, b.x, b.y, 'glow').setDepth(5).setBlendMode('ADD').setTint(aura).setScale(0.42 + 0.06 * Math.min(6, b.boost + b.volts) + 0.05 * Math.sin(this.tick / 3));
    });
    this.tick++;
    for (const a of w.arms) place(a.id, a.x, a.y + 4, 'arm');
    for (const m of w.shrooms) place(m.id, m.x, m.y + 5, 'shroom').setAlpha(0.55 + 0.15 * m.life);
    for (const e of w.embers) place(e.id, e.x, e.y, 'ember');
    for (const r of w.robots) place(r.id, r.x, r.y + 4, 'robot');
    for (const c of w.coinsFalling) place(c.id, c.x, c.y, 'icon-boulon').setScale(this.calm ? 1 : Math.max(0.2, Math.abs(Math.cos(c.y / 16))), 1);
    this.drawBricks();
    for (const s of w.shots) place(s.id, s.x, s.y, 'dot').setScale(1.5, 5).setTint(0xdbe4ff);
    for (const s of w.sheets) place(s.id, s.x, s.y, s.seed ? 'seed' : s.mold ? 'mold' : 'sheet').setAngle(this.calm ? 0 : Math.sin(s.y / 14) * 12);
    for (const d of w.drops) {
      place(d.id, d.x, d.y, 'crate');
      // L'icône du bonus suit sa caisse, sous un identifiant distinct.
      place(-d.id, d.x, d.y, `icon-${powerById(d.power).icon}`).setDepth(7);
    }
    for (const [id, img] of this.sprites) {
      if (alive.has(id)) continue;
      img.destroy();
      this.sprites.delete(id);
    }

    this.drawFx();
    this.drawBeam();
    this.drawNight();
    // Jauge bleue tant que le coeur est protégé.
    if (this.bossBar && w.core) {
      this.bossBar.setScale(Math.max(0, w.core.hp / w.core.maxHp), 1).setFillStyle(w.coreShield > 0 ? 0xffffff : w.coreGuarded ? TINT.guard : COLORS.red);
    }
    this.barrier.setVisible(w.powers.shield > 0).setScale(1, 0.5 + 0.5 * w.powers.shield);
    this.hint.setVisible(this.coaching && w.canLaunch && !this.finished);

    const landing = w.landing;
    this.landing.setVisible(w.sees && landing !== null && !this.finished).setX(landing ?? 0);
    this.veil.setVisible(!this.finished && (w.freeze > 0 || w.flow < 1)).setAlpha(w.freeze > 0 ? 0.32 : (1 - w.flow) * 0.4);
    this.drawEye();
    if (this.fervor) {
      const full = w.fervor >= w.fervorMax;
      this.fervor.count.setText(String(w.fervor)).setTint(full ? COLORS.gold : COLORS.ink);
    }

    for (const c of this.counters) c.label.setText(c.value());
    const bonus = Math.round(w.seriesBonus * 100);
    this.seriesText.setText(bonus > 0 ? `Série +${bonus} %` : '');

    const lit = LASTING.filter((id) => w.powers[id] > 0).length;
    const pitch = Math.min(36, 180 / Math.max(1, lit));
    let slot = 0;
    for (const id of LASTING) {
      const ui = this.powerIcons.get(id)!;
      const n = w.powers[id];
      ui.icon.setVisible(n > 0);
      ui.count.setVisible(n > 1);
      if (n === 0) continue;
      const cx = 20 + slot++ * pitch;
      ui.icon.x = cx;
      ui.count.setPosition(cx + 8, 420).setText(String(n));
    }
  }

  /** La brique frappée prend un instant la couleur de ce qui l'a touchée. */
  private glint(b: Brick, source: Source): void {
    const color = HIT_COLOR[source];
    if (color) this.glints.set(b.id, { color, t: GLINT });
  }

  /** L'emblème d'une famille saute de la raquette quand sa façon de jouer agit. */
  private showStyle(family: FamilyId): void {
    const now = this.time.now;
    if (now - (this.shown.get(family) ?? -Infinity) < 700) return;
    this.shown.set(family, now);
    // Deux familles qui agissent ensemble ne se recouvrent pas.
    const x = Phaser.Math.Clamp(this.world.paddle.x + [0, -30, 30][this.emblems++ % 3], 24, W - 24);
    const img = this.add.image(x, PADDLE_Y - 24, `emblem-${family}`).setTint(FAMILIES[family].color).setDepth(12).setScale(1);
    this.flash(x, PADDLE_Y - 24, FAMILIES[family].color, 0.9);
    this.tweens.add({ targets: img, scale: 3, duration: 140, ease: 'Back.out' });
    this.tweens.add({ targets: img, y: PADDLE_Y - 58, alpha: 0, delay: 260, duration: 380, onComplete: () => img.destroy() });
  }

  /** Flammes, doses, éclats, traînées et auras, par-dessus les briques et sous les balles. */
  private drawFx(): void {
    const g = this.fx.clear();
    const w = this.world;
    if (this.finished) return;
    const beat = this.calm ? 0 : this.tick;
    const ripe = w.stats.style.atome > 0;
    for (const b of w.bricks) {
      if (b.burn > 0) {
        // Des flammes dansent sur le bord de la brique.
        for (let x = 2; x < b.w - 2; x += 4) {
          const h = 3 + ((Math.floor(beat / 5) * 7 + x * 5 + b.id * 3) % 5);
          g.fillStyle(0xf5673a, 0.9).fillRect(b.x + x, b.y + 2 - h, 3, h);
          g.fillStyle(0xffd75e, 1).fillRect(b.x + x + 1, b.y + 2 - Math.ceil(h / 2), 1, Math.ceil(h / 2));
        }
      }
      if (b.dose > 0) {
        // Un point par dose. Une brique prête à sauter clignote.
        const n = Math.min(5, b.dose);
        g.fillStyle(COLORS.dark, 0.75).fillRect(b.x + 1, b.y + b.h - 4, n * 3 + 1, 3);
        g.fillStyle(FAMILIES.atome.color, 1);
        for (let i = 0; i < n; i++) g.fillRect(b.x + 2 + i * 3, b.y + b.h - 3, 2, 1);
        if (ripe && b.dose >= 3) g.lineStyle(1, FAMILIES.atome.color, 0.55 + 0.45 * Math.sin(beat / 5)).strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
      }
      const glint = this.glints.get(b.id);
      if (!glint) continue;
      g.fillStyle(glint.color, (0.8 * glint.t) / GLINT).fillRect(b.x, b.y, b.w, b.h);
      if ((glint.t -= 1 / 60) <= 0) this.glints.delete(b.id);
    }
    for (const s of w.shots) g.fillStyle(FAMILIES.atelier.color, 0.45).fillRect(s.x - 1, s.y + 4, 2, 12);
    for (const b of w.balls) {
      if (b.ghost) {
        // Un petit drap flotte autour de la balle fantôme.
        const wave = Math.round(Math.sin(beat / 5));
        g.fillStyle(FAMILIES.spectre.color, 0.4).fillRect(b.x - 4, b.y - 6, 8, 2).fillRect(b.x - 6, b.y - 4, 12, 8);
        for (const [i, dx] of [-6, -2, 2].entries()) g.fillRect(b.x + dx, b.y + 4, 4, 2 + (i % 2 ? wave : -wave) + 1);
      }
      // Un point tourne autour de la balle pour chaque éclair en réserve.
      for (let i = 0; i < b.volts; i++) {
        const a = beat / 6 + (i * Math.PI * 2) / b.volts;
        g.fillStyle(0xffffff, 1).fillRect(b.x + Math.cos(a) * 8 - 1, b.y + Math.sin(a) * 8 - 1, 2, 2);
      }
    }
    const { x, w: width } = w.paddle;
    const top = PADDLE_Y - Math.round(5 * this.kick);
    // La raquette rougeoie quand une braise attend, et rayonne avec la ferveur.
    if (w.fury > 0) g.fillStyle(COLORS.red, 0.55 + 0.35 * Math.sin(beat / 3)).fillRect(x - width / 2 - 2, top - 3, width + 4, 14);
    if (w.hot > 0) g.fillStyle(FAMILIES.brasier.color, 0.5 + 0.2 * Math.sin(beat / 4)).fillRect(x - width / 2, top - 3, width, 2);
    if (w.fervorMax > 0 && w.fervor > 0) {
      const share = w.fervor / w.fervorMax;
      const full = share >= 1;
      const rays = Math.ceil(share * 7);
      g.fillStyle(full ? COLORS.gold : FAMILIES.rebond.color, full ? 0.75 + 0.25 * Math.sin(beat / 4) : 0.6);
      for (let i = 0; i < rays; i++) g.fillRect(x + (i - (rays - 1) / 2) * (width / 8), top - (full ? 12 : 8) - (i % 2) * 2, 1, full ? 8 : 4);
    }
    // Un cadre violet dit que le temps ralentit.
    if (w.freeze > 0 || w.flow < 1) g.lineStyle(3, FAMILIES.horloge.color, w.freeze > 0 ? 0.9 : (1 - w.flow) * 1.8).strokeRect(FIELD.left + 1.5, FIELD.top + 1.5, FIELD.right - FIELD.left - 3, H - FIELD.top - 3);
  }

  /** Coup triple : une grande entaille claire. */
  private slash(x: number, y: number): void {
    const g = this.add.graphics({ x, y }).setDepth(8);
    g.lineStyle(3, FAMILIES.chair.color).lineBetween(-13, 9, 13, -9).lineStyle(1, 0xffffff).lineBetween(-13, 9, 13, -9);
    this.tweens.add({ targets: g, scale: 1.6, alpha: 0, duration: 260, onComplete: () => g.destroy() });
  }

  /** Bouton du pouvoir : l'anneau se remplit pendant la recharge. */
  private drawEye(): void {
    if (!this.eye) return;
    const { ring, icon } = this.eye;
    const ready = this.world.eyeCooldown === 0;
    const share = 1 - this.world.eyeCooldown / EYE_COOLDOWN;
    icon.setAlpha(ready ? 1 : 0.35);
    ring.clear().fillStyle(COLORS.dark, 0.9).fillCircle(EYE.x, EYE.y, EYE.r);
    ring.lineStyle(2, ready ? 0xd08bff : COLORS.dim).beginPath();
    ring.arc(EYE.x, EYE.y, EYE.r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * share).strokePath();
  }

  /** Un trait clignotant annonce chaque rayon, puis la colonne s'embrase. */
  private drawBeam(): void {
    this.beam.clear();
    const { beams, core } = this.world;
    if (!core || this.finished) return;
    const top = core.y + core.h;
    const height = H - top;
    for (const beam of beams) {
      if (beam.warn > 0) {
        this.beam.fillStyle(0xff5a4d, 0.16).fillRect(beam.x - BEAM_HALF, top, BEAM_HALF * 2, height);
        // Un rayon qui balaie montre tout ce qu'il va couvrir.
        if (beam.to !== undefined) this.beam.fillStyle(0xff5a4d, 0.14).fillRect(Math.min(beam.x, beam.to), top, Math.abs(beam.to - beam.x), height);
        if (Math.floor(beam.warn * 12) % 2 === 0) this.beam.fillStyle(0xff5a4d, 0.9).fillRect(beam.x - 1, top, 2, height);
        continue;
      }
      for (const [half, color] of [[BEAM_HALF + 2, 0xf5873a], [BEAM_HALF - 1, 0xffd75e], [3, 0xffffff]]) {
        this.beam.fillStyle(color, 1).fillRect(beam.x - half, top, half * 2, height);
      }
    }
  }

  /** Feu, doses et fissures : ne touche une brique que si son état a changé. */
  private drawBricks(): void {
    const w = this.world;
    const guards = w.bricks.some((k) => k.kind === 'generator' || k.kind === 'gland');
    for (const b of w.bricks) {
      const view = this.brickImages.get(b.id);
      if (!view) continue;
      if (this.bossBar) {
        view.img.setPosition(b.x + b.w / 2, b.y + b.h / 2);
        view.crack?.setPosition(view.img.x, view.img.y);
      }
      const damage = b.hp / b.maxHp;
      const crack = damage > 0.67 ? '' : damage > 0.34 ? 'crack1' : 'crack2';
      const tint = b.burn > 0 ? (b.dose > 0 ? TINT.both : TINT.burn) : b.dose > 0 ? TINT.dose : guards && b.kind !== 'core' && w.isGuarded(b) ? TINT.guard : 0xffffff;
      if (b.burn > 0 && Math.random() < 0.05) this.burst(b.x + b.w / 2, b.y + 2, 0xf5873a, 1);
      // Les dernières briques scintillent : les balles vont vers elles.
      if (w.isLast(b) && !this.calm && Math.random() < 0.06) this.burst(b.x + b.w / 2, b.y + b.h / 2, 0xffd75e, 1);
      if (b.kind === 'crawler' || b.kind === 'roach' || this.belts[b.row]) {
        // La brique saute d'une case, son image glisse.
        const pace = this.calm || Math.abs(b.x + b.w / 2 - view.img.x) > 60 ? 1 : 0.2;
        view.img.x += (b.x + b.w / 2 - view.img.x) * pace;
        view.img.y += (b.y + b.h / 2 - view.img.y) * pace;
        if (b.kind === 'crawler' || b.kind === 'roach') view.img.setFlipX(b.dir < 0);
        view.crack?.setPosition(view.img.x, view.img.y);
      }
      const state = `${crack}${tint}${b.shut}`;
      if (state === view.state) continue;
      view.state = state;
      view.img.setTint(tint);
      if (b.kind === 'shell') view.img.setTexture(b.shut ? 'brick-shell-shut' : 'brick-shell');
      if (!crack) {
        view.crack?.destroy();
        view.crack = undefined;
      } else if (view.crack) view.crack.setTexture(crack);
      else view.crack = this.add.image(view.img.x, view.img.y, crack).setDepth(2).setScale(b.w / BRICK.w, b.h / BRICK.h);
    }
  }

  private refreshHud(): void {
    this.hearts.forEach((h, i) => h.setVisible(i < this.run.lives));
  }

  private showCombo(): void {
    const level = this.world.streak;
    if (level > this.streak) sfx.streak(level);
    this.streak = level;
    if (level < 2) return;
    this.tweens.killTweensOf(this.comboText);
    this.comboText.setText(`Série ${this.world.combo}`).setAlpha(1);
    this.tweens.add({ targets: this.comboText, alpha: 0, delay: 500, duration: 300 });
  }

  /** Le boulon ramassé file vers la bourse, en haut de l'écran. */
  private payCoin(x: number, y: number, value: number): void {
    this.floatLabel(x, y - 6, `+${value}`, COLORS.gold, 700);
    if (this.calm) return;
    const coin = this.add.image(x, y, 'icon-boulon').setDepth(12);
    this.tweens.add({
      targets: coin, x: this.coinIcon.x, y: this.coinIcon.y, duration: 420, ease: 'Quad.in',
      onComplete: () => {
        coin.destroy();
        this.tweens.killTweensOf(this.coinIcon);
        this.coinIcon.setScale(1.6);
        this.tweens.add({ targets: this.coinIcon, scale: 1, duration: 160 });
      },
    });
  }

  /** Le premier malus du niveau s'accompagne d'un avertissement. */
  private warn(message: string): void {
    if (this.coaching && !this.warned) this.floatLabel(120, 310, message, COLORS.red, 2200);
    this.warned = true;
  }

  /** Le premier bonus de chaque sorte s'explique. Les suivants disent juste leur nom. */
  private announce(id: PowerId, x: number, y: number): void {
    const { name, effect } = powerById(id);
    // Deux bonus attrapés presque ensemble s'écrivent l'un au-dessus de l'autre.
    const now = this.time.now;
    this.stack = now - this.announcedAt < 500 ? (this.stack + 1) % 4 : 0;
    this.announcedAt = now;
    if (!this.coaching || this.told.has(id)) this.floatLabel(x, y - 13 * this.stack, name, COLORS.gold);
    else {
      // Une seule explication à la fois : la nouvelle remplace la précédente.
      this.notice.forEach((o) => o.destroy());
      this.notice = this.floatLabel(120, 282, `${name}\n${effect}`, COLORS.gold, 2400);
    }
    this.told.add(id);
  }

  private floatLabel(x: number, y: number, str: string, color: number, duration = 900): Phaser.GameObjects.GameObject[] {
    const half = Math.max(...str.split('\n').map((line) => line.length)) * 4 + 12;
    const label = text(this, Phaser.Math.Clamp(x, half, W - half), y - 14, str, { origin: [0.5, 0.5], color, align: 'center' }).setDepth(12);
    const parts: (Phaser.GameObjects.BitmapText | Phaser.GameObjects.Rectangle)[] = [label];
    // Un message à lire reste sur un fond sombre. Les petits gains s'en passent.
    if (duration > 1000) parts.push(this.add.rectangle(label.x, label.y, label.width + 12, label.height + 6, COLORS.dark, 0.85).setDepth(11));
    this.tweens.add({ targets: parts, y: y - 40, alpha: { from: 1, to: 0, ease: 'Expo.in' }, duration, onComplete: () => parts.forEach((o) => o.destroy()) });
    return parts;
  }

  private burst(x: number, y: number, color: number, count: number): void {
    this.shards.setParticleTint(color);
    this.shards.emitParticleAt(x, y, count);
  }

  private flash(x: number, y: number, color: number, scale: number): void {
    // Dans la mêlée, les petits éclats se taisent. Les grands restent.
    if (this.flashes >= MAX_FLASHES && scale < 1) return;
    this.flashes++;
    const img = this.add.image(x, y, 'glow').setTint(color).setScale(scale * 0.5).setBlendMode('ADD').setDepth(8);
    this.tweens.add({ targets: img, scale, alpha: 0, duration: 220, onComplete: () => {
      this.flashes--;
      img.destroy();
    } });
  }

  private shockwave(x: number, y: number, color: number, size = 2.4): void {
    const ring = this.add.image(x, y, 'ring').setTint(color).setScale(0.2).setDepth(8);
    this.tweens.add({ targets: ring, scale: size, alpha: 0, duration: 420, ease: 'Quad.out', onComplete: () => ring.destroy() });
  }

  private drawBolt(from: { x: number; y: number }, to: { x: number; y: number }): void {
    const path = [from];
    for (let i = 1; i < 6; i++) {
      const t = i / 6;
      path.push({ x: Phaser.Math.Linear(from.x, to.x, t) + Phaser.Math.Between(-6, 6), y: Phaser.Math.Linear(from.y, to.y, t) + Phaser.Math.Between(-6, 6) });
    }
    path.push(to);
    // Un trait large et coloré, puis un coeur blanc.
    const g = this.add.graphics().setDepth(8);
    for (const [width, color, alpha] of [[5, FAMILIES.courant.color, 0.35], [2.5, FAMILIES.courant.color, 1], [1, 0xffffff, 1]]) {
      g.lineStyle(width, color, alpha).beginPath().moveTo(path[0].x, path[0].y);
      for (const p of path.slice(1)) g.lineTo(p.x, p.y);
      g.strokePath();
    }
    this.flash(to.x, to.y, FAMILIES.courant.color, 0.6);
    this.tweens.add({ targets: g, alpha: 0, duration: 240, onComplete: () => g.destroy() });
  }

  private shake(duration: number, intensity: number): void {
    if (!this.calm) this.cameras.main.shake(duration, intensity);
  }

  // --- Pause ----------------------------------------------------------------

  private setPaused(on: boolean): void {
    if (on === this.paused || this.finished) return;
    this.paused = on;
    this.pressInField = false;
    this.pauseMenu.forEach((o) => o.destroy());
    this.pauseMenu = [];
    if (on) this.overlay(() => this.drawPause());
  }

  /** Assombrit le jeu et dessine un menu par-dessus. */
  private overlay(build: () => void): void {
    const before = new Set(this.children.list);
    this.add.rectangle(0, 0, W, H, COLORS.dark, 0.88).setOrigin(0);
    build();
    this.pauseMenu = this.children.list.filter((o) => !before.has(o));
    this.pauseMenu.forEach((o) => (o as Phaser.GameObjects.Image).setDepth(20));
  }

  private drawPause(): void {
    text(this, 120, 34, 'Pause', { scale: 3, origin: [0.5, 0.5], color: COLORS.gold });
    text(this, 14, 62, 'Bonus de ce niveau', { color: COLORS.cyan });
    const active = LASTING.filter((id) => this.world.powers[id] > 0);
    if (active.length === 0) text(this, 14, 80, 'Attrape les caisses\nqui tombent des briques.', { color: COLORS.dim });
    // Au-delà de cinq, les bonus se rangent sur deux colonnes, sans leur effet.
    const tight = active.length > 5;
    active.forEach((id, i) => {
      const { name, effect, icon } = powerById(id);
      const n = this.world.powers[id];
      const x = tight && i % 2 ? 122 : 6;
      const y = 80 + (tight ? Math.floor(i / 2) * 24 : i * 29);
      this.add.image(x + 9, y + (tight ? 4 : 12), `icon-${icon}`).setScale(tight ? 1 : 1.5);
      if (tight) {
        text(this, x + 18, y, wrap(name, 11), { color: COLORS.gold });
        return;
      }
      text(this, x + 32, y, n > 1 ? `${name} ×${n}` : name, { color: COLORS.gold });
      text(this, x + 32, y + 13, effect, { maxWidth: 200 });
    });
    button(this, 232, 'Reprendre', () => this.setPaused(false));
    button(this, 270, 'Sac', () => showBag(this, this.run), { x: 14, w: 102 });
    button(this, 270, 'Aide', () => showHelp(this), { x: 124, w: 102 });
    const toggle = (x: number, label: () => string, flip: () => void) => {
      const b = button(this, 308, label(), () => {
        flip();
        persist();
        b.label.setText(label());
      }, { x, w: 102 });
    };
    toggle(14, () => (save.muted ? 'Son coupé' : 'Son activé'), () => (save.muted = !save.muted));
    toggle(124, () => (save.music ? 'Musique' : 'Sans mus.'), () => (save.music = !save.music));
    button(this, 346, 'Menu', () => this.scene.start('Title'));
    text(this, 120, 402, 'Au retour, le niveau\nrecommence du début.\nLes vies perdues le restent.', { origin: [0.5, 0.5], align: 'center', color: COLORS.dim });
  }
}

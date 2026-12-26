import Phaser from 'phaser';
import { createTextures } from '../gfx/textures';
import { createFont } from '../gfx/ui';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  async create(): Promise<void> {
    createTextures(this);
    await createFont(this);
    this.scene.start('Title');
  }
}

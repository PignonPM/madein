interface Spot { x: number; y: number; t: number }

/** Le doigt déplace la raquette d'autant qu'il glisse. Le reposer ailleurs ne la téléporte pas. */
export const TOUCH_GAIN = 1.3;
/** Geste vers le haut : hauteur parcourue, et temps pour la parcourir. */
const FLICK = { px: 13, ms: 90 };
/** Un toucher bref et immobile compte comme une tape. */
const TAP = { px: 7, ms: 220 };

/** Suit un doigt : glisse relative, geste vif vers le haut, tape. */
export class Thumb {
  private trail: Spot[] = [];
  private first: Spot | null = null;
  private far = 0;

  get down(): boolean {
    return this.first !== null;
  }

  press(x: number, y: number, t: number): void {
    this.first = { x, y, t };
    this.trail = [this.first];
    this.far = 0;
  }

  /** Chemin depuis le dernier point, et vrai si le doigt vient de filer vers le haut. */
  drag(x: number, y: number, t: number): { dx: number; dy: number; flick: boolean } {
    const last = this.trail.at(-1);
    if (!this.first || !last) return { dx: 0, dy: 0, flick: false };
    this.far = Math.max(this.far, Math.hypot(x - this.first.x, y - this.first.y));
    this.trail = [...this.trail.filter((q) => t - q.t < FLICK.ms), { x, y, t }];
    const flick = this.trail[0].y - y >= FLICK.px && this.trail[0].y - y > Math.abs(x - this.trail[0].x);
    if (flick) this.trail = [{ x, y, t }];
    return { dx: (x - last.x) * TOUCH_GAIN, dy: (y - last.y) * TOUCH_GAIN, flick };
  }

  /** Vrai si le doigt n'a fait que taper. */
  release(t: number): boolean {
    const tap = this.first !== null && this.far < TAP.px && t - this.first.t < TAP.ms;
    this.first = null;
    this.trail = [];
    return tap;
  }
}

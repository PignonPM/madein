import { describe, expect, it } from 'vitest';
import { TOUCH_GAIN, Thumb } from '../src/input/thumb';

describe('doigt', () => {
  it('reposer le doigt ailleurs ne déplace rien, glisser déplace d\'autant', () => {
    const t = new Thumb();
    t.press(20, 400, 0);
    expect(t.drag(40, 400, 100).dx).toBeCloseTo(20 * TOUCH_GAIN);
    expect(t.release(400)).toBe(false);
    t.press(200, 410, 1000);
    expect(t.drag(200, 410, 1010).dx).toBe(0);
  });

  it('reconnaît un geste vers le haut, mais pas un glissé de côté', () => {
    const t = new Thumb();
    t.press(100, 400, 0);
    expect(t.drag(102, 384, 50).flick).toBe(true);
    expect(t.drag(140, 370, 90).flick).toBe(false);
    t.release(100);
    t.press(50, 50, 200);
    expect(t.release(300)).toBe(true);
  });
});

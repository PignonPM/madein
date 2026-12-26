/** Générateur pseudo-aléatoire à graine : une même graine redonne la même partie. */
export class Rng {
  private s: number;

  constructor(seed: number) {
    this.s = seed >>> 0;
  }

  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.next() * list.length)];
  }

  weighted<T>(list: readonly T[], weight: (item: T) => number): T {
    let r = this.next() * list.reduce((sum, item) => sum + weight(item), 0);
    for (const item of list) {
      r -= weight(item);
      if (r < 0) return item;
    }
    return list[list.length - 1];
  }
}

/** Dérive une graine propre à un usage, pour que les tirages ne s'influencent pas. */
export function deriveSeed(seed: number, step: number, use: string): number {
  let h = (seed ^ Math.imul(step + 1, 0x9e3779b1)) >>> 0;
  for (let i = 0; i < use.length; i++) h = Math.imul(h ^ use.charCodeAt(i), 0x01000193) >>> 0;
  return h;
}

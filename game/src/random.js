// A small seeded random helper, so a staged scene (seed=1) always grows the
// same vale, and a fresh run still feels new. Mulberry32: tiny, fast, and
// good enough for scattering trees.

export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function makeRng(seed) {
  let a = (typeof seed === 'number' ? seed : hashSeed(String(seed))) >>> 0;
  return {
    next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + this.next() * (max - min);
    },
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
    chance(p) {
      return this.next() < p;
    },
    angle() {
      return this.next() * Math.PI * 2;
    },
  };
}

/** A deterministic 0..1 wobble for a value that should shimmer over time. */
export function wobble(t, hz, phase) {
  return Math.sin(t * Math.PI * 2 * hz + phase) * 0.5 + 0.5;
}

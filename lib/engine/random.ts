/**
 * Seeded PRNG (mulberry32).
 *
 * Deterministic on purpose: the same worker and the same overlays must produce
 * the same Safe to Spend on every render, or the headline number would flicker
 * between a server render and a refetch. It also makes Bill Tetris comparable —
 * candidate due days are scored against identical income draws.
 */
export function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable 32-bit hash so a worker id can seed the simulator. */
export function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

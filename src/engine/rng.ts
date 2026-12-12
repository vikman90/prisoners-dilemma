/**
 * Mulberry32 deterministic 32-bit PRNG.
 * Produces reproducible floating-point values in [0, 1).
 */
export function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Mixes a base seed with integer coordinates (e.g. pair index, replicate, generation)
 * so every parallel batch derives an identical, collision-resistant sub-seed
 * regardless of execution order or worker count.
 */
export function deriveSeed(baseSeed: number, ...parts: number[]): number {
  let h = (baseSeed ^ 0x9e3779b9) >>> 0;
  for (const part of parts) {
    h = Math.imul(h ^ (part >>> 0), 0x85ebca6b) >>> 0;
    h = ((h << 13) | (h >>> 19)) >>> 0;
    h = (Math.imul(h, 0xc2b2ae35) + 0x27d4eb2f) >>> 0;
  }
  return h >>> 0;
}

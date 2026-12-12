import { describe, expect, it } from 'vitest';
import { DEFAULT_PAYOFFS, normalizeShares, runEvolutionSync } from '../../src/engine';

describe('runEvolutionSync', () => {
  it('normalizes arbitrary initial shares onto the probability simplex', () => {
    const norm = normalizeShares(['a', 'b', 'c'], { a: 2, b: 2, c: 6 });
    expect(norm.a).toBeCloseTo(0.2);
    expect(norm.b).toBeCloseTo(0.2);
    expect(norm.c).toBeCloseTo(0.6);

    const zero = normalizeShares(['a', 'b'], { a: 0, b: 0 });
    expect(zero.a).toBeCloseTo(0.5);
    expect(zero.b).toBeCloseTo(0.5);
  });

  it('preserves simplex sum = 1 across all generations', () => {
    const ids = ['tit-for-tat', 'always-defect', 'always-cooperate', 'pavlov'];
    const res = runEvolutionSync({
      strategyIds: ids,
      initialShares: {
        'tit-for-tat': 0.25,
        'always-defect': 0.25,
        'always-cooperate': 0.25,
        pavlov: 0.25,
      },
      generations: 25,
      payoffs: DEFAULT_PAYOFFS,
      horizon: { type: 'fixed', rounds: 40 },
      noise: 0,
      replicatesPerGeneration: 1,
      selectionStrength: 1.5,
      mutationRate: 0,
      seed: 1,
    });

    expect(res.history).toHaveLength(25);
    for (const snap of res.history) {
      const sum = Object.values(snap.shares).reduce((acc, v) => acc + v, 0);
      expect(sum).toBeCloseTo(1, 8);
    }

    // Always Cooperate loses share while defectors exist, and reciprocators dominate defectors
    const last = res.history[res.history.length - 1]!;
    expect(last.shares['always-cooperate']!).toBeLessThan(0.15);
    expect(last.shares['tit-for-tat']! + last.shares.pavlov!).toBeGreaterThan(
      last.shares['always-defect']!,
    );
  });
});

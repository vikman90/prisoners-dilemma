import { describe, expect, it } from 'vitest';
import { DEFAULT_PAYOFFS, runMatch } from '../../src/engine';

describe('runMatch', () => {
  it('produces identical results for identical seeds even with stochasticity and noise', () => {
    const config = {
      strategyAId: 'generous-tit-for-tat',
      strategyBId: 'random',
      payoffs: DEFAULT_PAYOFFS,
      horizon: { type: 'fixed' as const, rounds: 100 },
      noise: 0.1,
      seed: 98765,
    };
    const r1 = runMatch(config);
    const r2 = runMatch(config);
    expect(r1).toEqual(r2);
    expect(r1.summary.noiseFlipsCount).toBeGreaterThan(0);
  });

  it('supports probabilistic horizon continuation with safety maxRounds', () => {
    const res = runMatch({
      strategyAId: 'tit-for-tat',
      strategyBId: 'pavlov',
      payoffs: DEFAULT_PAYOFFS,
      horizon: { type: 'probabilistic', continuationProbability: 0.9, maxRounds: 50 },
      noise: 0,
      seed: 7,
    });
    expect(res.summary.roundsPlayed).toBeGreaterThanOrEqual(1);
    expect(res.summary.roundsPlayed).toBeLessThanOrEqual(50);
  });

  it('tracks outcome breakdown invariants accurately', () => {
    const res = runMatch({
      strategyAId: 'joss',
      strategyBId: 'tit-for-tat',
      payoffs: DEFAULT_PAYOFFS,
      horizon: { type: 'fixed', rounds: 80 },
      noise: 0.05,
      seed: 55,
    });
    const s = res.summary;
    expect(
      s.mutualCooperationCount +
        s.mutualDefectionCount +
        s.exploitationACount +
        s.exploitationBCount,
    ).toBe(s.roundsPlayed);
    expect(s.totalScoreA).toBe(res.rounds[res.rounds.length - 1]!.cumulativeA);
    expect(s.totalScoreB).toBe(res.rounds[res.rounds.length - 1]!.cumulativeB);
  });

  it('rejects out-of-range noise or invalid payoff matrices', () => {
    expect(() =>
      runMatch({
        strategyAId: 'tit-for-tat',
        strategyBId: 'always-defect',
        payoffs: DEFAULT_PAYOFFS,
        horizon: { type: 'fixed', rounds: 10 },
        noise: 0.8,
        seed: 1,
      }),
    ).toThrow(/Noise/);

    expect(() =>
      runMatch({
        strategyAId: 'tit-for-tat',
        strategyBId: 'always-defect',
        payoffs: { temptation: 2, reward: 3, punishment: 1, sucker: 0 },
        horizon: { type: 'fixed', rounds: 10 },
        noise: 0,
        seed: 1,
      }),
    ).toThrow(/strict ordering/);
  });
});

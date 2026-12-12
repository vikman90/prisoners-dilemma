import { describe, expect, it } from 'vitest';
import { DEFAULT_PAYOFFS, runTournamentSync } from '../../src/engine';

describe('runTournamentSync', () => {
  it('runs Round-Robin with mirror matches and builds symmetric N x N matrix', () => {
    const ids = ['tit-for-tat', 'always-defect', 'always-cooperate', 'grim-trigger'];
    const result = runTournamentSync({
      strategyIds: ids,
      payoffs: DEFAULT_PAYOFFS,
      horizon: { type: 'fixed', rounds: 50 },
      noise: 0,
      includeMirrorMatches: true,
      replicates: 2,
      seed: 101,
    });

    // 4 strategies with mirrors => 4*5/2 = 10 unordered pairs * 2 replicates = 20 matches
    expect(result.totalMatchesSimulated).toBe(20);
    expect(result.leaderboard).toHaveLength(4);
    expect(result.leaderboard.map((e) => e.rank)).toEqual([1, 2, 3, 4]);

    // Matrix symmetry: matrix[A][B].meanScoreA === matrix[B][A].meanScoreB
    for (const a of ids) {
      for (const b of ids) {
        expect(result.matrix[a]![b]!.meanScoreA).toBeCloseTo(result.matrix[b]![a]!.meanScoreB, 10);
      }
    }

    // In this nice-majority field, cooperative strategies outperform ALLC
    const alld = result.leaderboard.find((e) => e.strategyId === 'always-defect')!;
    const tft = result.leaderboard.find((e) => e.strategyId === 'tit-for-tat')!;
    expect(tft.meanScorePerRound).toBeGreaterThan(alld.meanScorePerRound);
  });

  it('excludes mirror matches when includeMirrorMatches is false', () => {
    const ids = ['tit-for-tat', 'always-defect', 'pavlov'];
    const result = runTournamentSync({
      strategyIds: ids,
      payoffs: DEFAULT_PAYOFFS,
      horizon: { type: 'fixed', rounds: 25 },
      noise: 0,
      includeMirrorMatches: false,
      replicates: 1,
      seed: 12,
    });

    // 3 choose 2 = 3 matches
    expect(result.totalMatchesSimulated).toBe(3);
    expect(result.matrix['tit-for-tat']!['tit-for-tat']).toBeUndefined();
    expect(result.leaderboard.every((e) => e.matchesPlayed === 2)).toBe(true);
  });
});

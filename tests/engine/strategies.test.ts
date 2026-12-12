import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PAYOFFS,
  STRATEGY_CATALOG,
  getStrategy,
  hasStrategy,
  listStrategyMetadata,
  runMatch,
} from '../../src/engine';

describe('strategy catalog & behaviors', () => {
  it('contains unique IDs and consistent metadata', () => {
    const meta = listStrategyMetadata();
    expect(meta.length).toBe(STRATEGY_CATALOG.length);
    const ids = new Set(meta.map((m) => m.id));
    expect(ids.size).toBe(meta.length);

    for (const m of meta) {
      expect(hasStrategy(m.id)).toBe(true);
      expect(getStrategy(m.id).metadata.id).toBe(m.id);
      expect(m.shortName.length).toBeGreaterThan(0);
    }
  });

  it('throws on unknown strategy ID', () => {
    expect(() => getStrategy('non-existent-strategy')).toThrow(/Unknown strategy/);
  });

  it('nice strategies never defect first against Always Cooperate without noise', () => {
    const niceIds = listStrategyMetadata()
      .filter((m) => m.nice && !m.stochastic)
      .map((m) => m.id);

    for (const id of niceIds) {
      const res = runMatch({
        strategyAId: id,
        strategyBId: 'always-cooperate',
        payoffs: DEFAULT_PAYOFFS,
        horizon: { type: 'fixed', rounds: 30 },
        noise: 0,
        seed: 42,
      });
      expect(res.summary.cooperationRateA, `Strategy ${id} should stay 100% cooperative`).toBe(1);
    }
  });

  it('Tit-for-Tat mirrors opponent previous move', () => {
    const res = runMatch({
      strategyAId: 'tit-for-tat',
      strategyBId: 'alternator',
      payoffs: DEFAULT_PAYOFFS,
      horizon: { type: 'fixed', rounds: 6 },
      noise: 0,
      seed: 1,
    });
    expect(res.rounds.map((r) => r.actionA)).toEqual(['C', 'C', 'D', 'C', 'D', 'C']);
    expect(res.rounds.map((r) => r.actionB)).toEqual(['C', 'D', 'C', 'D', 'C', 'D']);
  });

  it('Tit-for-Two-Tats forgives a single isolated defection', () => {
    const res = runMatch({
      strategyAId: 'tit-for-two-tats',
      strategyBId: 'alternator',
      payoffs: DEFAULT_PAYOFFS,
      horizon: { type: 'fixed', rounds: 10 },
      noise: 0,
      seed: 1,
    });
    expect(res.summary.cooperationRateA).toBe(1);
  });

  it('Grim Trigger cooperates until first betrayal, then defects forever', () => {
    const res = runMatch({
      strategyAId: 'grim-trigger',
      strategyBId: 'suspicious-tit-for-tat',
      payoffs: DEFAULT_PAYOFFS,
      horizon: { type: 'fixed', rounds: 6 },
      noise: 0,
      seed: 1,
    });
    // Round 0: GRIM plays C, STFT plays D -> Round 1..5: GRIM plays D forever
    expect(res.rounds.map((r) => r.actionA)).toEqual(['C', 'D', 'D', 'D', 'D', 'D']);
  });

  it('Pavlov (WSLS) shifts after CD/DD and stays after CC/DC', () => {
    const res = runMatch({
      strategyAId: 'pavlov',
      strategyBId: 'always-defect',
      payoffs: DEFAULT_PAYOFFS,
      horizon: { type: 'fixed', rounds: 6 },
      noise: 0,
      seed: 1,
    });
    // R0: C vs D -> S (lose) -> switch to D
    // R1: D vs D -> P (lose) -> switch to C
    // R2: C vs D -> S -> D ...
    expect(res.rounds.map((r) => r.actionA)).toEqual(['C', 'D', 'C', 'D', 'C', 'D']);
  });

  it('Detective exploits Always Cooperate and cooperates with Tit-for-Tat', () => {
    const vsAllC = runMatch({
      strategyAId: 'detective',
      strategyBId: 'always-cooperate',
      payoffs: DEFAULT_PAYOFFS,
      horizon: { type: 'fixed', rounds: 12 },
      noise: 0,
      seed: 1,
    });
    // Opening [C, D, C, C] then all D
    expect(vsAllC.rounds.slice(0, 4).map((r) => r.actionA)).toEqual(['C', 'D', 'C', 'C']);
    expect(vsAllC.rounds.slice(4).every((r) => r.actionA === 'D')).toBe(true);

    const vsTft = runMatch({
      strategyAId: 'detective',
      strategyBId: 'tit-for-tat',
      payoffs: DEFAULT_PAYOFFS,
      horizon: { type: 'fixed', rounds: 12 },
      noise: 0,
      seed: 1,
    });
    // TFT retaliates at round 2 against Detective's round 1 defection -> Detective plays TFT
    expect(vsTft.rounds.slice(5).every((r) => r.actionA === 'C' && r.actionB === 'C')).toBe(true);
  });

  it('Gradual escalates punishment and adds two calming cooperations', () => {
    const res = runMatch({
      strategyAId: 'gradual',
      strategyBId: 'always-defect',
      payoffs: DEFAULT_PAYOFFS,
      horizon: { type: 'fixed', rounds: 10 },
      noise: 0,
      seed: 1,
    });
    // R0: C (opp D -> k=1 -> 1D, 2C)
    // R1: D, R2: C, R3: C (during R1..R3 opp defected 3 more times, now k=4)
    // R4..R7: D,D,D,D, R8..R9: C,C
    expect(res.rounds.map((r) => r.actionA)).toEqual([
      'C',
      'D',
      'C',
      'C',
      'D',
      'D',
      'D',
      'D',
      'C',
      'C',
    ]);
  });

  it('Adaptive switches to D against Always Cooperate after calibration', () => {
    const res = runMatch({
      strategyAId: 'adaptive',
      strategyBId: 'always-cooperate',
      payoffs: DEFAULT_PAYOFFS,
      horizon: { type: 'fixed', rounds: 20 },
      noise: 0,
      seed: 1,
    });
    // First 6 C, next 5 D, then D yields 5 > 3 so remaining 9 are D
    expect(res.rounds.slice(0, 11).map((r) => r.actionA)).toEqual([
      'C',
      'C',
      'C',
      'C',
      'C',
      'C',
      'D',
      'D',
      'D',
      'D',
      'D',
    ]);
    expect(res.rounds.slice(11).every((r) => r.actionA === 'D')).toBe(true);
  });

  it('ZD Extort-2 secures >= opponent surplus above punishment against Always Cooperate', () => {
    const res = runMatch({
      strategyAId: 'extort-2',
      strategyBId: 'always-cooperate',
      payoffs: DEFAULT_PAYOFFS,
      horizon: { type: 'fixed', rounds: 300 },
      noise: 0,
      seed: 123,
    });
    expect(res.summary.meanScoreA).toBeGreaterThan(res.summary.meanScoreB);
  });
});

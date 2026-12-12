import { describe, expect, it } from 'vitest';
import { DEFAULT_PAYOFFS, flipAction, scoreRound, validatePayoffMatrix } from '../../src/engine';

describe('payoffs', () => {
  it('validates the default Axelrod payoff matrix', () => {
    const res = validatePayoffMatrix(DEFAULT_PAYOFFS);
    expect(res.valid).toBe(true);
    expect(res.strictOrdering).toBe(true);
    expect(res.iteratedCondition).toBe(true);
    expect(res.errors).toHaveLength(0);
    expect(res.warnings).toHaveLength(0);
  });

  it('rejects matrices violating T > R > P > S', () => {
    const res = validatePayoffMatrix({ temptation: 3, reward: 3, punishment: 1, sucker: 0 });
    expect(res.valid).toBe(false);
    expect(res.strictOrdering).toBe(false);
    expect(res.errors.length).toBeGreaterThan(0);
  });

  it('warns when 2R <= T + S even if T > R > P > S holds', () => {
    const res = validatePayoffMatrix({ temptation: 10, reward: 3, punishment: 1, sucker: 0 });
    expect(res.valid).toBe(true);
    expect(res.iteratedCondition).toBe(false);
    expect(res.warnings.length).toBe(1);
  });

  it('scores all four action pairs accurately', () => {
    expect(scoreRound('C', 'C', DEFAULT_PAYOFFS)).toEqual([3, 3]);
    expect(scoreRound('D', 'C', DEFAULT_PAYOFFS)).toEqual([5, 0]);
    expect(scoreRound('C', 'D', DEFAULT_PAYOFFS)).toEqual([0, 5]);
    expect(scoreRound('D', 'D', DEFAULT_PAYOFFS)).toEqual([1, 1]);
  });

  it('flips actions symmetrically', () => {
    expect(flipAction('C')).toBe('D');
    expect(flipAction('D')).toBe('C');
  });
});

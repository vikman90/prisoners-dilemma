import type { Action, PayoffMatrix, PayoffValidation } from './types';

/** Axelrod's classic Prisoner's Dilemma payoff matrix. */
export const DEFAULT_PAYOFFS: PayoffMatrix = {
  temptation: 5,
  reward: 3,
  punishment: 1,
  sucker: 0,
};

/** Validates T > R > P > S and checks Axelrod's iterated condition 2R > T + S. */
export function validatePayoffMatrix(matrix: PayoffMatrix): PayoffValidation {
  const { temptation: t, reward: r, punishment: p, sucker: s } = matrix;
  const errors: string[] = [];
  const warnings: string[] = [];

  if (![t, r, p, s].every((v) => Number.isFinite(v))) {
    errors.push('All payoff values must be finite numbers.');
  }

  const strictOrdering = t > r && r > p && p > s;
  if (!strictOrdering) {
    errors.push('Prisoner’s Dilemma requires strict ordering: T > R > P > S.');
  }

  const iteratedCondition = 2 * r > t + s;
  if (!iteratedCondition) {
    warnings.push(
      '2R <= T + S: alternating cooperation/defection yields at least as much as mutual cooperation.',
    );
  }

  return {
    valid: errors.length === 0,
    strictOrdering,
    iteratedCondition,
    errors,
    warnings,
  };
}

/** Computes the round payoffs [payoffA, payoffB] for actions (a, b). */
export function scoreRound(
  actionA: Action,
  actionB: Action,
  payoffs: PayoffMatrix,
): [number, number] {
  if (actionA === 'C' && actionB === 'C') {
    return [payoffs.reward, payoffs.reward];
  }
  if (actionA === 'D' && actionB === 'C') {
    return [payoffs.temptation, payoffs.sucker];
  }
  if (actionA === 'C' && actionB === 'D') {
    return [payoffs.sucker, payoffs.temptation];
  }
  return [payoffs.punishment, payoffs.punishment];
}

/** Flips C <-> D for trembling-hand noise modeling. */
export function flipAction(action: Action): Action {
  return action === 'C' ? 'D' : 'C';
}

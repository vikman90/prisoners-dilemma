import { deriveSeed } from './rng';
import {
  aggregateTournamentOutputs,
  buildTournamentTasks,
  executePairwiseBatch,
} from './tournament';
import type {
  EvolutionaryConfig,
  EvolutionaryResult,
  GenerationSnapshot,
  PairwiseSummary,
} from './types';

/** Normalizes initial shares across strategyIds to sum to 1. */
export function normalizeShares(
  strategyIds: readonly string[],
  rawShares: Record<string, number>,
): Record<string, number> {
  const cleaned: Record<string, number> = {};
  let sum = 0;

  for (const id of strategyIds) {
    const v = Math.max(0, rawShares[id] ?? 0);
    cleaned[id] = v;
    sum += v;
  }

  if (sum <= 0) {
    const uniform = strategyIds.length > 0 ? 1 / strategyIds.length : 0;
    for (const id of strategyIds) {
      cleaned[id] = uniform;
    }
    return cleaned;
  }

  for (const id of strategyIds) {
    cleaned[id] = cleaned[id]! / sum;
  }
  return cleaned;
}

/**
 * Computes one replicator-dynamics step from a pairwise payoff matrix.
 * Fitness of strategy i is sum_j share[j] * meanScore(i vs j).
 * Uses discrete exponential / proportional replicator update with optional mutation floor.
 */
export function stepReplicator(
  strategyIds: readonly string[],
  shares: Record<string, number>,
  matrix: Record<string, Record<string, PairwiseSummary>>,
  selectionStrength: number,
  mutationRate: number,
): {
  nextShares: Record<string, number>;
  fitness: Record<string, number>;
  meanPopulationPayoff: number;
  meanCooperationRate: number;
} {
  const fitness: Record<string, number> = {};
  let meanPopulationPayoff = 0;
  let meanCooperationRate = 0;

  for (const idA of strategyIds) {
    let f = 0;
    let coop = 0;
    for (const idB of strategyIds) {
      const shareB = shares[idB] ?? 0;
      const cell = matrix[idA]?.[idB];
      if (cell) {
        f += shareB * cell.meanScoreA;
        coop += shareB * cell.cooperationRateA;
      }
    }
    fitness[idA] = f;
    const shareA = shares[idA] ?? 0;
    meanPopulationPayoff += shareA * f;
    meanCooperationRate += shareA * coop;
  }

  // Exponential replicator update (always positive, handles 0 or negative payoffs safely)
  const unnormalized: Record<string, number> = {};
  let totalWeight = 0;
  for (const id of strategyIds) {
    const share = shares[id] ?? 0;
    const delta = (fitness[id] ?? 0) - meanPopulationPayoff;
    const w = share * Math.exp(selectionStrength * delta);
    unnormalized[id] = w;
    totalWeight += w;
  }

  const nextShares: Record<string, number> = {};
  const n = strategyIds.length;
  const mut = Math.min(0.1, Math.max(0, mutationRate));

  for (const id of strategyIds) {
    const selectedShare = totalWeight > 0 ? unnormalized[id]! / totalWeight : 1 / n;
    nextShares[id] = (1 - mut) * selectedShare + mut * (1 / n);
  }

  return {
    nextShares: normalizeShares(strategyIds, nextShares),
    fitness,
    meanPopulationPayoff,
    meanCooperationRate,
  };
}

/**
 * Runs evolutionary replicator dynamics synchronously.
 * When strategies & payoffs are deterministic and noise=0, the payoff matrix
 * is identical across generations; when stochasticity or noise is present,
 * each generation re-evaluates using a generation-derived seed or reuses
 * precomputed pairwise matrices provided by a parallel runner.
 */
export function runEvolutionSync(config: EvolutionaryConfig): EvolutionaryResult {
  const start = performance.now();
  const strategyIds = config.strategyIds;
  let currentShares = normalizeShares(strategyIds, config.initialShares);
  const history: GenerationSnapshot[] = [];

  for (let gen = 0; gen < config.generations; gen += 1) {
    const tournamentConfig = {
      strategyIds: [...strategyIds],
      payoffs: config.payoffs,
      horizon: config.horizon,
      noise: config.noise,
      includeMirrorMatches: true,
      replicates: config.replicatesPerGeneration,
      seed: deriveSeed(config.seed, gen),
    };

    const tasks = buildTournamentTasks(tournamentConfig);
    const outputs = executePairwiseBatch(tasks, config.payoffs, config.horizon, config.noise);
    const tournament = aggregateTournamentOutputs(tournamentConfig, outputs, 0, 1);

    const { nextShares, fitness, meanPopulationPayoff, meanCooperationRate } = stepReplicator(
      strategyIds,
      currentShares,
      tournament.matrix,
      config.selectionStrength,
      config.mutationRate,
    );

    history.push({
      generation: gen,
      shares: { ...currentShares },
      fitness,
      meanPopulationPayoff,
      meanCooperationRate,
    });

    currentShares = nextShares;
  }

  return {
    config,
    history,
    elapsedMs: performance.now() - start,
    workersUsed: 1,
  };
}

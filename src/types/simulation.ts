export type Action = 'C' | 'D';

export type StrategyCategory =
  'cooperative' | 'defective' | 'retaliatory' | 'adaptive' | 'stochastic';

export interface PayoffMatrix {
  temptation: number;
  reward: number;
  punishment: number;
  sucker: number;
}

export const DEFAULT_PAYOFFS: PayoffMatrix = {
  temptation: 5,
  reward: 3,
  punishment: 1,
  sucker: 0,
};

export interface PayoffValidation {
  valid: boolean;
  strictOrdering: boolean;
  iteratedCondition: boolean;
  errors: string[];
  warnings: string[];
}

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

export interface StrategyMetadata {
  id: string;
  name: string;
  shortName: string;
  category: StrategyCategory;
  nice: boolean;
  forgiving: boolean;
  stochastic: boolean;
  author: string;
  summary: string;
  rule: string;
}

export type HorizonConfig =
  | {
      type: 'fixed';
      rounds: number;
    }
  | {
      type: 'probabilistic';
      continuationProbability: number;
      maxRounds: number;
    };

export interface MatchConfig {
  strategyAId: string;
  strategyBId: string;
  payoffs: PayoffMatrix;
  horizon: HorizonConfig;
  noise: number;
  seed: number;
}

export interface RoundRecord {
  round: number;
  intendedA: Action;
  intendedB: Action;
  actionA: Action;
  actionB: Action;
  flippedA: boolean;
  flippedB: boolean;
  payoffA: number;
  payoffB: number;
  cumulativeA: number;
  cumulativeB: number;
}

export interface MatchSummary {
  roundsPlayed: number;
  totalScoreA: number;
  totalScoreB: number;
  meanScoreA: number;
  meanScoreB: number;
  cooperationRateA: number;
  cooperationRateB: number;
  mutualCooperationCount: number;
  mutualDefectionCount: number;
  exploitationACount: number;
  exploitationBCount: number;
  noiseFlipsCount: number;
  winner: 'A' | 'B' | 'tie';
}

export interface MatchResult {
  strategyAId: string;
  strategyBId: string;
  seed: number;
  rounds: RoundRecord[];
  summary: MatchSummary;
}

export interface TournamentConfig {
  strategyIds: string[];
  payoffs: PayoffMatrix;
  horizon: HorizonConfig;
  noise: number;
  includeMirrorMatches: boolean;
  replicates: number;
  seed: number;
  workerCount?: number;
}

export interface PairwiseSummary {
  strategyAId: string;
  strategyBId: string;
  replicates: intOrNumber;
  meanScoreA: number;
  meanScoreB: number;
  cooperationRateA: number;
  cooperationRateB: number;
  winRateA: number;
  winRateB: number;
  tieRate: number;
  sampleSeed: number;
}

type intOrNumber = number;

export interface LeaderboardEntry {
  rank: number;
  strategyId: string;
  matchesPlayed: number;
  totalScore: number;
  meanScorePerRound: number;
  meanCooperationRate: number;
  wins: number;
  losses: number;
  ties: number;
}

export interface TournamentResult {
  config: TournamentConfig;
  leaderboard: LeaderboardEntry[];
  matrix: Record<string, Record<string, PairwiseSummary>>;
  totalMatchesSimulated: number;
  elapsedMs: number;
  workersUsed: number;
}

export interface EvolutionaryConfig {
  strategyIds: string[];
  initialShares: Record<string, number>;
  generations: number;
  payoffs: PayoffMatrix;
  horizon: HorizonConfig;
  noise: number;
  replicatesPerGeneration: number;
  selectionStrength: number;
  mutationRate: number;
  seed: number;
  workerCount?: number;
}

export interface GenerationSnapshot {
  generation: number;
  shares: Record<string, number>;
  fitness: Record<string, number>;
  meanPopulationPayoff: number;
  meanCooperationRate: number;
}

export interface EvolutionaryResult {
  config: EvolutionaryConfig;
  history: GenerationSnapshot[];
  elapsedMs: number;
  workersUsed: number;
}

export interface HumanStepRequest {
  botId: string;
  intendedHuman: Action;
  historyHuman: Action[];
  historyBot: Action[];
  payoffs: PayoffMatrix;
  noise: number;
  seed: number;
}

export interface HumanStepResponse {
  round: number;
  intendedHuman: Action;
  intendedBot: Action;
  humanAction: Action;
  botAction: Action;
  flippedHuman: boolean;
  flippedBot: boolean;
  payoffHuman: number;
  payoffBot: number;
}

export interface HealthResponse {
  status: 'ok';
  workersAvailable: number;
  strategiesCount: number;
}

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
    for (const id of strategyIds) cleaned[id] = uniform;
    return cleaned;
  }
  for (const id of strategyIds) {
    cleaned[id] = cleaned[id]! / sum;
  }
  return cleaned;
}

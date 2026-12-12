/** Binary choice available to each prisoner in a single round. */
export type Action = 'C' | 'D';

/** Canonical payoff matrix parameters: T > R > P > S. */
export interface PayoffMatrix {
  /** Temptation to defect when opponent cooperates. */
  temptation: number;
  /** Reward for mutual cooperation. */
  reward: number;
  /** Punishment for mutual defection. */
  punishment: number;
  /** Sucker's payoff for cooperating while opponent defects. */
  sucker: number;
}

/** Validation status for a PayoffMatrix. */
export interface PayoffValidation {
  valid: boolean;
  /** Strictly satisfies T > R > P > S. */
  strictOrdering: boolean;
  /** Satisfies Axelrod's iterated condition 2R > T + S. */
  iteratedCondition: boolean;
  errors: string[];
  warnings: string[];
}

/** Strategy behavioral classification tags. */
export type StrategyCategory =
  'cooperative' | 'defective' | 'retaliatory' | 'adaptive' | 'stochastic';

/** Descriptive metadata exposed to the UI and documentation. */
export interface StrategyMetadata {
  id: string;
  name: string;
  shortName: string;
  category: StrategyCategory;
  /** True if the strategy never defects first (without provocation or noise). */
  nice: boolean;
  /** True if the strategy can return to cooperation after opponent defection. */
  forgiving: boolean;
  /** True if the strategy uses randomness in its decision rule. */
  stochastic: boolean;
  author: string;
  summary: string;
  rule: string;
}

/** Per-round perspective passed to a strategy instance when deciding its next move. */
export interface StrategyContext {
  round: number;
  ownHistory: readonly Action[];
  opponentHistory: readonly Action[];
  ownScore: number;
  opponentScore: number;
  payoffs: PayoffMatrix;
  /** Seeded random number generator returning [0, 1). */
  random: () => number;
}

/** Stateful or stateless decision agent for an iterated match. */
export interface StrategyInstance {
  readonly id: string;
  decide(context: StrategyContext): Action;
}

/** Factory definition registered in the strategy catalog. */
export interface StrategyDefinition {
  metadata: StrategyMetadata;
  create(): StrategyInstance;
}

/** Horizon mode: fixed round count or probabilistic continuation (shadow of the future). */
export type HorizonConfig =
  | {
      type: 'fixed';
      rounds: number;
    }
  | {
      type: 'probabilistic';
      /** Probability w in (0, 1) that another round occurs after the current round. */
      continuationProbability: number;
      /** Hard safety upper bound to guarantee termination. */
      maxRounds: number;
    };

/** Full configuration for running a single iterated match. */
export interface MatchConfig {
  strategyAId: string;
  strategyBId: string;
  payoffs: PayoffMatrix;
  horizon: HorizonConfig;
  /** Trembling-hand execution noise probability in [0, 0.5] per player per round. */
  noise: number;
  /** Deterministic PRNG seed for reproducibility. */
  seed: number;
}

/** Outcome of a single round inside a match. */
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

/** Aggregate statistics for a completed iterated match. */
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
  exploitationACount: number; // A defects, B cooperates
  exploitationBCount: number; // B defects, A cooperates
  noiseFlipsCount: number;
  winner: 'A' | 'B' | 'tie';
}

/** Complete output of a single iterated match. */
export interface MatchResult {
  strategyAId: string;
  strategyBId: string;
  seed: number;
  rounds: RoundRecord[];
  summary: MatchSummary;
}

/** Configuration for a parallel Round-Robin tournament. */
export interface TournamentConfig {
  strategyIds: string[];
  payoffs: PayoffMatrix;
  horizon: HorizonConfig;
  noise: number;
  /** Whether each strategy also plays a mirror match against itself. */
  includeMirrorMatches: boolean;
  /** Number of independent seeded Monte Carlo runs per unordered pair. */
  replicates: number;
  /** Base deterministic seed. */
  seed: number;
}

/** Aggregated cell (row = strategy i vs col = strategy j) in the N x N matrix. */
export interface PairwiseSummary {
  strategyAId: string;
  strategyBId: string;
  replicates: number;
  meanScoreA: number;
  meanScoreB: number;
  cooperationRateA: number;
  cooperationRateB: number;
  winRateA: number;
  winRateB: number;
  tieRate: number;
  sampleSeed: number;
}

/** Ranked entry on the tournament leaderboard. */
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

/** Complete Round-Robin tournament output. */
export interface TournamentResult {
  config: TournamentConfig;
  leaderboard: LeaderboardEntry[];
  /** Row-major pairwise summaries keyed by `strategyAId -> strategyBId`. */
  matrix: Record<string, Record<string, PairwiseSummary>>;
  totalMatchesSimulated: number;
  elapsedMs: number;
  workersUsed: number;
}

/** Configuration for replicator evolutionary dynamics across generations. */
export interface EvolutionaryConfig {
  strategyIds: string[];
  /** Initial share per strategyId (normalized automatically to sum to 1). */
  initialShares: Record<string, number>;
  generations: number;
  payoffs: PayoffMatrix;
  horizon: HorizonConfig;
  noise: number;
  replicatesPerGeneration: number;
  /** Selection intensity beta >= 0 (higher = faster selection pressure). */
  selectionStrength: number;
  /** Small mutation floor per generation in [0, 0.05] to allow exploration or 0 for pure replicator. */
  mutationRate: number;
  seed: number;
}

/** Single generation snapshot in evolutionary dynamics. */
export interface GenerationSnapshot {
  generation: number;
  shares: Record<string, number>;
  fitness: Record<string, number>;
  meanPopulationPayoff: number;
  meanCooperationRate: number;
}

/** Full output of an evolutionary dynamics simulation. */
export interface EvolutionaryResult {
  config: EvolutionaryConfig;
  history: GenerationSnapshot[];
  elapsedMs: number;
  workersUsed: number;
}

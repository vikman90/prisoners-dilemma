import { runMatch } from './match';
import { deriveSeed } from './rng';
import type {
  HorizonConfig,
  LeaderboardEntry,
  PairwiseSummary,
  PayoffMatrix,
  TournamentConfig,
  TournamentResult,
} from './types';

/** Unit of work representing all replicates for an unordered strategy pair (i <= j). */
export interface PairwiseMatchTask {
  indexA: number;
  indexB: number;
  strategyAId: string;
  strategyBId: string;
  replicates: number;
  basePairSeed: number;
}

/** Compact summary returned by a worker for one PairwiseMatchTask. */
export interface PairwiseTaskOutput {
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
  totalRoundsPlayed: number;
  totalScoreA: number;
  totalScoreB: number;
  sampleSeed: number;
}

/** Builds deterministic unordered pair tasks (i <= j) for a Round-Robin tournament. */
export function buildTournamentTasks(config: TournamentConfig): PairwiseMatchTask[] {
  const tasks: PairwiseMatchTask[] = [];
  const n = config.strategyIds.length;
  const replicates = Math.max(1, Math.floor(config.replicates));

  for (let i = 0; i < n; i += 1) {
    const startJ = config.includeMirrorMatches ? i : i + 1;
    for (let j = startJ; j < n; j += 1) {
      const strategyAId = config.strategyIds[i]!;
      const strategyBId = config.strategyIds[j]!;
      tasks.push({
        indexA: i,
        indexB: j,
        strategyAId,
        strategyBId,
        replicates,
        basePairSeed: deriveSeed(config.seed, i, j),
      });
    }
  }
  return tasks;
}

/** Executes a batch of pairwise tasks synchronously (shared by main thread and workers). */
export function executePairwiseBatch(
  tasks: readonly PairwiseMatchTask[],
  payoffs: PayoffMatrix,
  horizon: HorizonConfig,
  noise: number,
): PairwiseTaskOutput[] {
  return tasks.map((task) => {
    let sumMeanA = 0;
    let sumMeanB = 0;
    let sumCoopA = 0;
    let sumCoopB = 0;
    let winsA = 0;
    let winsB = 0;
    let ties = 0;
    let totalRoundsPlayed = 0;
    let totalScoreA = 0;
    let totalScoreB = 0;
    const sampleSeed = deriveSeed(task.basePairSeed, 0);

    for (let rep = 0; rep < task.replicates; rep += 1) {
      const match = runMatch({
        strategyAId: task.strategyAId,
        strategyBId: task.strategyBId,
        payoffs,
        horizon,
        noise,
        seed: deriveSeed(task.basePairSeed, rep),
      });

      const s = match.summary;
      sumMeanA += s.meanScoreA;
      sumMeanB += s.meanScoreB;
      sumCoopA += s.cooperationRateA;
      sumCoopB += s.cooperationRateB;
      totalRoundsPlayed += s.roundsPlayed;
      totalScoreA += s.totalScoreA;
      totalScoreB += s.totalScoreB;

      if (s.winner === 'A') winsA += 1;
      else if (s.winner === 'B') winsB += 1;
      else ties += 1;
    }

    const r = task.replicates;
    return {
      strategyAId: task.strategyAId,
      strategyBId: task.strategyBId,
      replicates: r,
      meanScoreA: sumMeanA / r,
      meanScoreB: sumMeanB / r,
      cooperationRateA: sumCoopA / r,
      cooperationRateB: sumCoopB / r,
      winRateA: winsA / r,
      winRateB: winsB / r,
      tieRate: ties / r,
      totalRoundsPlayed,
      totalScoreA,
      totalScoreB,
      sampleSeed,
    };
  });
}

/** Aggregates pairwise outputs into a full Round-Robin leaderboard and N x N matrix. */
export function aggregateTournamentOutputs(
  config: TournamentConfig,
  outputs: readonly PairwiseTaskOutput[],
  elapsedMs: number,
  workersUsed: number,
): TournamentResult {
  const matrix: Record<string, Record<string, PairwiseSummary>> = {};
  const stats = new Map<
    string,
    {
      matchesPlayed: number;
      totalScore: number;
      totalRounds: number;
      sumCoopRate: number;
      wins: number;
      losses: number;
      ties: number;
    }
  >();

  for (const id of config.strategyIds) {
    matrix[id] = {};
    stats.set(id, {
      matchesPlayed: 0,
      totalScore: 0,
      totalRounds: 0,
      sumCoopRate: 0,
      wins: 0,
      losses: 0,
      ties: 0,
    });
  }

  let totalMatchesSimulated = 0;

  for (const out of outputs) {
    totalMatchesSimulated += out.replicates;
    const isMirror = out.strategyAId === out.strategyBId;

    matrix[out.strategyAId]![out.strategyBId] = {
      strategyAId: out.strategyAId,
      strategyBId: out.strategyBId,
      replicates: out.replicates,
      meanScoreA: out.meanScoreA,
      meanScoreB: out.meanScoreB,
      cooperationRateA: out.cooperationRateA,
      cooperationRateB: out.cooperationRateB,
      winRateA: out.winRateA,
      winRateB: out.winRateB,
      tieRate: out.tieRate,
      sampleSeed: out.sampleSeed,
    };

    if (!isMirror) {
      matrix[out.strategyBId]![out.strategyAId] = {
        strategyAId: out.strategyBId,
        strategyBId: out.strategyAId,
        replicates: out.replicates,
        meanScoreA: out.meanScoreB,
        meanScoreB: out.meanScoreA,
        cooperationRateA: out.cooperationRateB,
        cooperationRateB: out.cooperationRateA,
        winRateA: out.winRateB,
        winRateB: out.winRateA,
        tieRate: out.tieRate,
        sampleSeed: out.sampleSeed,
      };
    }

    const statA = stats.get(out.strategyAId)!;
    statA.matchesPlayed += out.replicates;
    statA.totalScore += out.totalScoreA;
    statA.totalRounds += out.totalRoundsPlayed;
    statA.sumCoopRate += out.cooperationRateA * out.replicates;
    statA.wins += Math.round(out.winRateA * out.replicates);
    statA.losses += Math.round(out.winRateB * out.replicates);
    statA.ties += Math.round(out.tieRate * out.replicates);

    if (!isMirror) {
      const statB = stats.get(out.strategyBId)!;
      statB.matchesPlayed += out.replicates;
      statB.totalScore += out.totalScoreB;
      statB.totalRounds += out.totalRoundsPlayed;
      statB.sumCoopRate += out.cooperationRateB * out.replicates;
      statB.wins += Math.round(out.winRateB * out.replicates);
      statB.losses += Math.round(out.winRateA * out.replicates);
      statB.ties += Math.round(out.tieRate * out.replicates);
    }
  }

  const unsorted: LeaderboardEntry[] = config.strategyIds.map((id) => {
    const s = stats.get(id)!;
    return {
      rank: 0,
      strategyId: id,
      matchesPlayed: s.matchesPlayed,
      totalScore: s.totalScore,
      meanScorePerRound: s.totalRounds > 0 ? s.totalScore / s.totalRounds : 0,
      meanCooperationRate: s.matchesPlayed > 0 ? s.sumCoopRate / s.matchesPlayed : 0,
      wins: s.wins,
      losses: s.losses,
      ties: s.ties,
    };
  });

  unsorted.sort((a, b) => {
    if (b.meanScorePerRound !== a.meanScorePerRound) {
      return b.meanScorePerRound - a.meanScorePerRound;
    }
    return b.wins - a.wins;
  });

  const leaderboard = unsorted.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));

  return {
    config,
    leaderboard,
    matrix,
    totalMatchesSimulated,
    elapsedMs,
    workersUsed,
  };
}

/** Runs a complete Round-Robin tournament synchronously on the current thread. */
export function runTournamentSync(config: TournamentConfig): TournamentResult {
  const start = performance.now();
  const tasks = buildTournamentTasks(config);
  const outputs = executePairwiseBatch(tasks, config.payoffs, config.horizon, config.noise);
  const elapsedMs = performance.now() - start;
  return aggregateTournamentOutputs(config, outputs, elapsedMs, 1);
}

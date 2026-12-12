import { flipAction, scoreRound, validatePayoffMatrix } from './payoffs';
import { createSeededRng, deriveSeed } from './rng';
import { getStrategy } from './strategies';
import type { Action, MatchConfig, MatchResult, MatchSummary, RoundRecord } from './types';

function shouldContinue(
  roundIndex: number,
  config: MatchConfig,
  horizonRng: () => number,
): boolean {
  if (config.horizon.type === 'fixed') {
    return roundIndex < config.horizon.rounds;
  }
  if (roundIndex >= config.horizon.maxRounds) {
    return false;
  }
  if (roundIndex === 0) {
    return true;
  }
  return horizonRng() < config.horizon.continuationProbability;
}

/**
 * Executes a single Iterated Prisoner's Dilemma match between two strategies.
 * Uses separate seeded PRNG streams for strategy A, strategy B, noise, and horizon
 * so decisions remain isolated and reproducible.
 */
export function runMatch(config: MatchConfig): MatchResult {
  const validation = validatePayoffMatrix(config.payoffs);
  if (!validation.valid) {
    throw new Error(validation.errors.join(' '));
  }
  if (config.noise < 0 || config.noise > 0.5) {
    throw new Error('Noise probability must be within [0, 0.5].');
  }

  const defA = getStrategy(config.strategyAId);
  const defB = getStrategy(config.strategyBId);
  const agentA = defA.create();
  const agentB = defB.create();

  const rngA = createSeededRng(deriveSeed(config.seed, 1));
  const rngB = createSeededRng(deriveSeed(config.seed, 2));
  const noiseRng = createSeededRng(deriveSeed(config.seed, 3));
  const horizonRng = createSeededRng(deriveSeed(config.seed, 4));

  const historyA: Action[] = [];
  const historyB: Action[] = [];
  const rounds: RoundRecord[] = [];

  let scoreA = 0;
  let scoreB = 0;
  let coopA = 0;
  let coopB = 0;
  let cc = 0;
  let dd = 0;
  let dc = 0;
  let cd = 0;
  let noiseFlipsCount = 0;

  let round = 0;
  while (shouldContinue(round, config, horizonRng)) {
    const intendedA = agentA.decide({
      round,
      ownHistory: historyA,
      opponentHistory: historyB,
      ownScore: scoreA,
      opponentScore: scoreB,
      payoffs: config.payoffs,
      random: rngA,
    });

    const intendedB = agentB.decide({
      round,
      ownHistory: historyB,
      opponentHistory: historyA,
      ownScore: scoreB,
      opponentScore: scoreA,
      payoffs: config.payoffs,
      random: rngB,
    });

    const flippedA = config.noise > 0 && noiseRng() < config.noise;
    const flippedB = config.noise > 0 && noiseRng() < config.noise;
    const actionA = flippedA ? flipAction(intendedA) : intendedA;
    const actionB = flippedB ? flipAction(intendedB) : intendedB;

    if (flippedA) noiseFlipsCount += 1;
    if (flippedB) noiseFlipsCount += 1;

    const [payoffA, payoffB] = scoreRound(actionA, actionB, config.payoffs);
    scoreA += payoffA;
    scoreB += payoffB;

    if (actionA === 'C') coopA += 1;
    if (actionB === 'C') coopB += 1;

    if (actionA === 'C' && actionB === 'C') cc += 1;
    else if (actionA === 'D' && actionB === 'D') dd += 1;
    else if (actionA === 'D' && actionB === 'C') dc += 1;
    else cd += 1;

    historyA.push(actionA);
    historyB.push(actionB);

    rounds.push({
      round,
      intendedA,
      intendedB,
      actionA,
      actionB,
      flippedA,
      flippedB,
      payoffA,
      payoffB,
      cumulativeA: scoreA,
      cumulativeB: scoreB,
    });

    round += 1;
  }

  const roundsPlayed = rounds.length;
  const winner: MatchSummary['winner'] = scoreA > scoreB ? 'A' : scoreB > scoreA ? 'B' : 'tie';

  const summary: MatchSummary = {
    roundsPlayed,
    totalScoreA: scoreA,
    totalScoreB: scoreB,
    meanScoreA: roundsPlayed > 0 ? scoreA / roundsPlayed : 0,
    meanScoreB: roundsPlayed > 0 ? scoreB / roundsPlayed : 0,
    cooperationRateA: roundsPlayed > 0 ? coopA / roundsPlayed : 0,
    cooperationRateB: roundsPlayed > 0 ? coopB / roundsPlayed : 0,
    mutualCooperationCount: cc,
    mutualDefectionCount: dd,
    exploitationACount: dc,
    exploitationBCount: cd,
    noiseFlipsCount,
    winner,
  };

  return {
    strategyAId: config.strategyAId,
    strategyBId: config.strategyBId,
    seed: config.seed,
    rounds,
    summary,
  };
}

import { scoreRound } from '../payoffs';
import type { Action, StrategyContext, StrategyDefinition } from '../types';

export const pavlov: StrategyDefinition = {
  metadata: {
    id: 'pavlov',
    name: 'Pavlov (WSLS)',
    shortName: 'WSLS',
    category: 'adaptive',
    nice: true,
    forgiving: true,
    stochastic: false,
    author: 'Nowak & Sigmund (1993)',
    summary:
      'Win-Stay, Lose-Shift: repeats its last move if it earned R or T, and switches if it earned P or S.',
    rule: 'Round 0: C. Repeat last move if last payoff >= R (CC or DC); switch move otherwise (CD or DD).',
  },
  create: () => ({
    id: 'pavlov',
    decide: (ctx: StrategyContext): Action => {
      const len = ctx.ownHistory.length;
      if (len === 0) return 'C';
      const myLast = ctx.ownHistory[len - 1]!;
      const oppLast = ctx.opponentHistory[len - 1]!;
      const [myPayoff] = scoreRound(myLast, oppLast, ctx.payoffs);
      // Win = earned at least mutual cooperation reward (R or T); Lose = earned P or S
      if (myPayoff >= ctx.payoffs.reward) {
        return myLast;
      }
      return myLast === 'C' ? 'D' : 'C';
    },
  }),
};

export const gradual: StrategyDefinition = {
  metadata: {
    id: 'gradual',
    name: 'Gradual',
    shortName: 'GRAD',
    category: 'retaliatory',
    nice: true,
    forgiving: true,
    stochastic: false,
    author: 'Beaufils, Delahaye & Mathieu (1996)',
    summary:
      'Escalates punishment proportionally to total opponent defections, then offers two calming cooperations.',
    rule: 'On opponent’s k-th defection (when idle), defect k times then cooperate twice.',
  },
  create: () => {
    let opponentDefections = 0;
    let punishRemaining = 0;
    let calmRemaining = 0;

    return {
      id: 'gradual',
      decide: (ctx: StrategyContext): Action => {
        const oppLast = ctx.opponentHistory[ctx.opponentHistory.length - 1];
        if (oppLast === 'D') {
          opponentDefections += 1;
          if (punishRemaining === 0 && calmRemaining === 0) {
            punishRemaining = opponentDefections;
            calmRemaining = 2;
          }
        }

        if (punishRemaining > 0) {
          punishRemaining -= 1;
          return 'D';
        }
        if (calmRemaining > 0) {
          calmRemaining -= 1;
          return 'C';
        }
        return 'C';
      },
    };
  },
};

export const detective: StrategyDefinition = {
  metadata: {
    id: 'detective',
    name: 'Detective (Prober)',
    shortName: 'DET',
    category: 'adaptive',
    nice: false,
    forgiving: true,
    stochastic: false,
    author: 'Nicky Case / Axelrod Probers',
    summary:
      'Probes with [C, D, C, C] to test whether the opponent retaliates. Exploits pushovers; respects retaliators with TFT.',
    rule: 'Play C, D, C, C. If opponent never defected in rounds 0..3, play ALLD; otherwise play TFT.',
  },
  create: () => {
    const opening: Action[] = ['C', 'D', 'C', 'C'];
    let opponentRetaliated = false;

    return {
      id: 'detective',
      decide: (ctx: StrategyContext): Action => {
        const oppLast = ctx.opponentHistory[ctx.opponentHistory.length - 1];
        if (ctx.round <= 4 && oppLast === 'D') {
          opponentRetaliated = true;
        }
        if (ctx.round < opening.length) {
          return opening[ctx.round]!;
        }
        if (!opponentRetaliated) {
          return 'D';
        }
        return oppLast ?? 'C';
      },
    };
  },
};

export const extort2: StrategyDefinition = {
  metadata: {
    id: 'extort-2',
    name: 'ZD Extort-2',
    shortName: 'EXT2',
    category: 'stochastic',
    nice: false,
    forgiving: true,
    stochastic: true,
    author: 'Press & Dyson (2012)',
    summary:
      'Zero-Determinant extortionate strategy enforcing a 2:1 surplus advantage over mutual defection in pairwise play.',
    rule: 'Round 0: C. P(C|CC)=8/9, P(C|CD)=1/2, P(C|DC)=1/3, P(C|DD)=0.',
  },
  create: () => ({
    id: 'extort-2',
    decide: (ctx: StrategyContext): Action => {
      const len = ctx.ownHistory.length;
      if (len === 0) return 'C';
      const myLast = ctx.ownHistory[len - 1]!;
      const oppLast = ctx.opponentHistory[len - 1]!;
      let coopProb = 0;
      if (myLast === 'C' && oppLast === 'C') coopProb = 8 / 9;
      else if (myLast === 'C' && oppLast === 'D') coopProb = 0.5;
      else if (myLast === 'D' && oppLast === 'C') coopProb = 1 / 3;
      else coopProb = 0;
      return ctx.random() < coopProb ? 'C' : 'D';
    },
  }),
};

export const adaptive: StrategyDefinition = {
  metadata: {
    id: 'adaptive',
    name: 'Adaptive',
    shortName: 'ADPT',
    category: 'adaptive',
    nice: false,
    forgiving: true,
    stochastic: false,
    author: 'Tzafestas (2000)',
    summary:
      'Runs an 11-round calibration (6×C, 5×D) and continually picks whichever action yielded the higher mean payoff.',
    rule: 'Play 6 C then 5 D; afterward choose argmax(meanPayoff(C), meanPayoff(D)).',
  },
  create: () => {
    const calibration: Action[] = ['C', 'C', 'C', 'C', 'C', 'C', 'D', 'D', 'D', 'D', 'D'];
    let sumC = 0;
    let countC = 0;
    let sumD = 0;
    let countD = 0;

    return {
      id: 'adaptive',
      decide: (ctx: StrategyContext): Action => {
        const len = ctx.ownHistory.length;
        if (len > 0) {
          const myLast = ctx.ownHistory[len - 1]!;
          const oppLast = ctx.opponentHistory[len - 1]!;
          const [lastPayoff] = scoreRound(myLast, oppLast, ctx.payoffs);
          if (myLast === 'C') {
            sumC += lastPayoff;
            countC += 1;
          } else {
            sumD += lastPayoff;
            countD += 1;
          }
        }

        if (ctx.round < calibration.length) {
          return calibration[ctx.round]!;
        }
        const meanC = countC > 0 ? sumC / countC : 0;
        const meanD = countD > 0 ? sumD / countD : 0;
        return meanC >= meanD ? 'C' : 'D';
      },
    };
  },
};

export const ADAPTIVE_STRATEGIES: StrategyDefinition[] = [
  pavlov,
  gradual,
  detective,
  extort2,
  adaptive,
];

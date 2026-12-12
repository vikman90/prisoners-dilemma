import type { Action, StrategyContext, StrategyDefinition } from '../types';

function lastOpponentMove(ctx: StrategyContext): Action | undefined {
  return ctx.opponentHistory[ctx.opponentHistory.length - 1];
}

export const titForTat: StrategyDefinition = {
  metadata: {
    id: 'tit-for-tat',
    name: 'Tit-for-Tat',
    shortName: 'TFT',
    category: 'retaliatory',
    nice: true,
    forgiving: true,
    stochastic: false,
    author: 'Anatol Rapoport (1980)',
    summary:
      'Winner of both Axelrod tournaments. Starts friendly and mirrors the opponent’s previous move.',
    rule: 'Round 0: C. Afterward, play opponent’s move from round t-1.',
  },
  create: () => ({
    id: 'tit-for-tat',
    decide: (ctx) => lastOpponentMove(ctx) ?? 'C',
  }),
};

export const suspiciousTitForTat: StrategyDefinition = {
  metadata: {
    id: 'suspicious-tit-for-tat',
    name: 'Suspicious Tit-for-Tat',
    shortName: 'STFT',
    category: 'retaliatory',
    nice: false,
    forgiving: true,
    stochastic: false,
    author: 'Axelrod Variants',
    summary: 'Like Tit-for-Tat, but opens with defection to guard against exploitation.',
    rule: 'Round 0: D. Afterward, copy opponent’s previous move.',
  },
  create: () => ({
    id: 'suspicious-tit-for-tat',
    decide: (ctx) => lastOpponentMove(ctx) ?? 'D',
  }),
};

export const titForTwoTats: StrategyDefinition = {
  metadata: {
    id: 'tit-for-two-tats',
    name: 'Tit-for-Two-Tats',
    shortName: 'TF2T',
    category: 'cooperative',
    nice: true,
    forgiving: true,
    stochastic: false,
    author: 'John Maynard Smith',
    summary:
      'More forgiving than TFT: tolerates isolated mistakes or noise, retaliating only after two consecutive defections.',
    rule: 'Play D only if opponent played D in both of the last two rounds; otherwise C.',
  },
  create: () => ({
    id: 'tit-for-two-tats',
    decide: (ctx) => {
      const len = ctx.opponentHistory.length;
      if (len < 2) return 'C';
      return ctx.opponentHistory[len - 1] === 'D' && ctx.opponentHistory[len - 2] === 'D'
        ? 'D'
        : 'C';
    },
  }),
};

export const generousTitForTat: StrategyDefinition = {
  metadata: {
    id: 'generous-tit-for-tat',
    name: 'Generous Tit-for-Tat',
    shortName: 'GTFT',
    category: 'stochastic',
    nice: true,
    forgiving: true,
    stochastic: true,
    author: 'Martin Nowak & Karl Sigmund',
    summary:
      'Breaks retaliation loops caused by noise by occasionally forgiving an opponent’s defection.',
    rule: 'Round 0: C. If opponent cooperated, play C; if opponent defected, forgive (C) with p = 0.15.',
  },
  create: () => ({
    id: 'generous-tit-for-tat',
    decide: (ctx) => {
      const prev = lastOpponentMove(ctx);
      if (prev === undefined || prev === 'C') return 'C';
      return ctx.random() < 0.15 ? 'C' : 'D';
    },
  }),
};

export const grimTrigger: StrategyDefinition = {
  metadata: {
    id: 'grim-trigger',
    name: 'Grim Trigger',
    shortName: 'GRIM',
    category: 'retaliatory',
    nice: true,
    forgiving: false,
    stochastic: false,
    author: 'James Friedman (1971)',
    summary:
      'Cooperates indefinitely until the first betrayal, after which it defects permanently.',
    rule: 'Play C until opponent plays D at least once, then play D forever.',
  },
  create: () => {
    let triggered = false;
    return {
      id: 'grim-trigger',
      decide: (ctx) => {
        if (!triggered && lastOpponentMove(ctx) === 'D') {
          triggered = true;
        }
        return triggered ? 'D' : 'C';
      },
    };
  },
};

export const joss: StrategyDefinition = {
  metadata: {
    id: 'joss',
    name: 'Joss (Sneaky TFT)',
    shortName: 'JOSS',
    category: 'stochastic',
    nice: false,
    forgiving: true,
    stochastic: true,
    author: 'Johann Joss (1980)',
    summary:
      'Mirrors Tit-for-Tat but sneaks in unprovoked defections 10% of the time—often triggering costly retaliation.',
    rule: 'Play TFT, except when about to cooperate: defect with probability 0.10.',
  },
  create: () => ({
    id: 'joss',
    decide: (ctx) => {
      const prev = lastOpponentMove(ctx);
      if (prev === 'D') return 'D';
      return ctx.random() < 0.1 ? 'D' : 'C';
    },
  }),
};

export const AXELROD_STRATEGIES: StrategyDefinition[] = [
  titForTat,
  suspiciousTitForTat,
  titForTwoTats,
  generousTitForTat,
  grimTrigger,
  joss,
];

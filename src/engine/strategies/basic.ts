import type { Action, StrategyContext, StrategyDefinition } from '../types';

export const alwaysCooperate: StrategyDefinition = {
  metadata: {
    id: 'always-cooperate',
    name: 'Always Cooperate',
    shortName: 'ALLC',
    category: 'cooperative',
    nice: true,
    forgiving: true,
    stochastic: false,
    author: 'Baseline',
    summary: 'Unconditionally cooperates in every round regardless of opponent behavior.',
    rule: 'Always play C.',
  },
  create: () => ({
    id: 'always-cooperate',
    decide: () => 'C',
  }),
};

export const alwaysDefect: StrategyDefinition = {
  metadata: {
    id: 'always-defect',
    name: 'Always Defect',
    shortName: 'ALLD',
    category: 'defective',
    nice: false,
    forgiving: false,
    stochastic: false,
    author: 'Baseline',
    summary: 'Unconditionally defects in every round, seeking maximum exploitation.',
    rule: 'Always play D.',
  },
  create: () => ({
    id: 'always-defect',
    decide: () => 'D',
  }),
};

export const randomStrategy: StrategyDefinition = {
  metadata: {
    id: 'random',
    name: 'Random (50/50)',
    shortName: 'RAND',
    category: 'stochastic',
    nice: false,
    forgiving: true,
    stochastic: true,
    author: 'Baseline',
    summary: 'Flips a fair coin each round to choose between cooperation and defection.',
    rule: 'Play C with probability 0.5, otherwise D.',
  },
  create: () => ({
    id: 'random',
    decide: (ctx: StrategyContext): Action => (ctx.random() < 0.5 ? 'C' : 'D'),
  }),
};

export const alternator: StrategyDefinition = {
  metadata: {
    id: 'alternator',
    name: 'Alternator',
    shortName: 'ALT',
    category: 'defective',
    nice: false,
    forgiving: true,
    stochastic: false,
    author: 'Baseline',
    summary: 'Strictly alternates between cooperation and defection starting with C.',
    rule: 'Play C on even rounds (0, 2, ...), D on odd rounds.',
  },
  create: () => ({
    id: 'alternator',
    decide: (ctx: StrategyContext): Action => (ctx.round % 2 === 0 ? 'C' : 'D'),
  }),
};

export const BASIC_STRATEGIES: StrategyDefinition[] = [
  alwaysCooperate,
  alwaysDefect,
  randomStrategy,
  alternator,
];

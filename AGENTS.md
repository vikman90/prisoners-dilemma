# AGENTS.md

Guidelines for AI coding agents and automated contributors working in **Prisoner's Dilemma Lab**.

## Repository Overview

- **Stack**: TypeScript (strict mode), React 19, Vite, Web Workers, Vitest + Testing Library, ESLint, Prettier.
- **License**: MIT.
- **Language Policy**: All code, comments, documentation, and commit messages MUST be written in **English**.

## Directory Structure

- `src/engine/` — Pure, DOM-free simulation core (`types.ts`, `rng.ts`, `payoffs.ts`, `match.ts`, `tournament.ts`, `evolution.ts`, `strategies/`). Never import React, `window`, or `Worker` inside `src/engine/`.
- `src/workers/` — Web Worker protocol, worker entrypoint (`simulation.worker.ts`), and parallel queue pool (`workerPool.ts`).
- `src/ui/` — React presentation components, SVG charts, EN/ES translations (`i18n.ts`), and colors.
- `tests/` — Vitest unit and integration tests (`tests/engine/`, `tests/workers/`, `tests/ui/`).
- `docs/` — Game theory background and strategy reference documentation.

## Essential Verification Commands

Run these before committing any changes:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Engineering Rules & Invariants

1. **Determinism**: Never use `Math.random()` inside `src/engine/`. Always use the seeded `context.random()` or `createSeededRng(deriveSeed(...))`.
2. **Parallel Equivalence**: Any change to tournament or evolutionary execution MUST preserve bit-for-bit equivalence between `runTournamentSync` / `runEvolutionSync` and `runTournamentParallel` / `runEvolutionParallel`.
3. **Payoff Validation**: Do not bypass `validatePayoffMatrix` in `runMatch`. Standard Prisoner's Dilemma requires `T > R > P > S`.
4. **Adding a New Strategy**:
   - Implement a `StrategyDefinition` in `src/engine/strategies/` with complete `metadata` (`id`, `name`, `shortName`, `category`, `nice`, `forgiving`, `stochastic`, `author`, `summary`, `rule`).
   - Register it in `STRATEGY_CATALOG` in `src/engine/strategies/index.ts`.
   - Add unit tests in `tests/engine/strategies.test.ts` verifying its behavior against cooperative, defective, and alternating opponents.
   - Document it in `README.md` and `docs/STRATEGIES.md`.
5. **Commit Convention**: Use meaningful English [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `test:`, `docs:`, `refactor:`, `ci:`, `chore:`).

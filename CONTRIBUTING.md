# Contributing to Prisoner's Dilemma Lab

Thank you for considering contributing to **Prisoner's Dilemma Lab**!

## Development Workflow

1. Fork the repository and create a feature branch from `main`.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Make your changes while keeping the simulation engine (`src/engine/`) pure and free of DOM/UI dependencies.
4. Add or update unit/integration tests under `tests/`.
5. Run the full verification suite before pushing:
   ```bash
   npm run typecheck
   npm run lint
   npm run format:check
   npm test
   npm run build
   ```

## Adding a Strategy

1. Add your `StrategyDefinition` under `src/engine/strategies/`.
2. Register it in `src/engine/strategies/index.ts`.
3. Ensure deterministic behavior by only using `ctx.random()` for stochastic choices.
4. Add behavioral tests in `tests/engine/strategies.test.ts`.
5. Update `docs/STRATEGIES.md` and `README.md`.

## Commit Messages

Please write clear, meaningful commit messages in **English** following [Conventional Commits](https://www.conventionalcommits.org/):

- `feat: add Omega Tit-for-Tat strategy`
- `fix: handle edge case in probabilistic horizon cap`
- `test: add replicator dynamics convergence tests`
- `docs: expand Zero-Determinant strategy notes`

# Contributing to Prisoner's Dilemma Lab (Python + FastAPI)

Thank you for considering contributing to **Prisoner's Dilemma Lab**!

## Development Workflow

1. Fork the repository and create a feature branch.
2. Set up both environments:
   ```bash
   python3 -m venv .venv
   .venv/bin/pip install -r requirements.txt
   npm install
   ```
3. Keep `backend/engine/` pure and free of FastAPI/HTTP dependencies.
4. Add tests under `tests/backend/` (pytest) and `tests/ui/` (Vitest).
5. Run the full verification suite before pushing:
   ```bash
   .venv/bin/ruff check backend tests/backend
   .venv/bin/mypy backend
   .venv/bin/pytest
   npm run typecheck
   npm run lint
   npm run format:check
   npm test
   npm run build
   ```

## Adding a Strategy

1. Add your `StrategyDefinition` under `backend/engine/strategies/`.
2. Register it in `backend/engine/strategies/__init__.py`.
3. Add Spanish localization in `src/ui/i18n.ts` (`STRATEGY_ES_TEXT`).
4. Add behavioral tests in `tests/backend/test_strategies.py`.
5. Update `docs/STRATEGIES.md` and `README.md`.

## Commit Messages

Use clear, meaningful commit messages in **English** following [Conventional Commits](https://www.conventionalcommits.org/).

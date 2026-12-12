# AGENTS.md

Guidelines for AI coding agents and automated contributors working on the **Python + FastAPI** branch of **Prisoner's Dilemma Lab**.

## Repository Overview

- **Backend Stack**: Python 3.11+, FastAPI, Pydantic v2, `concurrent.futures.ProcessPoolExecutor`, pytest, ruff, mypy (strict).
- **Frontend Stack**: TypeScript (strict mode), React 19, Vite, Vitest + Testing Library, ESLint, Prettier.
- **License**: MIT.
- **Language Policy**: All code, comments, documentation, and commit messages MUST be written in **English**.

## Directory Structure

- `backend/engine/` — Pure simulation core (`types.py`, `rng.py`, `payoffs.py`, `match.py`, `tournament.py`, `evolution.py`, `parallel.py`, `strategies/`). Never import `fastapi` or `starlette` inside `backend/engine/`.
- `backend/api/` — Pydantic schemas (`schemas.py`) and FastAPI HTTP/WebSocket routes (`main.py`).
- `src/` — React presentation layer (`api/client.ts`, `types/simulation.ts`, `ui/`).
- `tests/backend/` — pytest tests for payoffs, strategies, match runner, `ProcessPoolExecutor` equivalence, and FastAPI endpoints.
- `tests/ui/` — Vitest + Testing Library integration tests with mocked API responses.
- `docs/` — Game theory background and strategy reference documentation.

## Essential Verification Commands

Run these before committing any changes:

```bash
.venv/bin/ruff check backend tests/backend
.venv/bin/mypy backend
.venv/bin/pytest
npm run typecheck
npm run lint
npm test
npm run build
```

## Engineering Rules & Invariants

1. **Determinism**: Never use Python's unseeded global `random` module inside `backend/engine/`. Always use `context.random()` or `create_seeded_rng(derive_seed(...))`.
2. **Parallel Picklability & Equivalence**: Any worker function submitted to `ProcessPoolExecutor` must be a top-level importable symbol using picklable dataclasses, and `run_tournament_parallel` / `run_evolution_parallel` MUST produce bit-for-bit identical results to `run_tournament_sync` / `run_evolution_sync`.
3. **Payoff Validation**: Do not bypass `validate_payoff_matrix` in `run_match`. Standard Prisoner's Dilemma requires `T > R > P > S`.
4. **Adding a New Strategy**:
   - Implement a `StrategyDefinition` in `backend/engine/strategies/` with complete `StrategyMetadata`.
   - Register it in `STRATEGY_CATALOG` in `backend/engine/strategies/__init__.py`.
   - Add Spanish translations for `name`, `author`, `summary`, and `rule` in `src/ui/i18n.ts` (`STRATEGY_ES_TEXT`).
   - Add unit tests in `tests/backend/test_strategies.py`.
   - Document it in `README.md` and `docs/STRATEGIES.md`.
5. **Commit Convention**: Use meaningful English [Conventional Commits](https://www.conventionalcommits.org/).

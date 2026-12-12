# Prisoner's Dilemma Lab (Python + FastAPI Edition)

[![CI](https://github.com/vikman90/prisoners-dilemma/actions/workflows/ci.yml/badge.svg?branch=python-fastapi)](https://github.com/vikman90/prisoners-dilemma/actions/workflows/ci.yml)
[![Live Demo (main)](<https://img.shields.io/badge/Live_Demo_(main)-GitHub_Pages-10b981?logo=githubpages&logoColor=white>)](https://vikman90.github.io/prisoners-dilemma/)
[![License: MIT](https://img.shields.io/badge/License-MIT-38bdf8.svg)](LICENSE)
[![Python](https://img.shields.io/badge/Python-3.11+-3776ab?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black)](https://react.dev/)

An interactive **Iterated Prisoner's Dilemma (IPD)** simulator and game theory laboratory powered by a **Python + `ProcessPoolExecutor` + FastAPI** backend and a **React / TypeScript** web interface.

Compare arbitrary strategies head-to-head, run multi-process parallel Round-Robin tournaments with live WebSocket progress and $N \times N$ payoff heatmaps, simulate evolutionary replicator dynamics across generations, or play directly against classic and modern bots.

> Looking for the pure browser-side TypeScript + Web Workers version? Check the [`main`](https://github.com/vikman90/prisoners-dilemma/tree/main) branch or try the **[Live Demo on GitHub Pages](https://vikman90.github.io/prisoners-dilemma/)**.

---

## Features

- **1v1 Duel (Head-to-Head)**
  - Pit any strategy against any other (or against itself) with round-by-round move timelines, trembling-hand noise flip markers, cumulative score trajectories, and playback scrubber controls.
- **Parallel Round-Robin Tournament (`ProcessPoolExecutor`)**
  - Dispatches independent pairwise matchups and Monte Carlo replicates across Python worker processes with deterministic seed derivation (`Mulberry32` + `derive_seed`) so parallel and synchronous runs are bit-for-bit identical.
  - Streams live progress over WebSockets (`/api/ws/tournament`) with automatic HTTP fallback, sortable leaderboards, optional mirror matches, and an interactive $N \times N$ payoff heatmap.
- **Evolutionary Dynamics**
  - Simulates population share trajectories using discrete exponential replicator dynamics with configurable selection intensity ($\beta$), mutation rate, presets, and parallel per-generation evaluation.
- **Play vs Bot (Human Arena)**
  - Stateless round-by-round play against any Python strategy via `/api/human/step`, including a **Mystery Opponent** mode.
- **Configurable Environment & Bilingual UI (EN / ES)**
  - Edit $(T, R, P, S)$ with validation of $T > R > P > S$ and $2R > T + S$, toggle fixed or probabilistic horizon ($w$), noise $\epsilon$, PRNG seed, and switch UI + strategy descriptions between English and Spanish.

---

## Built-in Strategy Catalog (15 Strategies)

| ID                       | Name                   | Short  | Nice | Forgiving | Stochastic | Origin                 |
| ------------------------ | ---------------------- | ------ | ---- | --------- | ---------- | ---------------------- |
| `tit-for-tat`            | Tit-for-Tat            | `TFT`  | Yes  | Yes       | No         | Anatol Rapoport (1980) |
| `suspicious-tit-for-tat` | Suspicious Tit-for-Tat | `STFT` | No   | Yes       | No         | Axelrod Variants       |
| `tit-for-two-tats`       | Tit-for-Two-Tats       | `TF2T` | Yes  | Yes       | No         | John Maynard Smith     |
| `generous-tit-for-tat`   | Generous Tit-for-Tat   | `GTFT` | Yes  | Yes       | Yes        | Nowak & Sigmund        |
| `grim-trigger`           | Grim Trigger           | `GRIM` | Yes  | No        | No         | James Friedman (1971)  |
| `joss`                   | Joss (Sneaky TFT)      | `JOSS` | No   | Yes       | Yes        | Johann Joss (1980)     |
| `pavlov`                 | Pavlov (WSLS)          | `WSLS` | Yes  | Yes       | No         | Nowak & Sigmund (1993) |
| `gradual`                | Gradual                | `GRAD` | Yes  | Yes       | No         | Beaufils et al. (1996) |
| `detective`              | Detective (Prober)     | `DET`  | No   | Yes       | No         | Axelrod Probers        |
| `extort-2`               | ZD Extort-2            | `EXT2` | No   | Yes       | Yes        | Press & Dyson (2012)   |
| `adaptive`               | Adaptive               | `ADPT` | No   | Yes       | No         | Tzafestas (2000)       |
| `always-cooperate`       | Always Cooperate       | `ALLC` | Yes  | Yes       | No         | Baseline               |
| `always-defect`          | Always Defect          | `ALLD` | No   | No        | No         | Baseline               |
| `random`                 | Random (50/50)         | `RAND` | No   | Yes       | Yes        | Baseline               |
| `alternator`             | Alternator             | `ALT`  | No   | Yes       | No         | Baseline               |

See [docs/STRATEGIES.md](docs/STRATEGIES.md) and [docs/THEORY.md](docs/THEORY.md) for details.

---

## Getting Started

### Prerequisites

- **Python** >= 3.11
- **Node.js** >= 20 & **npm** >= 10

### Installation

```bash
# 1. Python backend environment
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# 2. Frontend dependencies
npm install
```

### Running in Development (FastAPI + Vite Proxy)

Start the Python backend in one terminal:

```bash
.venv/bin/uvicorn backend.api.main:app --reload --port 8000
```

Start the Vite dev server in a second terminal (proxies `/api/*` and WebSockets to `:8000`):

```bash
npm run dev
```

### Production Single-Server Run

Build the React bundle and serve everything directly from FastAPI:

```bash
npm run build
.venv/bin/uvicorn backend.api.main:app --host 0.0.0.0 --port 8000
```

---

## Verification Commands

```bash
# Backend checks
.venv/bin/ruff check backend tests/backend
.venv/bin/mypy backend
.venv/bin/pytest

# Frontend checks
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
```

---

## Architecture

```text
backend/
├── engine/                 # Pure Python simulation core (no FastAPI imports)
│   ├── types.py            # Dataclasses & StrategyInstance protocol
│   ├── rng.py              # Deterministic Mulberry32 PRNG & derive_seed
│   ├── payoffs.py          # Payoff scoring & T>R>P>S / 2R>T+S validation
│   ├── match.py            # Single iterated match runner
│   ├── tournament.py       # Round-Robin task builder, batch runner & aggregator
│   ├── evolution.py        # Discrete replicator dynamics
│   ├── parallel.py         # ProcessPoolExecutor chunk dispatcher
│   └── strategies/         # 15 strategy implementations & catalog registry
└── api/
    ├── schemas.py          # Pydantic v2 camelCase schemas
    └── main.py             # FastAPI REST, WebSocket streaming & static SPA mount
src/
├── api/client.ts           # Typed HTTP + WebSocket frontend client
├── types/simulation.ts     # Shared TypeScript API contracts & payoff validator
└── ui/                     # React UI views, SVG LineChart, EN/ES i18n
```

---

## Contributing & License

See [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md). Licensed under the [MIT License](LICENSE).

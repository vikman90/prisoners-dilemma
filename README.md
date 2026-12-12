# Prisoner's Dilemma Lab

[![CI](https://github.com/vikman90/prisoners-dilemma/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/vikman90/prisoners-dilemma/actions/workflows/ci.yml)
[![Deploy to GitHub Pages](https://github.com/vikman90/prisoners-dilemma/actions/workflows/deploy.yml/badge.svg?branch=main)](https://vikman90.github.io/prisoners-dilemma/)
[![Live Demo](https://img.shields.io/badge/Live_Demo-GitHub_Pages-10b981?logo=githubpages&logoColor=white)](https://vikman90.github.io/prisoners-dilemma/)
[![License: MIT](https://img.shields.io/badge/License-MIT-38bdf8.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=black)](https://react.dev/)
[![Vitest](https://img.shields.io/badge/Tested_with-Vitest-6e9f18?logo=vitest&logoColor=white)](https://vitest.dev/)

An interactive **Iterated Prisoner's Dilemma (IPD)** simulator and game theory laboratory built with **TypeScript**, **React**, and **parallel Web Workers**.

Compare arbitrary strategies head-to-head, run parallel Round-Robin tournaments with $N \times N$ payoff heatmaps, simulate evolutionary replicator dynamics across generations, or play directly against classic and modern bots.

> **Live Demo:** **[vikman90.github.io/prisoners-dilemma](https://vikman90.github.io/prisoners-dilemma/)** — runs 100% client-side with parallel Web Workers.
>
> _Looking for the Python + FastAPI + `ProcessPoolExecutor` implementation? Check the [`python-fastapi`](https://github.com/vikman90/prisoners-dilemma/tree/python-fastapi) branch._

---

## Features

- **1v1 Duel (Head-to-Head)**
  - Pit any strategy against any other (or against itself) with round-by-round move timelines, trembling-hand noise flip markers, cumulative score trajectories, and playback scrubber controls.
- **Parallel Round-Robin Tournament**
  - Dispatches independent pairwise matchups and Monte Carlo replicates across a pool of **Web Workers** (`navigator.hardwareConcurrency`) with deterministic seed derivation so parallel and synchronous runs are bit-for-bit identical.
  - Includes sortable leaderboards, optional mirror matches, and an interactive $N \times N$ payoff heatmap (click any cell to open that exact pair in **1v1 Duel**).
- **Evolutionary Dynamics**
  - Simulates population share trajectories using discrete exponential replicator dynamics with configurable selection intensity ($\beta$), mutation rate, presets, and parallel per-generation evaluation.
- **Play vs Bot (Human Arena)**
  - Play interactively against any strategy in the catalog, including a **Mystery Opponent** mode that hides the bot's identity until you reveal it.
- **Configurable Environment**
  - Edit the $2 \times 2$ payoff matrix $(T, R, P, S)$ with live validation of $T > R > P > S$ and Axelrod's iterated condition $2R > T + S$.
  - Toggle **Fixed Rounds** or **Probabilistic Continuation** (_shadow of the future_ $w$), trembling-hand noise $\epsilon$, and deterministic PRNG seeds.
- **Bilingual UI (EN / ES)**
  - Instant header toggle between English and Spanish.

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

See [docs/STRATEGIES.md](docs/STRATEGIES.md) and [docs/THEORY.md](docs/THEORY.md) for mathematical details.

---

## Getting Started

### Prerequisites

- **Node.js** >= 20
- **npm** >= 10

### Installation & Development

```bash
npm install
npm run dev
```

### Scripts

| Command                 | Description                                                  |
| ----------------------- | ------------------------------------------------------------ |
| `npm run dev`           | Start Vite development server                                |
| `npm run build`         | Type-check (`tsc -b`) and build production bundle to `dist/` |
| `npm run preview`       | Preview production build locally                             |
| `npm test`              | Run Vitest unit & UI integration tests                       |
| `npm run test:coverage` | Run tests with V8 coverage report                            |
| `npm run typecheck`     | Run strict TypeScript check (`tsc --noEmit`)                 |
| `npm run lint`          | Run ESLint across all `.ts` / `.tsx` files                   |
| `npm run format:check`  | Verify Prettier formatting                                   |

---

## Architecture

```text
src/
├── engine/                 # Pure, deterministic simulation engine (framework-free)
│   ├── types.ts            # Core domain interfaces and configs
│   ├── rng.ts              # Mulberry32 PRNG and order-independent seed mixing
│   ├── payoffs.ts          # Payoff scoring and T>R>P>S / 2R>T+S validation
│   ├── match.ts            # Single iterated match runner (fixed or probabilistic horizon)
│   ├── tournament.ts       # Round-Robin task builder, batch executor, and aggregator
│   ├── evolution.ts        # Replicator dynamics & share normalization
│   └── strategies/         # Modular strategy implementations & catalog registry
├── workers/                # Parallel Web Worker execution layer
│   ├── protocol.ts         # Typed worker request/response messages
│   ├── simulation.worker.ts# Dedicated ES module Web Worker entrypoint
│   └── workerPool.ts       # Dynamic queue pool with progress, AbortSignal & sync fallback
└── ui/                     # React components, SVG charts, i18n, and color palette
```

### Reproducible Parallelism

Every pairwise matchup `(i, j)` and Monte Carlo replicate `r` derives its seed purely from `(baseSeed, i, j, r)` via `deriveSeed`. Inside each match, Player A, Player B, noise, and horizon each use isolated PRNG streams. As a result, executing a tournament across 1, 4, or 16 Web Workers always yields **bit-for-bit identical** outcomes to synchronous single-thread execution.

---

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](CONTRIBUTING.md) and [AGENTS.md](AGENTS.md) before opening a pull request.

## License

Licensed under the [MIT License](LICENSE).

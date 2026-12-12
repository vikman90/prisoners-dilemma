from __future__ import annotations

import math
import time
from collections.abc import Mapping, Sequence
from dataclasses import dataclass

from .rng import derive_seed
from .tournament import (
    aggregate_tournament_outputs,
    build_tournament_tasks,
    execute_pairwise_batch,
)
from .types import (
    EvolutionaryConfig,
    EvolutionaryResult,
    GenerationSnapshot,
    PairwiseSummary,
    TournamentConfig,
)


def normalize_shares(
    strategy_ids: Sequence[str],
    raw_shares: Mapping[str, float],
) -> dict[str, float]:
    """Normalizes initial shares across strategy_ids to sum to 1."""
    cleaned: dict[str, float] = {}
    total = 0.0

    for sid in strategy_ids:
        v = max(0.0, float(raw_shares.get(sid, 0.0)))
        cleaned[sid] = v
        total += v

    if total <= 0.0:
        uniform = 1.0 / len(strategy_ids) if strategy_ids else 0.0
        return {sid: uniform for sid in strategy_ids}

    return {sid: cleaned[sid] / total for sid in strategy_ids}


@dataclass(frozen=True, slots=True)
class ReplicatorStepResult:
    next_shares: dict[str, float]
    fitness: dict[str, float]
    mean_population_payoff: float
    mean_cooperation_rate: float


def step_replicator(
    strategy_ids: Sequence[str],
    shares: Mapping[str, float],
    matrix: Mapping[str, Mapping[str, PairwiseSummary]],
    selection_strength: float,
    mutation_rate: float,
) -> ReplicatorStepResult:
    """Computes one discrete exponential replicator-dynamics step."""
    fitness: dict[str, float] = {}
    mean_population_payoff = 0.0
    mean_cooperation_rate = 0.0

    for id_a in strategy_ids:
        f = 0.0
        coop = 0.0
        row = matrix.get(id_a, {})
        for id_b in strategy_ids:
            share_b = shares.get(id_b, 0.0)
            cell = row.get(id_b)
            if cell is not None:
                f += share_b * cell.mean_score_a
                coop += share_b * cell.cooperation_rate_a
        fitness[id_a] = f
        share_a = shares.get(id_a, 0.0)
        mean_population_payoff += share_a * f
        mean_cooperation_rate += share_a * coop

    unnormalized: dict[str, float] = {}
    total_weight = 0.0
    for sid in strategy_ids:
        share = shares.get(sid, 0.0)
        delta = fitness[sid] - mean_population_payoff
        w = share * math.exp(selection_strength * delta)
        unnormalized[sid] = w
        total_weight += w

    n = len(strategy_ids)
    mut = min(0.1, max(0.0, mutation_rate))
    next_shares: dict[str, float] = {}
    for sid in strategy_ids:
        selected_share = unnormalized[sid] / total_weight if total_weight > 0 else 1.0 / n
        next_shares[sid] = (1.0 - mut) * selected_share + mut * (1.0 / n)

    return ReplicatorStepResult(
        next_shares=normalize_shares(strategy_ids, next_shares),
        fitness=fitness,
        mean_population_payoff=mean_population_payoff,
        mean_cooperation_rate=mean_cooperation_rate,
    )


def run_evolution_sync(config: EvolutionaryConfig) -> EvolutionaryResult:
    """Runs evolutionary replicator dynamics synchronously."""
    start = time.perf_counter()
    strategy_ids = list(config.strategy_ids)
    current_shares = normalize_shares(strategy_ids, config.initial_shares)
    history: list[GenerationSnapshot] = []

    for gen in range(config.generations):
        t_config = TournamentConfig(
            strategy_ids=strategy_ids,
            payoffs=config.payoffs,
            horizon=config.horizon,
            noise=config.noise,
            include_mirror_matches=True,
            replicates=config.replicates_per_generation,
            seed=derive_seed(config.seed, gen),
        )
        tasks = build_tournament_tasks(t_config)
        outputs = execute_pairwise_batch(tasks, config.payoffs, config.horizon, config.noise)
        tournament = aggregate_tournament_outputs(t_config, outputs, 0.0, workers_used=1)

        step = step_replicator(
            strategy_ids,
            current_shares,
            tournament.matrix,
            config.selection_strength,
            config.mutation_rate,
        )

        history.append(
            GenerationSnapshot(
                generation=gen,
                shares=dict(current_shares),
                fitness=step.fitness,
                mean_population_payoff=step.mean_population_payoff,
                mean_cooperation_rate=step.mean_cooperation_rate,
            )
        )
        current_shares = step.next_shares

    return EvolutionaryResult(
        config=config,
        history=history,
        elapsed_ms=(time.perf_counter() - start) * 1000.0,
        workers_used=1,
    )

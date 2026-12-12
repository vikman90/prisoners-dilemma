from __future__ import annotations

import math
import os
import time
from collections.abc import Callable, Sequence
from concurrent.futures import ProcessPoolExecutor, as_completed

from .evolution import normalize_shares, step_replicator
from .rng import derive_seed
from .tournament import (
    PairwiseMatchTask,
    PairwiseTaskOutput,
    aggregate_tournament_outputs,
    build_tournament_tasks,
    execute_pairwise_batch,
)
from .types import (
    EvolutionaryConfig,
    EvolutionaryResult,
    GenerationSnapshot,
    HorizonConfig,
    PayoffMatrix,
    TournamentConfig,
    TournamentResult,
)


def get_recommended_worker_count() -> int:
    """Returns detected logical CPU count clamped to [1, 16]."""
    return max(1, min(16, os.cpu_count() or 4))


def partition_tasks(
    tasks: Sequence[PairwiseMatchTask],
    worker_count: int,
) -> list[list[PairwiseMatchTask]]:
    """Splits pairwise tasks into balanced chunks for process pool execution."""
    if not tasks:
        return []
    effective_workers = max(1, min(worker_count, len(tasks)))
    target_chunks = min(len(tasks), effective_workers * 3)
    chunk_size = math.ceil(len(tasks) / target_chunks)
    return [list(tasks[i : i + chunk_size]) for i in range(0, len(tasks), chunk_size)]


def _worker_run_batch(
    job_id: int,
    chunk: list[PairwiseMatchTask],
    payoffs: PayoffMatrix,
    horizon: HorizonConfig,
    noise: float,
) -> tuple[int, list[PairwiseTaskOutput]]:
    """Top-level picklable worker function executed in ProcessPoolExecutor."""
    return job_id, execute_pairwise_batch(chunk, payoffs, horizon, noise)


def _dispatch_batches(
    tasks: Sequence[PairwiseMatchTask],
    payoffs: PayoffMatrix,
    horizon: HorizonConfig,
    noise: float,
    worker_count: int | None = None,
    on_progress: Callable[[int, int], None] | None = None,
) -> tuple[list[PairwiseTaskOutput], int]:
    if not tasks:
        return [], 1

    requested = worker_count if worker_count is not None else get_recommended_worker_count()
    effective_workers = max(1, min(requested, len(tasks)))

    if effective_workers == 1:
        outputs = execute_pairwise_batch(tasks, payoffs, horizon, noise)
        if on_progress:
            on_progress(len(tasks), len(tasks))
        return outputs, 1

    chunks = partition_tasks(tasks, effective_workers)
    pool_workers = min(effective_workers, len(chunks))
    results_by_job: list[list[PairwiseTaskOutput] | None] = [None] * len(chunks)
    completed_tasks = 0

    with ProcessPoolExecutor(max_workers=pool_workers) as executor:
        futures = {
            executor.submit(_worker_run_batch, job_id, chunk, payoffs, horizon, noise): job_id
            for job_id, chunk in enumerate(chunks)
        }
        for future in as_completed(futures):
            job_id, batch_outputs = future.result()
            results_by_job[job_id] = batch_outputs
            completed_tasks += len(chunks[job_id])
            if on_progress:
                on_progress(completed_tasks, len(tasks))

    flattened: list[PairwiseTaskOutput] = []
    for chunk_out in results_by_job:
        if chunk_out is not None:
            flattened.extend(chunk_out)
    return flattened, pool_workers


def run_tournament_parallel(
    config: TournamentConfig,
    worker_count: int | None = None,
    on_progress: Callable[[int, int], None] | None = None,
) -> TournamentResult:
    """Runs a Round-Robin tournament across multiple processes via ProcessPoolExecutor."""
    start = time.perf_counter()
    tasks = build_tournament_tasks(config)
    outputs, workers_used = _dispatch_batches(
        tasks,
        config.payoffs,
        config.horizon,
        config.noise,
        worker_count=worker_count,
        on_progress=on_progress,
    )
    elapsed_ms = (time.perf_counter() - start) * 1000.0
    return aggregate_tournament_outputs(config, outputs, elapsed_ms, workers_used)


def run_evolution_parallel(
    config: EvolutionaryConfig,
    worker_count: int | None = None,
    on_progress: Callable[[int, int], None] | None = None,
) -> EvolutionaryResult:
    """Runs evolutionary replicator dynamics using ProcessPoolExecutor batches per generation."""
    start = time.perf_counter()
    strategy_ids = list(config.strategy_ids)
    current_shares = normalize_shares(strategy_ids, config.initial_shares)
    history: list[GenerationSnapshot] = []
    max_workers_used = 1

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
        outputs, workers_used = _dispatch_batches(
            tasks,
            config.payoffs,
            config.horizon,
            config.noise,
            worker_count=worker_count,
        )
        max_workers_used = max(max_workers_used, workers_used)
        tournament = aggregate_tournament_outputs(t_config, outputs, 0.0, workers_used)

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
        if on_progress:
            on_progress(gen + 1, config.generations)

    return EvolutionaryResult(
        config=config,
        history=history,
        elapsed_ms=(time.perf_counter() - start) * 1000.0,
        workers_used=max_workers_used,
    )

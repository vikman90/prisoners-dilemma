from __future__ import annotations

import time
from collections.abc import Sequence
from dataclasses import dataclass

from .match import run_match
from .rng import derive_seed
from .types import (
    HorizonConfig,
    LeaderboardEntry,
    MatchConfig,
    PairwiseSummary,
    PayoffMatrix,
    TournamentConfig,
    TournamentResult,
)


@dataclass(frozen=True, slots=True)
class PairwiseMatchTask:
    index_a: int
    index_b: int
    strategy_a_id: str
    strategy_b_id: str
    replicates: int
    base_pair_seed: int


@dataclass(frozen=True, slots=True)
class PairwiseTaskOutput:
    strategy_a_id: str
    strategy_b_id: str
    replicates: int
    mean_score_a: float
    mean_score_b: float
    cooperation_rate_a: float
    cooperation_rate_b: float
    win_rate_a: float
    win_rate_b: float
    tie_rate: float
    total_rounds_played: int
    total_score_a: float
    total_score_b: float
    sample_seed: int


def build_tournament_tasks(config: TournamentConfig) -> list[PairwiseMatchTask]:
    """Builds deterministic unordered pair tasks (i <= j) for a Round-Robin tournament."""
    tasks: list[PairwiseMatchTask] = []
    n = len(config.strategy_ids)
    replicates = max(1, int(config.replicates))

    for i in range(n):
        start_j = i if config.include_mirror_matches else i + 1
        for j in range(start_j, n):
            tasks.append(
                PairwiseMatchTask(
                    index_a=i,
                    index_b=j,
                    strategy_a_id=config.strategy_ids[i],
                    strategy_b_id=config.strategy_ids[j],
                    replicates=replicates,
                    base_pair_seed=derive_seed(config.seed, i, j),
                )
            )
    return tasks


def execute_pairwise_batch(
    tasks: Sequence[PairwiseMatchTask],
    payoffs: PayoffMatrix,
    horizon: HorizonConfig,
    noise: float,
) -> list[PairwiseTaskOutput]:
    """Executes a batch of pairwise tasks synchronously (shared by single & multi-process runs)."""
    outputs: list[PairwiseTaskOutput] = []

    for task in tasks:
        sum_mean_a = 0.0
        sum_mean_b = 0.0
        sum_coop_a = 0.0
        sum_coop_b = 0.0
        wins_a = 0
        wins_b = 0
        ties = 0
        total_rounds_played = 0
        total_score_a = 0.0
        total_score_b = 0.0
        sample_seed = derive_seed(task.base_pair_seed, 0)

        for rep in range(task.replicates):
            match = run_match(
                MatchConfig(
                    strategy_a_id=task.strategy_a_id,
                    strategy_b_id=task.strategy_b_id,
                    payoffs=payoffs,
                    horizon=horizon,
                    noise=noise,
                    seed=derive_seed(task.base_pair_seed, rep),
                )
            )
            s = match.summary
            sum_mean_a += s.mean_score_a
            sum_mean_b += s.mean_score_b
            sum_coop_a += s.cooperation_rate_a
            sum_coop_b += s.cooperation_rate_b
            total_rounds_played += s.rounds_played
            total_score_a += s.total_score_a
            total_score_b += s.total_score_b

            if s.winner == "A":
                wins_a += 1
            elif s.winner == "B":
                wins_b += 1
            else:
                ties += 1

        r = task.replicates
        outputs.append(
            PairwiseTaskOutput(
                strategy_a_id=task.strategy_a_id,
                strategy_b_id=task.strategy_b_id,
                replicates=r,
                mean_score_a=sum_mean_a / r,
                mean_score_b=sum_mean_b / r,
                cooperation_rate_a=sum_coop_a / r,
                cooperation_rate_b=sum_coop_b / r,
                win_rate_a=wins_a / r,
                win_rate_b=wins_b / r,
                tie_rate=ties / r,
                total_rounds_played=total_rounds_played,
                total_score_a=total_score_a,
                total_score_b=total_score_b,
                sample_seed=sample_seed,
            )
        )

    return outputs


def aggregate_tournament_outputs(
    config: TournamentConfig,
    outputs: Sequence[PairwiseTaskOutput],
    elapsed_ms: float,
    workers_used: int,
) -> TournamentResult:
    """Aggregates pairwise outputs into a ranked leaderboard and N x N matrix."""
    matrix: dict[str, dict[str, PairwiseSummary]] = {sid: {} for sid in config.strategy_ids}
    stats: dict[str, dict[str, float | int]] = {
        sid: {
            "matches_played": 0,
            "total_score": 0.0,
            "total_rounds": 0,
            "sum_coop_rate": 0.0,
            "wins": 0,
            "losses": 0,
            "ties": 0,
        }
        for sid in config.strategy_ids
    }

    total_matches_simulated = 0

    for out in outputs:
        total_matches_simulated += out.replicates
        is_mirror = out.strategy_a_id == out.strategy_b_id

        matrix[out.strategy_a_id][out.strategy_b_id] = PairwiseSummary(
            strategy_a_id=out.strategy_a_id,
            strategy_b_id=out.strategy_b_id,
            replicates=out.replicates,
            mean_score_a=out.mean_score_a,
            mean_score_b=out.mean_score_b,
            cooperation_rate_a=out.cooperation_rate_a,
            cooperation_rate_b=out.cooperation_rate_b,
            win_rate_a=out.win_rate_a,
            win_rate_b=out.win_rate_b,
            tie_rate=out.tie_rate,
            sample_seed=out.sample_seed,
        )

        if not is_mirror:
            matrix[out.strategy_b_id][out.strategy_a_id] = PairwiseSummary(
                strategy_a_id=out.strategy_b_id,
                strategy_b_id=out.strategy_a_id,
                replicates=out.replicates,
                mean_score_a=out.mean_score_b,
                mean_score_b=out.mean_score_a,
                cooperation_rate_a=out.cooperation_rate_b,
                cooperation_rate_b=out.cooperation_rate_a,
                win_rate_a=out.win_rate_b,
                win_rate_b=out.win_rate_a,
                tie_rate=out.tie_rate,
                sample_seed=out.sample_seed,
            )

        stat_a = stats[out.strategy_a_id]
        stat_a["matches_played"] = int(stat_a["matches_played"]) + out.replicates
        stat_a["total_score"] = float(stat_a["total_score"]) + out.total_score_a
        stat_a["total_rounds"] = int(stat_a["total_rounds"]) + out.total_rounds_played
        stat_a["sum_coop_rate"] = float(stat_a["sum_coop_rate"]) + (
            out.cooperation_rate_a * out.replicates
        )
        stat_a["wins"] = int(stat_a["wins"]) + round(out.win_rate_a * out.replicates)
        stat_a["losses"] = int(stat_a["losses"]) + round(out.win_rate_b * out.replicates)
        stat_a["ties"] = int(stat_a["ties"]) + round(out.tie_rate * out.replicates)

        if not is_mirror:
            stat_b = stats[out.strategy_b_id]
            stat_b["matches_played"] = int(stat_b["matches_played"]) + out.replicates
            stat_b["total_score"] = float(stat_b["total_score"]) + out.total_score_b
            stat_b["total_rounds"] = int(stat_b["total_rounds"]) + out.total_rounds_played
            stat_b["sum_coop_rate"] = float(stat_b["sum_coop_rate"]) + (
                out.cooperation_rate_b * out.replicates
            )
            stat_b["wins"] = int(stat_b["wins"]) + round(out.win_rate_b * out.replicates)
            stat_b["losses"] = int(stat_b["losses"]) + round(out.win_rate_a * out.replicates)
            stat_b["ties"] = int(stat_b["ties"]) + round(out.tie_rate * out.replicates)

    unsorted: list[LeaderboardEntry] = []
    for sid in config.strategy_ids:
        s = stats[sid]
        matches_played = int(s["matches_played"])
        total_rounds = int(s["total_rounds"])
        total_score = float(s["total_score"])
        sum_coop = float(s["sum_coop_rate"])
        unsorted.append(
            LeaderboardEntry(
                rank=0,
                strategy_id=sid,
                matches_played=matches_played,
                total_score=total_score,
                mean_score_per_round=total_score / total_rounds if total_rounds > 0 else 0.0,
                mean_cooperation_rate=sum_coop / matches_played if matches_played > 0 else 0.0,
                wins=int(s["wins"]),
                losses=int(s["losses"]),
                ties=int(s["ties"]),
            )
        )

    unsorted.sort(key=lambda e: (e.mean_score_per_round, e.wins), reverse=True)
    leaderboard = [
        LeaderboardEntry(
            rank=idx + 1,
            strategy_id=e.strategy_id,
            matches_played=e.matches_played,
            total_score=e.total_score,
            mean_score_per_round=e.mean_score_per_round,
            mean_cooperation_rate=e.mean_cooperation_rate,
            wins=e.wins,
            losses=e.losses,
            ties=e.ties,
        )
        for idx, e in enumerate(unsorted)
    ]

    return TournamentResult(
        config=config,
        leaderboard=leaderboard,
        matrix=matrix,
        total_matches_simulated=total_matches_simulated,
        elapsed_ms=elapsed_ms,
        workers_used=workers_used,
    )


def run_tournament_sync(config: TournamentConfig) -> TournamentResult:
    """Runs a complete Round-Robin tournament synchronously on the current process."""
    start = time.perf_counter()
    tasks = build_tournament_tasks(config)
    outputs = execute_pairwise_batch(tasks, config.payoffs, config.horizon, config.noise)
    elapsed_ms = (time.perf_counter() - start) * 1000.0
    return aggregate_tournament_outputs(config, outputs, elapsed_ms, workers_used=1)

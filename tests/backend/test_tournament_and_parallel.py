from __future__ import annotations

from backend.engine import (
    DEFAULT_PAYOFFS,
    EvolutionaryConfig,
    FixedHorizon,
    TournamentConfig,
    normalize_shares,
    run_evolution_parallel,
    run_evolution_sync,
    run_tournament_parallel,
    run_tournament_sync,
)


def test_tournament_sync_and_parallel_equivalence() -> None:
    cfg = TournamentConfig(
        strategy_ids=[
            "tit-for-tat",
            "always-defect",
            "always-cooperate",
            "pavlov",
            "generous-tit-for-tat",
            "extort-2",
        ],
        payoffs=DEFAULT_PAYOFFS,
        horizon=FixedHorizon(rounds=40),
        noise=0.05,
        include_mirror_matches=True,
        replicates=3,
        seed=4242,
    )

    sync_res = run_tournament_sync(cfg)
    progress_events: list[tuple[int, int]] = []
    par_res = run_tournament_parallel(
        cfg,
        worker_count=4,
        on_progress=lambda done, total: progress_events.append((done, total)),
    )

    assert par_res.workers_used == 4
    assert par_res.leaderboard == sync_res.leaderboard
    assert par_res.matrix == sync_res.matrix
    assert par_res.total_matches_simulated == sync_res.total_matches_simulated
    assert progress_events[-1] == (21, 21)


def test_tournament_without_mirror_matches() -> None:
    cfg = TournamentConfig(
        strategy_ids=["tit-for-tat", "always-defect", "pavlov"],
        payoffs=DEFAULT_PAYOFFS,
        horizon=FixedHorizon(rounds=25),
        noise=0.0,
        include_mirror_matches=False,
        replicates=1,
        seed=12,
    )
    res = run_tournament_sync(cfg)
    assert res.total_matches_simulated == 3
    assert "tit-for-tat" not in res.matrix["tit-for-tat"]


def test_evolution_sync_and_parallel_equivalence() -> None:
    norm = normalize_shares(["a", "b", "c"], {"a": 2, "b": 2, "c": 6})
    assert abs(norm["a"] - 0.2) < 1e-9
    assert abs(norm["c"] - 0.6) < 1e-9

    cfg = EvolutionaryConfig(
        strategy_ids=["tit-for-tat", "always-defect", "pavlov", "detective"],
        initial_shares={
            "tit-for-tat": 0.4,
            "always-defect": 0.2,
            "pavlov": 0.2,
            "detective": 0.2,
        },
        generations=8,
        payoffs=DEFAULT_PAYOFFS,
        horizon=FixedHorizon(rounds=30),
        noise=0.02,
        replicates_per_generation=2,
        selection_strength=1.2,
        mutation_rate=0.01,
        seed=777,
    )

    sync_res = run_evolution_sync(cfg)
    par_res = run_evolution_parallel(cfg, worker_count=3)

    assert par_res.history == sync_res.history
    assert par_res.workers_used == 3
    for snap in par_res.history:
        assert abs(sum(snap.shares.values()) - 1.0) < 1e-8

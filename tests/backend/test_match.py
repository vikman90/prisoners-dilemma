from __future__ import annotations

import pytest

from backend.engine import (
    DEFAULT_PAYOFFS,
    FixedHorizon,
    MatchConfig,
    PayoffMatrix,
    ProbabilisticHorizon,
    run_match,
)


def test_deterministic_seed_reproducibility() -> None:
    cfg = MatchConfig(
        strategy_a_id="generous-tit-for-tat",
        strategy_b_id="random",
        payoffs=DEFAULT_PAYOFFS,
        horizon=FixedHorizon(rounds=100),
        noise=0.1,
        seed=98765,
    )
    r1 = run_match(cfg)
    r2 = run_match(cfg)
    assert r1 == r2
    assert r1.summary.noise_flips_count > 0


def test_probabilistic_horizon_respects_bounds() -> None:
    res = run_match(
        MatchConfig(
            strategy_a_id="tit-for-tat",
            strategy_b_id="pavlov",
            payoffs=DEFAULT_PAYOFFS,
            horizon=ProbabilisticHorizon(continuation_probability=0.9, max_rounds=50),
            noise=0.0,
            seed=7,
        )
    )
    assert 1 <= res.summary.rounds_played <= 50


def test_rejects_invalid_noise_or_payoffs() -> None:
    with pytest.raises(ValueError, match="Noise"):
        run_match(
            MatchConfig(
                strategy_a_id="tit-for-tat",
                strategy_b_id="always-defect",
                payoffs=DEFAULT_PAYOFFS,
                horizon=FixedHorizon(rounds=10),
                noise=0.8,
                seed=1,
            )
        )

    with pytest.raises(ValueError, match="strict ordering"):
        run_match(
            MatchConfig(
                strategy_a_id="tit-for-tat",
                strategy_b_id="always-defect",
                payoffs=PayoffMatrix(temptation=2, reward=3, punishment=1, sucker=0),
                horizon=FixedHorizon(rounds=10),
                noise=0.0,
                seed=1,
            )
        )

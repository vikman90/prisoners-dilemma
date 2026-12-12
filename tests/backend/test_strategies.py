from __future__ import annotations

import pytest

from backend.engine import (
    DEFAULT_PAYOFFS,
    STRATEGY_CATALOG,
    FixedHorizon,
    MatchConfig,
    get_strategy,
    has_strategy,
    list_strategy_metadata,
    run_match,
)


def test_catalog_metadata_consistent() -> None:
    meta = list_strategy_metadata()
    assert len(meta) == len(STRATEGY_CATALOG) == 15
    ids = {m.id for m in meta}
    assert len(ids) == len(meta)
    for m in meta:
        assert has_strategy(m.id)
        assert get_strategy(m.id).metadata.id == m.id


def test_unknown_strategy_raises() -> None:
    with pytest.raises(ValueError, match="Unknown strategy"):
        get_strategy("non-existent")


def test_nice_deterministic_strategies_cooperate_against_allc() -> None:
    nice_ids = [m.id for m in list_strategy_metadata() if m.nice and not m.stochastic]
    for sid in nice_ids:
        res = run_match(
            MatchConfig(
                strategy_a_id=sid,
                strategy_b_id="always-cooperate",
                payoffs=DEFAULT_PAYOFFS,
                horizon=FixedHorizon(rounds=30),
                noise=0.0,
                seed=42,
            )
        )
        assert res.summary.cooperation_rate_a == 1.0


def test_tit_for_tat_mirrors_alternator() -> None:
    res = run_match(
        MatchConfig(
            strategy_a_id="tit-for-tat",
            strategy_b_id="alternator",
            payoffs=DEFAULT_PAYOFFS,
            horizon=FixedHorizon(rounds=6),
            noise=0.0,
            seed=1,
        )
    )
    assert [r.action_a for r in res.rounds] == ["C", "C", "D", "C", "D", "C"]
    assert [r.action_b for r in res.rounds] == ["C", "D", "C", "D", "C", "D"]


def test_tit_for_two_tats_tolerates_single_defection() -> None:
    res = run_match(
        MatchConfig(
            strategy_a_id="tit-for-two-tats",
            strategy_b_id="alternator",
            payoffs=DEFAULT_PAYOFFS,
            horizon=FixedHorizon(rounds=10),
            noise=0.0,
            seed=1,
        )
    )
    assert res.summary.cooperation_rate_a == 1.0


def test_grim_trigger_defects_forever_after_betrayal() -> None:
    res = run_match(
        MatchConfig(
            strategy_a_id="grim-trigger",
            strategy_b_id="suspicious-tit-for-tat",
            payoffs=DEFAULT_PAYOFFS,
            horizon=FixedHorizon(rounds=6),
            noise=0.0,
            seed=1,
        )
    )
    assert [r.action_a for r in res.rounds] == ["C", "D", "D", "D", "D", "D"]


def test_pavlov_shifts_on_defection_loss() -> None:
    res = run_match(
        MatchConfig(
            strategy_a_id="pavlov",
            strategy_b_id="always-defect",
            payoffs=DEFAULT_PAYOFFS,
            horizon=FixedHorizon(rounds=6),
            noise=0.0,
            seed=1,
        )
    )
    assert [r.action_a for r in res.rounds] == ["C", "D", "C", "D", "C", "D"]


def test_detective_exploits_allc_and_cooperates_with_tft() -> None:
    vs_allc = run_match(
        MatchConfig(
            strategy_a_id="detective",
            strategy_b_id="always-cooperate",
            payoffs=DEFAULT_PAYOFFS,
            horizon=FixedHorizon(rounds=12),
            noise=0.0,
            seed=1,
        )
    )
    assert [r.action_a for r in vs_allc.rounds[:4]] == ["C", "D", "C", "C"]
    assert all(r.action_a == "D" for r in vs_allc.rounds[4:])

    vs_tft = run_match(
        MatchConfig(
            strategy_a_id="detective",
            strategy_b_id="tit-for-tat",
            payoffs=DEFAULT_PAYOFFS,
            horizon=FixedHorizon(rounds=12),
            noise=0.0,
            seed=1,
        )
    )
    assert all(r.action_a == "C" and r.action_b == "C" for r in vs_tft.rounds[5:])


def test_gradual_escalates_and_calms() -> None:
    res = run_match(
        MatchConfig(
            strategy_a_id="gradual",
            strategy_b_id="always-defect",
            payoffs=DEFAULT_PAYOFFS,
            horizon=FixedHorizon(rounds=10),
            noise=0.0,
            seed=1,
        )
    )
    assert [r.action_a for r in res.rounds] == [
        "C",
        "D",
        "C",
        "C",
        "D",
        "D",
        "D",
        "D",
        "C",
        "C",
    ]


def test_adaptive_picks_defection_against_allc() -> None:
    res = run_match(
        MatchConfig(
            strategy_a_id="adaptive",
            strategy_b_id="always-cooperate",
            payoffs=DEFAULT_PAYOFFS,
            horizon=FixedHorizon(rounds=20),
            noise=0.0,
            seed=1,
        )
    )
    assert [r.action_a for r in res.rounds[:11]] == [
        "C",
        "C",
        "C",
        "C",
        "C",
        "C",
        "D",
        "D",
        "D",
        "D",
        "D",
    ]
    assert all(r.action_a == "D" for r in res.rounds[11:])


def test_zd_extort2_beats_allc() -> None:
    res = run_match(
        MatchConfig(
            strategy_a_id="extort-2",
            strategy_b_id="always-cooperate",
            payoffs=DEFAULT_PAYOFFS,
            horizon=FixedHorizon(rounds=300),
            noise=0.0,
            seed=123,
        )
    )
    assert res.summary.mean_score_a > res.summary.mean_score_b

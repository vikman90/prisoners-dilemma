from __future__ import annotations

from backend.engine import (
    DEFAULT_PAYOFFS,
    PayoffMatrix,
    flip_action,
    score_round,
    validate_payoff_matrix,
)


def test_default_payoffs_valid() -> None:
    res = validate_payoff_matrix(DEFAULT_PAYOFFS)
    assert res.valid is True
    assert res.strict_ordering is True
    assert res.iterated_condition is True
    assert res.errors == []
    assert res.warnings == []


def test_rejects_invalid_ordering() -> None:
    res = validate_payoff_matrix(PayoffMatrix(temptation=3, reward=3, punishment=1, sucker=0))
    assert res.valid is False
    assert res.strict_ordering is False
    assert len(res.errors) > 0


def test_warns_when_iterated_condition_violated() -> None:
    res = validate_payoff_matrix(PayoffMatrix(temptation=10, reward=3, punishment=1, sucker=0))
    assert res.valid is True
    assert res.iterated_condition is False
    assert len(res.warnings) == 1


def test_scores_all_four_outcomes() -> None:
    assert score_round("C", "C", DEFAULT_PAYOFFS) == (3.0, 3.0)
    assert score_round("D", "C", DEFAULT_PAYOFFS) == (5.0, 0.0)
    assert score_round("C", "D", DEFAULT_PAYOFFS) == (0.0, 5.0)
    assert score_round("D", "D", DEFAULT_PAYOFFS) == (1.0, 1.0)


def test_flip_action() -> None:
    assert flip_action("C") == "D"
    assert flip_action("D") == "C"

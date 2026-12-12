from __future__ import annotations

import math

from .types import Action, PayoffMatrix, PayoffValidation

DEFAULT_PAYOFFS = PayoffMatrix(temptation=5.0, reward=3.0, punishment=1.0, sucker=0.0)


def validate_payoff_matrix(matrix: PayoffMatrix) -> PayoffValidation:
    """Validates T > R > P > S and checks Axelrod's iterated condition 2R > T + S."""
    t = matrix.temptation
    r = matrix.reward
    p = matrix.punishment
    s = matrix.sucker
    errors: list[str] = []
    warnings: list[str] = []

    if not all(math.isfinite(v) for v in (t, r, p, s)):
        errors.append("All payoff values must be finite numbers.")

    strict_ordering = t > r > p > s
    if not strict_ordering:
        errors.append("Prisoner’s Dilemma requires strict ordering: T > R > P > S.")

    iterated_condition = 2 * r > t + s
    if not iterated_condition:
        warnings.append(
            "2R <= T + S: alternating cooperation/defection yields at least as much as "
            "mutual cooperation."
        )

    return PayoffValidation(
        valid=len(errors) == 0,
        strict_ordering=strict_ordering,
        iterated_condition=iterated_condition,
        errors=errors,
        warnings=warnings,
    )


def score_round(action_a: Action, action_b: Action, payoffs: PayoffMatrix) -> tuple[float, float]:
    """Computes round payoffs (payoff_a, payoff_b)."""
    if action_a == "C" and action_b == "C":
        return (payoffs.reward, payoffs.reward)
    if action_a == "D" and action_b == "C":
        return (payoffs.temptation, payoffs.sucker)
    if action_a == "C" and action_b == "D":
        return (payoffs.sucker, payoffs.temptation)
    return (payoffs.punishment, payoffs.punishment)


def flip_action(action: Action) -> Action:
    """Flips C <-> D for trembling-hand noise."""
    return "D" if action == "C" else "C"

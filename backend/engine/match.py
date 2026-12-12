from __future__ import annotations

from collections.abc import Callable
from typing import Literal

from .payoffs import flip_action, score_round, validate_payoff_matrix
from .rng import create_seeded_rng, derive_seed
from .strategies import get_strategy
from .types import (
    Action,
    FixedHorizon,
    MatchConfig,
    MatchResult,
    MatchSummary,
    RoundRecord,
    StrategyContext,
)


def _should_continue(
    round_index: int,
    config: MatchConfig,
    horizon_rng: Callable[[], float],
) -> bool:
    if isinstance(config.horizon, FixedHorizon):
        return round_index < config.horizon.rounds
    if round_index >= config.horizon.max_rounds:
        return False
    if round_index == 0:
        return True
    return horizon_rng() < config.horizon.continuation_probability


def run_match(config: MatchConfig) -> MatchResult:
    """Executes a single Iterated Prisoner's Dilemma match between two strategies."""
    validation = validate_payoff_matrix(config.payoffs)
    if not validation.valid:
        raise ValueError(" ".join(validation.errors))
    if config.noise < 0 or config.noise > 0.5:
        raise ValueError("Noise probability must be within [0, 0.5].")

    agent_a = get_strategy(config.strategy_a_id).create()
    agent_b = get_strategy(config.strategy_b_id).create()

    rng_a = create_seeded_rng(derive_seed(config.seed, 1))
    rng_b = create_seeded_rng(derive_seed(config.seed, 2))
    noise_rng = create_seeded_rng(derive_seed(config.seed, 3))
    horizon_rng = create_seeded_rng(derive_seed(config.seed, 4))

    history_a: list[Action] = []
    history_b: list[Action] = []
    rounds: list[RoundRecord] = []

    score_a = 0.0
    score_b = 0.0
    coop_a = 0
    coop_b = 0
    cc = 0
    dd = 0
    dc = 0
    cd = 0
    noise_flips_count = 0

    round_idx = 0
    while _should_continue(round_idx, config, horizon_rng):
        intended_a = agent_a.decide(
            StrategyContext(
                round=round_idx,
                own_history=history_a,
                opponent_history=history_b,
                own_score=score_a,
                opponent_score=score_b,
                payoffs=config.payoffs,
                random=rng_a,
            )
        )
        intended_b = agent_b.decide(
            StrategyContext(
                round=round_idx,
                own_history=history_b,
                opponent_history=history_a,
                own_score=score_b,
                opponent_score=score_a,
                payoffs=config.payoffs,
                random=rng_b,
            )
        )

        flipped_a = config.noise > 0 and noise_rng() < config.noise
        flipped_b = config.noise > 0 and noise_rng() < config.noise
        action_a = flip_action(intended_a) if flipped_a else intended_a
        action_b = flip_action(intended_b) if flipped_b else intended_b

        if flipped_a:
            noise_flips_count += 1
        if flipped_b:
            noise_flips_count += 1

        payoff_a, payoff_b = score_round(action_a, action_b, config.payoffs)
        score_a += payoff_a
        score_b += payoff_b

        if action_a == "C":
            coop_a += 1
        if action_b == "C":
            coop_b += 1

        if action_a == "C" and action_b == "C":
            cc += 1
        elif action_a == "D" and action_b == "D":
            dd += 1
        elif action_a == "D" and action_b == "C":
            dc += 1
        else:
            cd += 1

        history_a.append(action_a)
        history_b.append(action_b)

        rounds.append(
            RoundRecord(
                round=round_idx,
                intended_a=intended_a,
                intended_b=intended_b,
                action_a=action_a,
                action_b=action_b,
                flipped_a=flipped_a,
                flipped_b=flipped_b,
                payoff_a=payoff_a,
                payoff_b=payoff_b,
                cumulative_a=score_a,
                cumulative_b=score_b,
            )
        )
        round_idx += 1

    rounds_played = len(rounds)
    winner: Literal["A", "B", "tie"] = (
        "A" if score_a > score_b else "B" if score_b > score_a else "tie"
    )

    summary = MatchSummary(
        rounds_played=rounds_played,
        total_score_a=score_a,
        total_score_b=score_b,
        mean_score_a=score_a / rounds_played if rounds_played > 0 else 0.0,
        mean_score_b=score_b / rounds_played if rounds_played > 0 else 0.0,
        cooperation_rate_a=coop_a / rounds_played if rounds_played > 0 else 0.0,
        cooperation_rate_b=coop_b / rounds_played if rounds_played > 0 else 0.0,
        mutual_cooperation_count=cc,
        mutual_defection_count=dd,
        exploitation_a_count=dc,
        exploitation_b_count=cd,
        noise_flips_count=noise_flips_count,
        winner=winner,
    )

    return MatchResult(
        strategy_a_id=config.strategy_a_id,
        strategy_b_id=config.strategy_b_id,
        seed=config.seed,
        rounds=rounds,
        summary=summary,
    )

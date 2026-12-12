from __future__ import annotations

from ..types import Action, StrategyContext, StrategyDefinition, StrategyMetadata


def _last_opponent_move(ctx: StrategyContext) -> Action | None:
    return ctx.opponent_history[-1] if ctx.opponent_history else None


class _TitForTat:
    id = "tit-for-tat"

    def decide(self, context: StrategyContext) -> Action:
        return _last_opponent_move(context) or "C"


class _SuspiciousTitForTat:
    id = "suspicious-tit-for-tat"

    def decide(self, context: StrategyContext) -> Action:
        return _last_opponent_move(context) or "D"


class _TitForTwoTats:
    id = "tit-for-two-tats"

    def decide(self, context: StrategyContext) -> Action:
        if len(context.opponent_history) < 2:
            return "C"
        if context.opponent_history[-1] == "D" and context.opponent_history[-2] == "D":
            return "D"
        return "C"


class _GenerousTitForTat:
    id = "generous-tit-for-tat"

    def decide(self, context: StrategyContext) -> Action:
        prev = _last_opponent_move(context)
        if prev is None or prev == "C":
            return "C"
        return "C" if context.random() < 0.15 else "D"


class _GrimTrigger:
    id = "grim-trigger"

    def __init__(self) -> None:
        self._triggered = False

    def decide(self, context: StrategyContext) -> Action:
        if not self._triggered and _last_opponent_move(context) == "D":
            self._triggered = True
        return "D" if self._triggered else "C"


class _Joss:
    id = "joss"

    def decide(self, context: StrategyContext) -> Action:
        if _last_opponent_move(context) == "D":
            return "D"
        return "D" if context.random() < 0.1 else "C"


tit_for_tat = StrategyDefinition(
    metadata=StrategyMetadata(
        id="tit-for-tat",
        name="Tit-for-Tat",
        short_name="TFT",
        category="retaliatory",
        nice=True,
        forgiving=True,
        stochastic=False,
        author="Anatol Rapoport (1980)",
        summary=(
            "Winner of both Axelrod tournaments. Starts friendly and mirrors the opponent’s "
            "previous move."
        ),
        rule="Round 0: C. Afterward, play opponent’s move from round t-1.",
    ),
    factory=_TitForTat,
)

suspicious_tit_for_tat = StrategyDefinition(
    metadata=StrategyMetadata(
        id="suspicious-tit-for-tat",
        name="Suspicious Tit-for-Tat",
        short_name="STFT",
        category="retaliatory",
        nice=False,
        forgiving=True,
        stochastic=False,
        author="Axelrod Variants",
        summary="Like Tit-for-Tat, but opens with defection to guard against exploitation.",
        rule="Round 0: D. Afterward, copy opponent’s previous move.",
    ),
    factory=_SuspiciousTitForTat,
)

tit_for_two_tats = StrategyDefinition(
    metadata=StrategyMetadata(
        id="tit-for-two-tats",
        name="Tit-for-Two-Tats",
        short_name="TF2T",
        category="cooperative",
        nice=True,
        forgiving=True,
        stochastic=False,
        author="John Maynard Smith",
        summary=(
            "More forgiving than TFT: tolerates isolated mistakes or noise, retaliating only "
            "after two consecutive defections."
        ),
        rule="Play D only if opponent played D in both of the last two rounds; otherwise C.",
    ),
    factory=_TitForTwoTats,
)

generous_tit_for_tat = StrategyDefinition(
    metadata=StrategyMetadata(
        id="generous-tit-for-tat",
        name="Generous Tit-for-Tat",
        short_name="GTFT",
        category="stochastic",
        nice=True,
        forgiving=True,
        stochastic=True,
        author="Martin Nowak & Karl Sigmund",
        summary=(
            "Breaks retaliation loops caused by noise by occasionally forgiving an opponent’s "
            "defection."
        ),
        rule=(
            "Round 0: C. If opponent cooperated, play C; if opponent defected, forgive (C) "
            "with p = 0.15."
        ),
    ),
    factory=_GenerousTitForTat,
)

grim_trigger = StrategyDefinition(
    metadata=StrategyMetadata(
        id="grim-trigger",
        name="Grim Trigger",
        short_name="GRIM",
        category="retaliatory",
        nice=True,
        forgiving=False,
        stochastic=False,
        author="James Friedman (1971)",
        summary=(
            "Cooperates indefinitely until the first betrayal, after which it defects permanently."
        ),
        rule="Play C until opponent plays D at least once, then play D forever.",
    ),
    factory=_GrimTrigger,
)

joss = StrategyDefinition(
    metadata=StrategyMetadata(
        id="joss",
        name="Joss (Sneaky TFT)",
        short_name="JOSS",
        category="stochastic",
        nice=False,
        forgiving=True,
        stochastic=True,
        author="Johann Joss (1980)",
        summary=(
            "Mirrors Tit-for-Tat but sneaks in unprovoked defections 10% of the time—often "
            "triggering costly retaliation."
        ),
        rule="Play TFT, except when about to cooperate: defect with probability 0.10.",
    ),
    factory=_Joss,
)

AXELROD_STRATEGIES: list[StrategyDefinition] = [
    tit_for_tat,
    suspicious_tit_for_tat,
    tit_for_two_tats,
    generous_tit_for_tat,
    grim_trigger,
    joss,
]

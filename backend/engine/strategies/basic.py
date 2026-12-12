from __future__ import annotations

from ..types import Action, StrategyContext, StrategyDefinition, StrategyMetadata


class _AlwaysCooperate:
    id = "always-cooperate"

    def decide(self, context: StrategyContext) -> Action:
        return "C"


class _AlwaysDefect:
    id = "always-defect"

    def decide(self, context: StrategyContext) -> Action:
        return "D"


class _RandomStrategy:
    id = "random"

    def decide(self, context: StrategyContext) -> Action:
        return "C" if context.random() < 0.5 else "D"


class _Alternator:
    id = "alternator"

    def decide(self, context: StrategyContext) -> Action:
        return "C" if context.round % 2 == 0 else "D"


always_cooperate = StrategyDefinition(
    metadata=StrategyMetadata(
        id="always-cooperate",
        name="Always Cooperate",
        short_name="ALLC",
        category="cooperative",
        nice=True,
        forgiving=True,
        stochastic=False,
        author="Baseline",
        summary="Unconditionally cooperates in every round regardless of opponent behavior.",
        rule="Always play C.",
    ),
    factory=_AlwaysCooperate,
)

always_defect = StrategyDefinition(
    metadata=StrategyMetadata(
        id="always-defect",
        name="Always Defect",
        short_name="ALLD",
        category="defective",
        nice=False,
        forgiving=False,
        stochastic=False,
        author="Baseline",
        summary="Unconditionally defects in every round, seeking maximum exploitation.",
        rule="Always play D.",
    ),
    factory=_AlwaysDefect,
)

random_strategy = StrategyDefinition(
    metadata=StrategyMetadata(
        id="random",
        name="Random (50/50)",
        short_name="RAND",
        category="stochastic",
        nice=False,
        forgiving=True,
        stochastic=True,
        author="Baseline",
        summary="Flips a fair coin each round to choose between cooperation and defection.",
        rule="Play C with probability 0.5, otherwise D.",
    ),
    factory=_RandomStrategy,
)

alternator = StrategyDefinition(
    metadata=StrategyMetadata(
        id="alternator",
        name="Alternator",
        short_name="ALT",
        category="defective",
        nice=False,
        forgiving=True,
        stochastic=False,
        author="Baseline",
        summary="Strictly alternates between cooperation and defection starting with C.",
        rule="Play C on even rounds (0, 2, ...), D on odd rounds.",
    ),
    factory=_Alternator,
)

BASIC_STRATEGIES: list[StrategyDefinition] = [
    always_cooperate,
    always_defect,
    random_strategy,
    alternator,
]

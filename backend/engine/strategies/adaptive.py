from __future__ import annotations

from ..payoffs import score_round
from ..types import Action, StrategyContext, StrategyDefinition, StrategyMetadata


class _Pavlov:
    id = "pavlov"

    def decide(self, context: StrategyContext) -> Action:
        if not context.own_history:
            return "C"
        my_last = context.own_history[-1]
        opp_last = context.opponent_history[-1]
        my_payoff, _ = score_round(my_last, opp_last, context.payoffs)
        if my_payoff >= context.payoffs.reward:
            return my_last
        return "D" if my_last == "C" else "C"


class _Gradual:
    id = "gradual"

    def __init__(self) -> None:
        self._opponent_defections = 0
        self._punish_remaining = 0
        self._calm_remaining = 0

    def decide(self, context: StrategyContext) -> Action:
        opp_last = context.opponent_history[-1] if context.opponent_history else None
        if opp_last == "D":
            self._opponent_defections += 1
            if self._punish_remaining == 0 and self._calm_remaining == 0:
                self._punish_remaining = self._opponent_defections
                self._calm_remaining = 2

        if self._punish_remaining > 0:
            self._punish_remaining -= 1
            return "D"
        if self._calm_remaining > 0:
            self._calm_remaining -= 1
            return "C"
        return "C"


class _Detective:
    id = "detective"
    _OPENING: tuple[Action, ...] = ("C", "D", "C", "C")

    def __init__(self) -> None:
        self._opponent_retaliated = False

    def decide(self, context: StrategyContext) -> Action:
        opp_last = context.opponent_history[-1] if context.opponent_history else None
        if context.round <= 4 and opp_last == "D":
            self._opponent_retaliated = True
        if context.round < len(self._OPENING):
            return self._OPENING[context.round]
        if not self._opponent_retaliated:
            return "D"
        return opp_last or "C"


class _Extort2:
    id = "extort-2"

    def decide(self, context: StrategyContext) -> Action:
        if not context.own_history:
            return "C"
        my_last = context.own_history[-1]
        opp_last = context.opponent_history[-1]
        if my_last == "C" and opp_last == "C":
            coop_prob = 8.0 / 9.0
        elif my_last == "C" and opp_last == "D":
            coop_prob = 0.5
        elif my_last == "D" and opp_last == "C":
            coop_prob = 1.0 / 3.0
        else:
            coop_prob = 0.0
        return "C" if context.random() < coop_prob else "D"


class _Adaptive:
    id = "adaptive"
    _CALIBRATION: tuple[Action, ...] = (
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
    )

    def __init__(self) -> None:
        self._sum_c = 0.0
        self._count_c = 0
        self._sum_d = 0.0
        self._count_d = 0

    def decide(self, context: StrategyContext) -> Action:
        if context.own_history:
            my_last = context.own_history[-1]
            opp_last = context.opponent_history[-1]
            last_payoff, _ = score_round(my_last, opp_last, context.payoffs)
            if my_last == "C":
                self._sum_c += last_payoff
                self._count_c += 1
            else:
                self._sum_d += last_payoff
                self._count_d += 1

        if context.round < len(self._CALIBRATION):
            return self._CALIBRATION[context.round]
        mean_c = self._sum_c / self._count_c if self._count_c > 0 else 0.0
        mean_d = self._sum_d / self._count_d if self._count_d > 0 else 0.0
        return "C" if mean_c >= mean_d else "D"


pavlov = StrategyDefinition(
    metadata=StrategyMetadata(
        id="pavlov",
        name="Pavlov (WSLS)",
        short_name="WSLS",
        category="adaptive",
        nice=True,
        forgiving=True,
        stochastic=False,
        author="Nowak & Sigmund (1993)",
        summary=(
            "Win-Stay, Lose-Shift: repeats its last move if it earned R or T, and switches if it "
            "earned P or S."
        ),
        rule=(
            "Round 0: C. Repeat last move if last payoff >= R (CC or DC); switch move otherwise "
            "(CD or DD)."
        ),
    ),
    factory=_Pavlov,
)

gradual = StrategyDefinition(
    metadata=StrategyMetadata(
        id="gradual",
        name="Gradual",
        short_name="GRAD",
        category="retaliatory",
        nice=True,
        forgiving=True,
        stochastic=False,
        author="Beaufils, Delahaye & Mathieu (1996)",
        summary=(
            "Escalates punishment proportionally to total opponent defections, then offers two "
            "calming cooperations."
        ),
        rule="On opponent’s k-th defection (when idle), defect k times then cooperate twice.",
    ),
    factory=_Gradual,
)

detective = StrategyDefinition(
    metadata=StrategyMetadata(
        id="detective",
        name="Detective (Prober)",
        short_name="DET",
        category="adaptive",
        nice=False,
        forgiving=True,
        stochastic=False,
        author="Nicky Case / Axelrod Probers",
        summary=(
            "Probes with [C, D, C, C] to test whether the opponent retaliates. Exploits pushovers; "
            "respects retaliators with TFT."
        ),
        rule=(
            "Play C, D, C, C. If opponent never defected in rounds 0..3, play ALLD; "
            "otherwise play TFT."
        ),
    ),
    factory=_Detective,
)

extort2 = StrategyDefinition(
    metadata=StrategyMetadata(
        id="extort-2",
        name="ZD Extort-2",
        short_name="EXT2",
        category="stochastic",
        nice=False,
        forgiving=True,
        stochastic=True,
        author="Press & Dyson (2012)",
        summary=(
            "Zero-Determinant extortionate strategy enforcing a 2:1 surplus advantage over mutual "
            "defection in pairwise play."
        ),
        rule="Round 0: C. P(C|CC)=8/9, P(C|CD)=1/2, P(C|DC)=1/3, P(C|DD)=0.",
    ),
    factory=_Extort2,
)

adaptive = StrategyDefinition(
    metadata=StrategyMetadata(
        id="adaptive",
        name="Adaptive",
        short_name="ADPT",
        category="adaptive",
        nice=False,
        forgiving=True,
        stochastic=False,
        author="Tzafestas (2000)",
        summary=(
            "Runs an 11-round calibration (6×C, 5×D) and continually picks whichever action "
            "yielded the higher mean payoff."
        ),
        rule="Play 6 C then 5 D; afterward choose argmax(meanPayoff(C), meanPayoff(D)).",
    ),
    factory=_Adaptive,
)

ADAPTIVE_STRATEGIES: list[StrategyDefinition] = [
    pavlov,
    gradual,
    detective,
    extort2,
    adaptive,
]

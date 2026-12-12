from __future__ import annotations

from collections.abc import Callable, Sequence
from dataclasses import dataclass
from typing import Literal, Protocol

Action = Literal["C", "D"]
StrategyCategory = Literal["cooperative", "defective", "retaliatory", "adaptive", "stochastic"]


@dataclass(frozen=True, slots=True)
class PayoffMatrix:
    temptation: float = 5.0
    reward: float = 3.0
    punishment: float = 1.0
    sucker: float = 0.0


@dataclass(frozen=True, slots=True)
class PayoffValidation:
    valid: bool
    strict_ordering: bool
    iterated_condition: bool
    errors: list[str]
    warnings: list[str]


@dataclass(frozen=True, slots=True)
class StrategyMetadata:
    id: str
    name: str
    short_name: str
    category: StrategyCategory
    nice: bool
    forgiving: bool
    stochastic: bool
    author: str
    summary: str
    rule: str


@dataclass(frozen=True, slots=True)
class StrategyContext:
    round: int
    own_history: Sequence[Action]
    opponent_history: Sequence[Action]
    own_score: float
    opponent_score: float
    payoffs: PayoffMatrix
    random: Callable[[], float]


class StrategyInstance(Protocol):
    @property
    def id(self) -> str: ...

    def decide(self, context: StrategyContext) -> Action: ...


@dataclass(frozen=True, slots=True)
class StrategyDefinition:
    metadata: StrategyMetadata
    factory: Callable[[], StrategyInstance]

    def create(self) -> StrategyInstance:
        return self.factory()


@dataclass(frozen=True, slots=True)
class FixedHorizon:
    rounds: int
    type: Literal["fixed"] = "fixed"


@dataclass(frozen=True, slots=True)
class ProbabilisticHorizon:
    continuation_probability: float
    max_rounds: int
    type: Literal["probabilistic"] = "probabilistic"


HorizonConfig = FixedHorizon | ProbabilisticHorizon


@dataclass(frozen=True, slots=True)
class MatchConfig:
    strategy_a_id: str
    strategy_b_id: str
    payoffs: PayoffMatrix
    horizon: HorizonConfig
    noise: float
    seed: int


@dataclass(frozen=True, slots=True)
class RoundRecord:
    round: int
    intended_a: Action
    intended_b: Action
    action_a: Action
    action_b: Action
    flipped_a: bool
    flipped_b: bool
    payoff_a: float
    payoff_b: float
    cumulative_a: float
    cumulative_b: float


@dataclass(frozen=True, slots=True)
class MatchSummary:
    rounds_played: int
    total_score_a: float
    total_score_b: float
    mean_score_a: float
    mean_score_b: float
    cooperation_rate_a: float
    cooperation_rate_b: float
    mutual_cooperation_count: int
    mutual_defection_count: int
    exploitation_a_count: int
    exploitation_b_count: int
    noise_flips_count: int
    winner: Literal["A", "B", "tie"]


@dataclass(frozen=True, slots=True)
class MatchResult:
    strategy_a_id: str
    strategy_b_id: str
    seed: int
    rounds: list[RoundRecord]
    summary: MatchSummary


@dataclass(frozen=True, slots=True)
class TournamentConfig:
    strategy_ids: list[str]
    payoffs: PayoffMatrix
    horizon: HorizonConfig
    noise: float
    include_mirror_matches: bool
    replicates: int
    seed: int


@dataclass(frozen=True, slots=True)
class PairwiseSummary:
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
    sample_seed: int


@dataclass(frozen=True, slots=True)
class LeaderboardEntry:
    rank: int
    strategy_id: str
    matches_played: int
    total_score: float
    mean_score_per_round: float
    mean_cooperation_rate: float
    wins: int
    losses: int
    ties: int


@dataclass(frozen=True, slots=True)
class TournamentResult:
    config: TournamentConfig
    leaderboard: list[LeaderboardEntry]
    matrix: dict[str, dict[str, PairwiseSummary]]
    total_matches_simulated: int
    elapsed_ms: float
    workers_used: int


@dataclass(frozen=True, slots=True)
class EvolutionaryConfig:
    strategy_ids: list[str]
    initial_shares: dict[str, float]
    generations: int
    payoffs: PayoffMatrix
    horizon: HorizonConfig
    noise: float
    replicates_per_generation: int
    selection_strength: float
    mutation_rate: float
    seed: int


@dataclass(frozen=True, slots=True)
class GenerationSnapshot:
    generation: int
    shares: dict[str, float]
    fitness: dict[str, float]
    mean_population_payoff: float
    mean_cooperation_rate: float


@dataclass(frozen=True, slots=True)
class EvolutionaryResult:
    config: EvolutionaryConfig
    history: list[GenerationSnapshot]
    elapsed_ms: float
    workers_used: int

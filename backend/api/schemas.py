from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

from ..engine.types import (
    Action,
    EvolutionaryConfig,
    EvolutionaryResult,
    FixedHorizon,
    HorizonConfig,
    MatchConfig,
    MatchResult,
    PayoffMatrix,
    ProbabilisticHorizon,
    StrategyCategory,
    TournamentConfig,
    TournamentResult,
)


class CamelModel(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
    )


class PayoffMatrixSchema(CamelModel):
    temptation: float = 5.0
    reward: float = 3.0
    punishment: float = 1.0
    sucker: float = 0.0

    def to_engine(self) -> PayoffMatrix:
        return PayoffMatrix(
            temptation=self.temptation,
            reward=self.reward,
            punishment=self.punishment,
            sucker=self.sucker,
        )


class FixedHorizonSchema(CamelModel):
    type: Literal["fixed"] = "fixed"
    rounds: int = Field(ge=1, le=5000)


class ProbabilisticHorizonSchema(CamelModel):
    type: Literal["probabilistic"] = "probabilistic"
    continuation_probability: float = Field(gt=0.0, lt=1.0)
    max_rounds: int = Field(ge=1, le=5000)


HorizonSchema = FixedHorizonSchema | ProbabilisticHorizonSchema


def horizon_to_engine(h: HorizonSchema) -> HorizonConfig:
    if isinstance(h, FixedHorizonSchema):
        return FixedHorizon(rounds=h.rounds)
    return ProbabilisticHorizon(
        continuation_probability=h.continuation_probability,
        max_rounds=h.max_rounds,
    )


class StrategyMetadataSchema(CamelModel):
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


class MatchRequest(CamelModel):
    strategy_a_id: str
    strategy_b_id: str
    payoffs: PayoffMatrixSchema
    horizon: HorizonSchema
    noise: float = Field(ge=0.0, le=0.5, default=0.0)
    seed: int = 2026

    def to_engine(self) -> MatchConfig:
        return MatchConfig(
            strategy_a_id=self.strategy_a_id,
            strategy_b_id=self.strategy_b_id,
            payoffs=self.payoffs.to_engine(),
            horizon=horizon_to_engine(self.horizon),
            noise=self.noise,
            seed=self.seed,
        )


class RoundRecordSchema(CamelModel):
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


class MatchSummarySchema(CamelModel):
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


class MatchResultSchema(CamelModel):
    strategy_a_id: str
    strategy_b_id: str
    seed: int
    rounds: list[RoundRecordSchema]
    summary: MatchSummarySchema

    @classmethod
    def from_engine(cls, res: MatchResult) -> MatchResultSchema:
        return cls(
            strategy_a_id=res.strategy_a_id,
            strategy_b_id=res.strategy_b_id,
            seed=res.seed,
            rounds=[
                RoundRecordSchema(
                    round=r.round,
                    intended_a=r.intended_a,
                    intended_b=r.intended_b,
                    action_a=r.action_a,
                    action_b=r.action_b,
                    flipped_a=r.flipped_a,
                    flipped_b=r.flipped_b,
                    payoff_a=r.payoff_a,
                    payoff_b=r.payoff_b,
                    cumulative_a=r.cumulative_a,
                    cumulative_b=r.cumulative_b,
                )
                for r in res.rounds
            ],
            summary=MatchSummarySchema(
                rounds_played=res.summary.rounds_played,
                total_score_a=res.summary.total_score_a,
                total_score_b=res.summary.total_score_b,
                mean_score_a=res.summary.mean_score_a,
                mean_score_b=res.summary.mean_score_b,
                cooperation_rate_a=res.summary.cooperation_rate_a,
                cooperation_rate_b=res.summary.cooperation_rate_b,
                mutual_cooperation_count=res.summary.mutual_cooperation_count,
                mutual_defection_count=res.summary.mutual_defection_count,
                exploitation_a_count=res.summary.exploitation_a_count,
                exploitation_b_count=res.summary.exploitation_b_count,
                noise_flips_count=res.summary.noise_flips_count,
                winner=res.summary.winner,
            ),
        )


class TournamentRequest(CamelModel):
    strategy_ids: list[str] = Field(min_length=2)
    payoffs: PayoffMatrixSchema
    horizon: HorizonSchema
    noise: float = Field(ge=0.0, le=0.5, default=0.0)
    include_mirror_matches: bool = True
    replicates: int = Field(ge=1, le=100, default=5)
    seed: int = 2026
    worker_count: int | None = Field(default=None, ge=1, le=32)

    def to_engine(self) -> TournamentConfig:
        return TournamentConfig(
            strategy_ids=list(self.strategy_ids),
            payoffs=self.payoffs.to_engine(),
            horizon=horizon_to_engine(self.horizon),
            noise=self.noise,
            include_mirror_matches=self.include_mirror_matches,
            replicates=self.replicates,
            seed=self.seed,
        )


class PairwiseSummarySchema(CamelModel):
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


class LeaderboardEntrySchema(CamelModel):
    rank: int
    strategy_id: str
    matches_played: int
    total_score: float
    mean_score_per_round: float
    mean_cooperation_rate: float
    wins: int
    losses: int
    ties: int


class TournamentResultSchema(CamelModel):
    config: TournamentRequest
    leaderboard: list[LeaderboardEntrySchema]
    matrix: dict[str, dict[str, PairwiseSummarySchema]]
    total_matches_simulated: int
    elapsed_ms: float
    workers_used: int

    @classmethod
    def from_engine(cls, res: TournamentResult, req: TournamentRequest) -> TournamentResultSchema:
        return cls(
            config=req,
            leaderboard=[
                LeaderboardEntrySchema(
                    rank=e.rank,
                    strategy_id=e.strategy_id,
                    matches_played=e.matches_played,
                    total_score=e.total_score,
                    mean_score_per_round=e.mean_score_per_round,
                    mean_cooperation_rate=e.mean_cooperation_rate,
                    wins=e.wins,
                    losses=e.losses,
                    ties=e.ties,
                )
                for e in res.leaderboard
            ],
            matrix={
                row_id: {
                    col_id: PairwiseSummarySchema(
                        strategy_a_id=cell.strategy_a_id,
                        strategy_b_id=cell.strategy_b_id,
                        replicates=cell.replicates,
                        mean_score_a=cell.mean_score_a,
                        mean_score_b=cell.mean_score_b,
                        cooperation_rate_a=cell.cooperation_rate_a,
                        cooperation_rate_b=cell.cooperation_rate_b,
                        win_rate_a=cell.win_rate_a,
                        win_rate_b=cell.win_rate_b,
                        tie_rate=cell.tie_rate,
                        sample_seed=cell.sample_seed,
                    )
                    for col_id, cell in cols.items()
                }
                for row_id, cols in res.matrix.items()
            },
            total_matches_simulated=res.total_matches_simulated,
            elapsed_ms=res.elapsed_ms,
            workers_used=res.workers_used,
        )


class EvolutionRequest(CamelModel):
    strategy_ids: list[str] = Field(min_length=2)
    initial_shares: dict[str, float]
    generations: int = Field(ge=1, le=300)
    payoffs: PayoffMatrixSchema
    horizon: HorizonSchema
    noise: float = Field(ge=0.0, le=0.5, default=0.0)
    replicates_per_generation: int = Field(ge=1, le=50, default=2)
    selection_strength: float = Field(ge=0.0, le=10.0, default=1.2)
    mutation_rate: float = Field(ge=0.0, le=0.1, default=0.005)
    seed: int = 2026
    worker_count: int | None = Field(default=None, ge=1, le=32)

    def to_engine(self) -> EvolutionaryConfig:
        return EvolutionaryConfig(
            strategy_ids=list(self.strategy_ids),
            initial_shares=dict(self.initial_shares),
            generations=self.generations,
            payoffs=self.payoffs.to_engine(),
            horizon=horizon_to_engine(self.horizon),
            noise=self.noise,
            replicates_per_generation=self.replicates_per_generation,
            selection_strength=self.selection_strength,
            mutation_rate=self.mutation_rate,
            seed=self.seed,
        )


class GenerationSnapshotSchema(CamelModel):
    generation: int
    shares: dict[str, float]
    fitness: dict[str, float]
    mean_population_payoff: float
    mean_cooperation_rate: float


class EvolutionResultSchema(CamelModel):
    config: EvolutionRequest
    history: list[GenerationSnapshotSchema]
    elapsed_ms: float
    workers_used: int

    @classmethod
    def from_engine(cls, res: EvolutionaryResult, req: EvolutionRequest) -> EvolutionResultSchema:
        return cls(
            config=req,
            history=[
                GenerationSnapshotSchema(
                    generation=s.generation,
                    shares=s.shares,
                    fitness=s.fitness,
                    mean_population_payoff=s.mean_population_payoff,
                    mean_cooperation_rate=s.mean_cooperation_rate,
                )
                for s in res.history
            ],
            elapsed_ms=res.elapsed_ms,
            workers_used=res.workers_used,
        )


class HumanStepRequest(CamelModel):
    bot_id: str
    intended_human: Action
    history_human: list[Action] = Field(default_factory=list)
    history_bot: list[Action] = Field(default_factory=list)
    payoffs: PayoffMatrixSchema
    noise: float = Field(ge=0.0, le=0.5, default=0.0)
    seed: int = 2026


class HumanStepResponse(CamelModel):
    round: int
    intended_human: Action
    intended_bot: Action
    human_action: Action
    bot_action: Action
    flipped_human: bool
    flipped_bot: bool
    payoff_human: float
    payoff_bot: float


class HealthResponse(CamelModel):
    status: Literal["ok"]
    workers_available: int
    strategies_count: int

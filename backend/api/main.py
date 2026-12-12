from __future__ import annotations

import asyncio
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from ..engine import (
    create_seeded_rng,
    flip_action,
    get_recommended_worker_count,
    get_strategy,
    list_strategy_metadata,
    run_evolution_parallel,
    run_match,
    run_tournament_parallel,
    score_round,
    validate_payoff_matrix,
)
from ..engine.types import StrategyContext
from .schemas import (
    EvolutionRequest,
    EvolutionResultSchema,
    HealthResponse,
    HumanStepRequest,
    HumanStepResponse,
    MatchRequest,
    MatchResultSchema,
    StrategyMetadataSchema,
    TournamentRequest,
    TournamentResultSchema,
)

app = FastAPI(
    title="Prisoner's Dilemma Lab API",
    version="1.0.0",
    description="Python + FastAPI + ProcessPoolExecutor Iterated Prisoner's Dilemma backend.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _validate_payoffs_or_400(payoffs: Any) -> None:
    validation = validate_payoff_matrix(payoffs)
    if not validation.valid:
        raise HTTPException(status_code=400, detail=" ".join(validation.errors))


@app.get("/api/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        workers_available=get_recommended_worker_count(),
        strategies_count=len(list_strategy_metadata()),
    )


@app.get("/api/strategies", response_model=list[StrategyMetadataSchema])
def get_strategies() -> list[StrategyMetadataSchema]:
    return [
        StrategyMetadataSchema(
            id=m.id,
            name=m.name,
            short_name=m.short_name,
            category=m.category,
            nice=m.nice,
            forgiving=m.forgiving,
            stochastic=m.stochastic,
            author=m.author,
            summary=m.summary,
            rule=m.rule,
        )
        for m in list_strategy_metadata()
    ]


@app.post("/api/match", response_model=MatchResultSchema)
def post_match(req: MatchRequest) -> MatchResultSchema:
    cfg = req.to_engine()
    _validate_payoffs_or_400(cfg.payoffs)
    try:
        res = run_match(cfg)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return MatchResultSchema.from_engine(res)


@app.post("/api/tournament", response_model=TournamentResultSchema)
def post_tournament(req: TournamentRequest) -> TournamentResultSchema:
    cfg = req.to_engine()
    _validate_payoffs_or_400(cfg.payoffs)
    try:
        res = run_tournament_parallel(cfg, worker_count=req.worker_count)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return TournamentResultSchema.from_engine(res, req)


@app.post("/api/evolution", response_model=EvolutionResultSchema)
def post_evolution(req: EvolutionRequest) -> EvolutionResultSchema:
    cfg = req.to_engine()
    _validate_payoffs_or_400(cfg.payoffs)
    try:
        res = run_evolution_parallel(cfg, worker_count=req.worker_count)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    return EvolutionResultSchema.from_engine(res, req)


@app.post("/api/human/step", response_model=HumanStepResponse)
def post_human_step(req: HumanStepRequest) -> HumanStepResponse:
    payoffs = req.payoffs.to_engine()
    _validate_payoffs_or_400(payoffs)
    if len(req.history_human) != len(req.history_bot):
        raise HTTPException(status_code=400, detail="History lengths must match.")

    try:
        bot = get_strategy(req.bot_id).create()
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    bot_rng = create_seeded_rng(req.seed + 11)
    noise_rng = create_seeded_rng(req.seed + 29)

    bot_score = 0.0
    human_score = 0.0
    # Replay prior rounds deterministically so stateful/stochastic bots advance identically
    for t in range(len(req.history_human)):
        bot.decide(
            StrategyContext(
                round=t,
                own_history=req.history_bot[:t],
                opponent_history=req.history_human[:t],
                own_score=bot_score,
                opponent_score=human_score,
                payoffs=payoffs,
                random=bot_rng,
            )
        )
        # Advance noise RNG in the exact order of rounds
        if req.noise > 0:
            noise_rng()
            noise_rng()
        ph, pb = score_round(req.history_human[t], req.history_bot[t], payoffs)
        human_score += ph
        bot_score += pb

    current_round = len(req.history_human)
    intended_bot = bot.decide(
        StrategyContext(
            round=current_round,
            own_history=req.history_bot,
            opponent_history=req.history_human,
            own_score=bot_score,
            opponent_score=human_score,
            payoffs=payoffs,
            random=bot_rng,
        )
    )

    flipped_human = req.noise > 0 and noise_rng() < req.noise
    flipped_bot = req.noise > 0 and noise_rng() < req.noise
    human_action = flip_action(req.intended_human) if flipped_human else req.intended_human
    bot_action = flip_action(intended_bot) if flipped_bot else intended_bot
    payoff_human, payoff_bot = score_round(human_action, bot_action, payoffs)

    return HumanStepResponse(
        round=current_round,
        intended_human=req.intended_human,
        intended_bot=intended_bot,
        human_action=human_action,
        bot_action=bot_action,
        flipped_human=flipped_human,
        flipped_bot=flipped_bot,
        payoff_human=payoff_human,
        payoff_bot=payoff_bot,
    )


@app.websocket("/api/ws/tournament")
async def ws_tournament(websocket: WebSocket) -> None:
    await websocket.accept()
    try:
        payload = await websocket.receive_json()
        req = TournamentRequest.model_validate(payload)
        cfg = req.to_engine()
        validation = validate_payoff_matrix(cfg.payoffs)
        if not validation.valid:
            await websocket.send_json({"type": "error", "detail": " ".join(validation.errors)})
            await websocket.close()
            return

        loop = asyncio.get_running_loop()
        queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue()

        def on_progress(done: int, total: int) -> None:
            loop.call_soon_threadsafe(
                queue.put_nowait, {"type": "progress", "done": done, "total": total}
            )

        def run_job() -> None:
            try:
                res = run_tournament_parallel(
                    cfg,
                    worker_count=req.worker_count,
                    on_progress=on_progress,
                )
                schema = TournamentResultSchema.from_engine(res, req)
                loop.call_soon_threadsafe(
                    queue.put_nowait,
                    {"type": "result", "data": schema.model_dump(by_alias=True)},
                )
            except Exception as exc:  # pragma: no cover - defensive error channel
                loop.call_soon_threadsafe(queue.put_nowait, {"type": "error", "detail": str(exc)})

        worker_task = asyncio.create_task(asyncio.to_thread(run_job))
        while True:
            msg = await queue.get()
            await websocket.send_json(msg)
            if msg["type"] in ("result", "error"):
                break
        await worker_task
    except WebSocketDisconnect:
        return


@app.websocket("/api/ws/evolution")
async def ws_evolution(websocket: WebSocket) -> None:
    await websocket.accept()
    try:
        payload = await websocket.receive_json()
        req = EvolutionRequest.model_validate(payload)
        cfg = req.to_engine()
        validation = validate_payoff_matrix(cfg.payoffs)
        if not validation.valid:
            await websocket.send_json({"type": "error", "detail": " ".join(validation.errors)})
            await websocket.close()
            return

        loop = asyncio.get_running_loop()
        queue: asyncio.Queue[dict[str, Any]] = asyncio.Queue()

        def on_progress(done: int, total: int) -> None:
            loop.call_soon_threadsafe(
                queue.put_nowait, {"type": "progress", "done": done, "total": total}
            )

        def run_job() -> None:
            try:
                res = run_evolution_parallel(
                    cfg,
                    worker_count=req.worker_count,
                    on_progress=on_progress,
                )
                schema = EvolutionResultSchema.from_engine(res, req)
                loop.call_soon_threadsafe(
                    queue.put_nowait,
                    {"type": "result", "data": schema.model_dump(by_alias=True)},
                )
            except Exception as exc:  # pragma: no cover - defensive error channel
                loop.call_soon_threadsafe(queue.put_nowait, {"type": "error", "detail": str(exc)})

        worker_task = asyncio.create_task(asyncio.to_thread(run_job))
        while True:
            msg = await queue.get()
            await websocket.send_json(msg)
            if msg["type"] in ("result", "error"):
                break
        await worker_task
    except WebSocketDisconnect:
        return


_DIST_DIR = Path(__file__).resolve().parents[2] / "dist"
if _DIST_DIR.is_dir():
    app.mount("/", StaticFiles(directory=str(_DIST_DIR), html=True), name="static")

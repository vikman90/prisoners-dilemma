from __future__ import annotations

from fastapi.testclient import TestClient

from backend.api.main import app

client = TestClient(app)


def test_health_and_strategies_endpoints() -> None:
    health = client.get("/api/health")
    assert health.status_code == 200
    body = health.json()
    assert body["status"] == "ok"
    assert body["strategiesCount"] == 15
    assert body["workersAvailable"] >= 1

    strategies = client.get("/api/strategies")
    assert strategies.status_code == 200
    items = strategies.json()
    assert len(items) == 15
    assert any(s["id"] == "tit-for-tat" for s in items)


def test_match_endpoint_and_validation() -> None:
    res = client.post(
        "/api/match",
        json={
            "strategyAId": "tit-for-tat",
            "strategyBId": "always-defect",
            "payoffs": {"temptation": 5, "reward": 3, "punishment": 1, "sucker": 0},
            "horizon": {"type": "fixed", "rounds": 10},
            "noise": 0,
            "seed": 42,
        },
    )
    assert res.status_code == 200
    data = res.json()
    assert data["summary"]["roundsPlayed"] == 10
    assert data["summary"]["winner"] == "B"

    bad = client.post(
        "/api/match",
        json={
            "strategyAId": "tit-for-tat",
            "strategyBId": "always-defect",
            "payoffs": {"temptation": 2, "reward": 3, "punishment": 1, "sucker": 0},
            "horizon": {"type": "fixed", "rounds": 10},
            "noise": 0,
            "seed": 42,
        },
    )
    assert bad.status_code == 400


def test_tournament_and_evolution_rest_and_ws() -> None:
    t_payload = {
        "strategyIds": ["tit-for-tat", "always-defect", "pavlov"],
        "payoffs": {"temptation": 5, "reward": 3, "punishment": 1, "sucker": 0},
        "horizon": {"type": "fixed", "rounds": 20},
        "noise": 0,
        "includeMirrorMatches": True,
        "replicates": 2,
        "seed": 99,
        "workerCount": 2,
    }
    rest_t = client.post("/api/tournament", json=t_payload)
    assert rest_t.status_code == 200
    assert rest_t.json()["totalMatchesSimulated"] == 12

    with client.websocket_connect("/api/ws/tournament") as ws:
        ws.send_json(t_payload)
        frames = []
        while True:
            msg = ws.receive_json()
            frames.append(msg)
            if msg["type"] in ("result", "error"):
                break
        assert frames[-1]["type"] == "result"
        assert frames[-1]["data"]["totalMatchesSimulated"] == 12

    e_payload = {
        "strategyIds": ["tit-for-tat", "always-defect", "pavlov"],
        "initialShares": {"tit-for-tat": 0.4, "always-defect": 0.3, "pavlov": 0.3},
        "generations": 5,
        "payoffs": {"temptation": 5, "reward": 3, "punishment": 1, "sucker": 0},
        "horizon": {"type": "fixed", "rounds": 15},
        "noise": 0,
        "replicatesPerGeneration": 1,
        "selectionStrength": 1.2,
        "mutationRate": 0.01,
        "seed": 11,
        "workerCount": 2,
    }
    with client.websocket_connect("/api/ws/evolution") as ws:
        ws.send_json(e_payload)
        frames = []
        while True:
            msg = ws.receive_json()
            frames.append(msg)
            if msg["type"] in ("result", "error"):
                break
        assert frames[-1]["type"] == "result"
        assert len(frames[-1]["data"]["history"]) == 5


def test_human_step_stateless_replay() -> None:
    r0 = client.post(
        "/api/human/step",
        json={
            "botId": "grim-trigger",
            "intendedHuman": "D",
            "historyHuman": [],
            "historyBot": [],
            "payoffs": {"temptation": 5, "reward": 3, "punishment": 1, "sucker": 0},
            "noise": 0,
            "seed": 1,
        },
    )
    assert r0.status_code == 200
    assert r0.json()["botAction"] == "C"

    r1 = client.post(
        "/api/human/step",
        json={
            "botId": "grim-trigger",
            "intendedHuman": "C",
            "historyHuman": ["D"],
            "historyBot": ["C"],
            "payoffs": {"temptation": 5, "reward": 3, "punishment": 1, "sucker": 0},
            "noise": 0,
            "seed": 1,
        },
    )
    assert r1.status_code == 200
    assert r1.json()["botAction"] == "D"

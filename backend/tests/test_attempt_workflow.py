from conftest import register

from app.schemas.intelligence import AnalysisResult, MistakeFinding


def test_attempt_history_is_immutable_and_diffable(client):
    headers = register(client)
    problem = client.post(
        "/api/v1/problems",
        headers=headers,
        json={
            "title": "Binary Search",
            "platform": "Manual",
            "difficulty": "Medium",
            "concepts": ["Binary Search", "Intervals"],
        },
    )
    assert problem.status_code == 201, problem.text
    problem_id = problem.json()["id"]

    started = client.post(
        "/api/v1/sessions",
        headers=headers,
        json={"problem_id": problem_id, "initial_approach": "Keep a closed interval."},
    )
    assert started.status_code == 201, started.text
    session_id = started.json()["id"]

    first = client.post(
        f"/api/v1/sessions/{session_id}/versions",
        headers=headers,
        json={"code": "while left < right:\n    mid = (left + right) // 2\n", "label": "first try"},
    )
    second = client.post(
        f"/api/v1/sessions/{session_id}/versions",
        headers=headers,
        json={
            "code": "while left <= right:\n    mid = (left + right) // 2\n",
            "label": "boundary fix",
        },
    )
    assert first.status_code == second.status_code == 201
    assert first.json()["version_number"] == 1
    assert second.json()["version_number"] == 2

    failure = client.post(
        f"/api/v1/sessions/{session_id}/submissions",
        headers=headers,
        json={"code_version_id": first.json()["id"], "status": "wrong_answer"},
    )
    accepted = client.post(
        f"/api/v1/sessions/{session_id}/submissions",
        headers=headers,
        json={"code_version_id": second.json()["id"], "status": "accepted"},
    )
    assert failure.status_code == accepted.status_code == 201
    versions = client.get(f"/api/v1/sessions/{session_id}/versions", headers=headers).json()
    assert [item["code"] for item in versions] == [
        "while left < right:\n    mid = (left + right) // 2\n",
        "while left <= right:\n    mid = (left + right) // 2\n",
    ]
    diff = client.get(
        f"/api/v1/sessions/{session_id}/versions/diff",
        headers=headers,
        params={"before": first.json()["id"], "after": second.json()["id"]},
    )
    assert diff.status_code == 200
    assert "-while left < right:" in diff.json()["unified_diff"]
    assert "+while left <= right:" in diff.json()["unified_diff"]

    dashboard = client.get("/api/v1/analytics/dashboard", headers=headers).json()
    assert dashboard["problems_count"] == 1
    assert dashboard["sessions_count"] == 1
    assert dashboard["submission_count"] == 2
    assert dashboard["accepted_count"] == 1
    assert dashboard["first_attempt_success_rate"] == 0.0

    graph = client.get("/api/v1/graph", headers=headers).json()
    graph_types = {node["type"] for node in graph["nodes"]}
    assert {"user", "problem", "concept", "session", "version", "submission"} <= graph_types
    assert any(edge["relation"] == "attempted" for edge in graph["edges"])

    analysis = client.post(
        f"/api/v1/sessions/{session_id}/analyze",
        headers=headers,
        json={"submission_id": failure.json()["id"], "use_ai": False},
    )
    assert analysis.status_code == 201, analysis.text
    assert analysis.json()["provider"] == "rules"
    assert analysis.json()["result"]["findings"] == []
    assert "not enough" in analysis.json()["result"]["summary"]

    unavailable = client.post(
        f"/api/v1/sessions/{session_id}/analyze",
        headers=headers,
        json={"submission_id": failure.json()["id"], "use_ai": True},
    )
    assert unavailable.status_code == 201
    assert unavailable.json()["provider"] == "rules"
    assert unavailable.json()["provider_error"] == "not_configured"


def test_users_cannot_access_each_others_records(client):
    owner = register(client, "owner@example.com")
    stranger = register(client, "stranger@example.com")
    problem = client.post(
        "/api/v1/problems",
        headers=owner,
        json={"title": "Private problem", "platform": "Manual"},
    )
    assert problem.status_code == 201
    hidden = client.get(f"/api/v1/problems/{problem.json()['id']}", headers=stranger)
    assert hidden.status_code == 404
    sessions = client.post(
        "/api/v1/sessions",
        headers=stranger,
        json={"problem_id": problem.json()["id"]},
    )
    assert sessions.status_code == 404


def test_recurrence_uses_separate_sessions_and_creates_evidence_linked_practice(
    client, monkeypatch
):
    async def reviewed_attempt(_prompt, _categories):
        return AnalysisResult(
            summary="The recorded interval condition excludes a boundary value.",
            findings=[
                MistakeFinding(
                    category="boundary_condition",
                    concept="Binary Search",
                    explanation="The loop condition omits equality.",
                    reasoning_gap="The interval invariant was not recorded for this attempt.",
                    evidence="while left < right:",
                    confidence=0.82,
                )
            ],
        )

    monkeypatch.setattr("app.services.intelligence.analyze_with_gemini", reviewed_attempt)
    headers = register(client)
    problem = client.post(
        "/api/v1/problems",
        headers=headers,
        json={"title": "Boundary Search", "platform": "Manual", "concepts": ["Binary Search"]},
    ).json()

    analyses = []
    for label in ("first", "second"):
        session = client.post(
            "/api/v1/sessions",
            headers=headers,
            json={"problem_id": problem["id"], "initial_approach": "Use a closed interval."},
        ).json()
        version = client.post(
            f"/api/v1/sessions/{session['id']}/versions",
            headers=headers,
            json={"code": "while left < right:\n    mid = (left + right) // 2\n", "label": label},
        ).json()
        submission = client.post(
            f"/api/v1/sessions/{session['id']}/submissions",
            headers=headers,
            json={"code_version_id": version["id"], "status": "wrong_answer"},
        ).json()
        response = client.post(
            f"/api/v1/sessions/{session['id']}/analyze",
            headers=headers,
            json={"submission_id": submission["id"], "use_ai": True},
        )
        assert response.status_code == 201, response.text
        analyses.append(response.json())

    assert analyses[0]["historical_matches"][0]["prior_occurrences"] == 0
    assert analyses[1]["historical_matches"][0]["prior_occurrences"] == 1
    assert analyses[1]["historical_matches"][0]["distinct_sessions"] == 1

    recommendations = client.post("/api/v1/recommendations/refresh", headers=headers)
    assert recommendations.status_code == 200, recommendations.text
    assert len(recommendations.json()) == 1
    recommendation = recommendations.json()[0]
    assert recommendation["title"] == "Review Binary Search · Boundary-condition error"
    assert "2 sessions" in recommendation["rationale"]
    assert "not a confirmed" in recommendation["rationale"]

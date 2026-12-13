from conftest import register


def test_health_does_not_need_database(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_registration_login_and_current_user(client):
    headers = register(client)
    me = client.get("/api/v1/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == "learner@example.com"

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "LEARNER@example.com", "password": "correct-horse-123"},
    )
    assert login.status_code == 200
    assert login.json()["user"]["id"] == me.json()["id"]


def test_duplicate_email_and_bad_password_are_rejected(client):
    register(client)
    duplicate = client.post(
        "/api/v1/auth/register",
        json={
            "email": "learner@example.com",
            "display_name": "Other",
            "password": "correct-horse-123",
        },
    )
    assert duplicate.status_code == 409
    invalid = client.post(
        "/api/v1/auth/login",
        json={"email": "learner@example.com", "password": "wrong"},
    )
    assert invalid.status_code == 401


def test_protected_routes_require_authentication(client):
    response = client.get("/api/v1/problems")
    assert response.status_code == 401

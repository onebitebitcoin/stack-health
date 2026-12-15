from __future__ import annotations

from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session



def _register(client: TestClient, email: str, username: str) -> tuple[str, dict]:
    res = client.post("/api/v1/auth/register", json={"email": email, "username": username, "password": "password123"})
    data = res.json()["data"]
    return data["access_token"], data["user"]


def _auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def _create_post(client: TestClient, token: str, user_id: int, filename: str = "v.mp4") -> dict:
    with patch("app.routes.videos.r2_service.get_cdn_url", return_value="https://cdn/v.mp4"):
        res = client.post("/api/v1/videos/confirm", json={
            "r2_key": f"videos/{user_id}/{filename}", "duration_sec": 15,
        }, headers=_auth(token))
    return res.json()["data"]["post"]


def test_user_profile_not_found(client: TestClient) -> None:
    res = client.get("/api/v1/users/999/profile")
    assert res.status_code == 404


def test_user_profile_basic(client: TestClient) -> None:
    token, user = _register(client, "u@x.com", "pubuser")
    user_id = user["id"]

    res = client.get(f"/api/v1/users/{user_id}/profile")
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["user"]["username"] == "pubuser"
    assert data["post_count"] == 0
    assert data["posts"] == []
    assert "titles" not in data
    assert "active_challenges" not in data


def test_user_profile_with_posts(client: TestClient) -> None:
    token, user = _register(client, "p@x.com", "poster")
    user_id = user["id"]

    _create_post(client, token, user_id, "v1.mp4")
    _create_post(client, token, user_id, "v2.mp4")

    res = client.get(f"/api/v1/users/{user_id}/profile")
    data = res.json()["data"]
    assert data["post_count"] == 2
    assert len(data["posts"]) == 2
    assert all("cdn_url" in p for p in data["posts"])


def test_user_profile_banned_returns_404(client: TestClient, db: Session) -> None:
    token, user = _register(client, "b@x.com", "banned")
    user_id = user["id"]

    # 직접 DB에서 ban 처리
    from app.models.user import User
    user = db.query(User).filter(User.id == user_id).first()
    assert user is not None
    user.is_banned = True
    db.commit()

    res = client.get(f"/api/v1/users/{user_id}/profile")
    assert res.status_code == 404

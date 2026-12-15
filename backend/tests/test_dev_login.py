"""로컬 미리보기 자동 로그인 — 운영에서 열리지 않는지가 핵심이다."""
from __future__ import annotations

from unittest.mock import patch

from app.config import settings
from app.models.user import User


def _users(db) -> None:
    db.add_all([
        User(username="member", email="m@example.com", is_admin=False),
        User(username="boss", email="b@example.com", is_admin=True),
    ])
    db.commit()


def test_dev_login_is_404_when_disabled(client, db):
    _users(db)
    with patch.object(settings, "dev_auto_login", False):
        res = client.post("/api/v1/auth/dev-login")
    assert res.status_code == 404


def test_dev_login_is_404_on_postgres_even_when_enabled(client, db):
    _users(db)
    with patch.object(settings, "dev_auto_login", True), \
         patch.object(settings, "database_url", "postgresql://u:p@host/db"):
        res = client.post("/api/v1/auth/dev-login")
    assert res.status_code == 404


def test_dev_login_returns_first_admin_on_sqlite(client, db):
    _users(db)
    with patch.object(settings, "dev_auto_login", True), \
         patch.object(settings, "database_url", "sqlite:///./dev.db"):
        res = client.post("/api/v1/auth/dev-login")
    assert res.status_code == 200
    data = res.json()["data"]
    assert data["user"]["username"] == "boss"
    assert data["user"]["is_admin"] is True
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {data['access_token']}"})
    assert me.json()["data"]["username"] == "boss"


def test_dev_login_404_without_admin(client, db):
    db.add(User(username="member", email="m@example.com", is_admin=False))
    db.commit()
    with patch.object(settings, "dev_auto_login", True), \
         patch.object(settings, "database_url", "sqlite:///./dev.db"):
        res = client.post("/api/v1/auth/dev-login")
    assert res.status_code == 404

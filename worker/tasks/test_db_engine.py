"""워커 DB 엔진이 풀에 남은 죽은 연결을 재사용하지 않는지 검증한다.

2026-12-09 장애: PostgreSQL 재시작 후 워커가 풀에 남은 끊긴 연결로 db_save 를 해
업로드가 최종 실패했다. 여기서는 SQLite 연결을 강제로 닫아 같은 상황을 만든다.
"""
from __future__ import annotations

from sqlalchemy import text


def test_engine_recovers_from_connection_closed_while_idle(tmp_path) -> None:
    # Arrange: 연결 하나를 풀에 반납해 둔다.
    from tasks.full_pipeline import _make_engine

    engine = _make_engine(f"sqlite:///{tmp_path / 'w.db'}")
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))
        dbapi_conn = conn.connection.dbapi_connection

    # 잡 사이 휴지 기간에 DB가 재시작되어 서버가 연결을 끊은 상황
    dbapi_conn.close()

    # Act: 다음 잡이 풀에서 연결을 다시 꺼내 쿼리를 보낸다.
    with engine.connect() as conn:
        result = conn.execute(text("SELECT 1")).scalar()

    # Assert: pre-ping 이 죽은 연결을 걸러내고 새 연결로 성공한다.
    assert result == 1


def test_postgres_engine_has_pre_ping_and_recycle(monkeypatch) -> None:
    # 로컬에는 psycopg2 가 없을 수 있으므로 create_engine 에 넘기는 옵션만 확인한다.
    from tasks import full_pipeline

    captured = {}
    monkeypatch.setattr(full_pipeline, "create_engine", lambda url, **kw: captured.update(kw))

    full_pipeline._make_engine("postgresql+psycopg2://u:p@127.0.0.1:5432/db")

    assert captured["pool_pre_ping"] is True
    assert captured["pool_recycle"] == 1800

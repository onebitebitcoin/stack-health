"""출석과 오렌지 규칙 테스트.

규칙: 하루 한 번 출석(한국 날짜 기준) → 오렌지 1, 그날 영상·사진을 올리면 1 더, 하루 최대 2.
"""

from __future__ import annotations

import importlib.util
import json
from datetime import date, datetime, timezone
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models.attendance import Attendance
from app.models.post import Post
from app.models.user import User
from app.models.video import Video
from app.services import attendance as svc
from tests.test_videos import _auth, _register

TODAY = date(2026, 12, 15)


def _post(db: Session, user_id: int, created_at: datetime, *, tag: str = "일상", visibility: str = "public") -> Post:
    video = Video(
        user_id=user_id,
        r2_key=f"videos/{user_id}/{created_at.timestamp()}.mp4",
        cdn_url="https://cdn/v.mp4",
        file_hash=f"h{user_id}{created_at.timestamp()}",
        duration_sec=15,
        subtitle_status="skipped",
    )
    db.add(video)
    db.flush()
    post = Post(
        video_id=video.id,
        user_id=user_id,
        caption="오늘 기록",
        tags=json.dumps([tag], ensure_ascii=False),
        share_token=f"t{video.id}",
        visibility=visibility,
        created_at=created_at,
    )
    db.add(post)
    db.flush()
    return post


def _today_patch():
    return patch("app.services.attendance.today_local", return_value=TODAY)


# ── 서비스 ──────────────────────────────────────────────────────────


def test_local_day_uses_kst_boundary() -> None:
    # UTC 14:59 = KST 23:59 (같은 날), UTC 15:00 = KST 다음 날 00:00
    assert svc.local_day(datetime(2026, 12, 14, 14, 59, tzinfo=timezone.utc)) == date(2026, 12, 14)
    assert svc.local_day(datetime(2026, 12, 14, 15, 0, tzinfo=timezone.utc)) == date(2026, 12, 15)


def test_normalize_activities_orders_and_rejects() -> None:
    assert svc.normalize_activities(["비트코인", "독서", "독서"]) == ["독서", "비트코인"]
    for bad in ([], ["수영"]):
        try:
            svc.normalize_activities(bad)
        except svc.AttendanceError:
            continue
        raise AssertionError(f"{bad} 는 거부돼야 한다")


def test_check_in_twice_updates_same_row(client: TestClient, db: Session) -> None:
    _, uid = _register(client)
    with _today_patch():
        svc.check_in(db, uid, ["운동"], " 5km ")
        svc.check_in(db, uid, ["독서", "운동"], None)
    rows = db.query(Attendance).filter(Attendance.user_id == uid).all()
    assert len(rows) == 1
    assert svc.parse_activities(rows[0].activities) == ["독서", "운동"]
    assert rows[0].memo is None


def test_oranges_one_for_attendance_one_more_for_proof_max_two(client: TestClient, db: Session) -> None:
    _, uid = _register(client)
    with _today_patch():
        svc.check_in(db, uid, ["운동"], None)
    assert svc.orange_total(db, uid) == 1

    kst_noon = datetime(2026, 12, 15, 3, 0, tzinfo=timezone.utc)
    for _ in range(3):  # 같은 날 세 번 올려도 인증 오렌지는 1개
        svc.link_post(db, _post(db, uid, kst_noon))
    assert svc.orange_total(db, uid) == 2


def test_upload_before_check_in_creates_attendance_from_category(client: TestClient, db: Session) -> None:
    _, uid = _register(client)
    post = _post(db, uid, datetime(2026, 12, 15, 3, 0, tzinfo=timezone.utc), tag="비트코인")
    att = svc.link_post(db, post)
    assert att.day == TODAY
    assert svc.parse_activities(att.activities) == ["비트코인"]
    assert post.attendance_id == att.id
    assert svc.orange_total(db, uid) == 2


def test_upload_without_category_takes_tags_from_attendance(client: TestClient, db: Session) -> None:
    _, uid = _register(client)
    with _today_patch():
        svc.check_in(db, uid, ["독서", "운동"], None)
    post = _post(db, uid, datetime(2026, 12, 15, 3, 0, tzinfo=timezone.utc))
    post.tags = "[]"
    svc.link_post(db, post)
    assert json.loads(post.tags) == ["독서", "운동"]


def test_upload_without_category_before_check_in_uses_default_activity(client: TestClient, db: Session) -> None:
    _, uid = _register(client)
    post = _post(db, uid, datetime(2026, 12, 15, 3, 0, tzinfo=timezone.utc))
    post.tags = "[]"
    att = svc.link_post(db, post)
    assert svc.parse_activities(att.activities) == ["일상"]
    assert json.loads(post.tags) == ["일상"]


def test_upload_takes_caption_from_attendance_memo(client: TestClient, db: Session) -> None:
    _, uid = _register(client)
    with _today_patch():
        svc.check_in(db, uid, ["독서"], "40쪽 읽음")
    post = _post(db, uid, datetime(2026, 12, 15, 3, 0, tzinfo=timezone.utc))
    post.caption = None
    svc.link_post(db, post)
    assert post.caption == "40쪽 읽음"


def test_editing_check_in_memo_updates_linked_post_captions(client: TestClient, db: Session) -> None:
    _, uid = _register(client)
    with _today_patch():
        svc.check_in(db, uid, ["독서"], "40쪽 읽음")
        first = _post(db, uid, datetime(2026, 12, 15, 3, 0, tzinfo=timezone.utc))
        second = _post(db, uid, datetime(2026, 12, 15, 4, 0, tzinfo=timezone.utc))
        svc.link_post(db, first)
        svc.link_post(db, second)
        svc.check_in(db, uid, ["독서"], "60쪽까지 읽음")
    assert first.caption == second.caption == "60쪽까지 읽음"

    with _today_patch():
        svc.check_in(db, uid, ["독서"], "  ")
    assert first.caption is None


def test_caption_from_old_client_fills_empty_memo(client: TestClient, db: Session) -> None:
    _, uid = _register(client)
    with _today_patch():
        att = svc.check_in(db, uid, ["운동"], None)
    post = _post(db, uid, datetime(2026, 12, 15, 3, 0, tzinfo=timezone.utc))  # caption="오늘 기록"
    svc.link_post(db, post)
    assert att.memo == "오늘 기록"
    assert post.caption == "오늘 기록"


def test_deleting_proof_post_removes_only_proof_orange(client: TestClient, db: Session) -> None:
    _, uid = _register(client)
    post = _post(db, uid, datetime(2026, 12, 15, 3, 0, tzinfo=timezone.utc))
    svc.link_post(db, post)
    db.delete(post)
    db.flush()
    assert svc.orange_total(db, uid) == 1


def test_week_oranges_counts_from_sunday(client: TestClient, db: Session) -> None:
    _, uid = _register(client)
    svc.check_in(db, uid, ["일상"], None, day=date(2026, 12, 12))  # 지난주 토요일
    svc.check_in(db, uid, ["일상"], None, day=date(2026, 12, 13))  # 이번 주 일요일
    svc.link_post(db, _post(db, uid, datetime(2026, 12, 15, 3, 0, tzinfo=timezone.utc)))  # 화요일 출석+인증
    assert svc.week_oranges(db, uid, TODAY) == 3
    assert svc.orange_total(db, uid) == 4
    # 일요일 당일에는 그날부터 새 주다
    assert svc.week_oranges(db, uid, date(2026, 12, 13)) == 1


def test_calendar_counts_people_and_marks_mine(client: TestClient, db: Session) -> None:
    _, me = _register(client, "me@x.com", "me")
    _, other = _register(client, "o@x.com", "other")
    svc.check_in(db, me, ["독서"], None, day=date(2026, 12, 1))
    svc.check_in(db, other, ["운동"], None, day=date(2026, 12, 1))
    svc.check_in(db, other, ["운동"], None, day=date(2026, 12, 2))
    svc.check_in(db, other, ["운동"], None, day=date(2026, 11, 30))  # 다른 달
    days = {d.day: d for d in svc.month_calendar(db, 2026, 12, me)}
    assert days[date(2026, 12, 1)].count == 2 and days[date(2026, 12, 1)].mine
    assert days[date(2026, 12, 2)].count == 1 and not days[date(2026, 12, 2)].mine
    assert date(2026, 11, 30) not in days


def test_day_records_me_first_and_private_proof_hidden_from_others(client: TestClient, db: Session) -> None:
    _, me = _register(client, "me@x.com", "me")
    _, other = _register(client, "o@x.com", "other")
    noon = datetime(2026, 12, 15, 3, 0, tzinfo=timezone.utc)
    svc.link_post(db, _post(db, other, noon, visibility="private"))
    svc.link_post(db, _post(db, me, noon, visibility="private"))

    records, total = svc.day_records(db, TODAY, me, limit=10, offset=0)
    assert total == 2
    assert records[0].is_me and records[0].has_proof  # 내 비공개 영상은 내게는 인증으로 보인다
    assert not records[1].has_proof  # 남의 비공개 영상은 숨긴다
    # 비공개 영상은 인증 탭에 나오지 않으므로 내 것이라도 열 영상이 없다
    assert records[0].proof_post_id is None and records[1].proof_post_id is None


def test_day_records_proof_post_id_is_first_public_post(client: TestClient, db: Session) -> None:
    _, uid = _register(client)
    noon = datetime(2026, 12, 15, 3, 0, tzinfo=timezone.utc)
    private = _post(db, uid, noon, visibility="private")
    first = _post(db, uid, noon.replace(hour=4))
    second = _post(db, uid, noon.replace(hour=5))
    for post in (private, first, second):
        svc.link_post(db, post)

    records, _ = svc.day_records(db, TODAY, None, limit=10, offset=0)
    assert records[0].proof_post_id == first.id


def test_banned_users_excluded_from_calendar_and_day(client: TestClient, db: Session) -> None:
    _, uid = _register(client)
    svc.check_in(db, uid, ["일상"], None, day=TODAY)
    db.query(User).filter(User.id == uid).update({"is_banned": True})
    db.flush()
    assert svc.month_calendar(db, 2026, 12, None) == []
    assert svc.day_records(db, TODAY, None, 10, 0) == ([], 0)


def test_migration_backfill_groups_posts_by_user_and_kst_day(client: TestClient, db: Session) -> None:
    path = Path(__file__).parent.parent / "alembic" / "versions" / "a1c2e3f4b5d6_add_attendances.py"
    spec = importlib.util.spec_from_file_location("mig_attendance", path)
    mig = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mig)

    _, uid = _register(client)
    p1 = _post(db, uid, datetime(2026, 12, 1, 14, 0, tzinfo=timezone.utc), tag="비트코인")  # KST 12-01 23:00
    p2 = _post(db, uid, datetime(2026, 12, 1, 16, 0, tzinfo=timezone.utc))  # KST 12-02 01:00
    p3 = _post(db, uid, datetime(2026, 12, 2, 3, 0, tzinfo=timezone.utc))  # KST 12-02 12:00
    db.commit()

    mig._backfill(db.connection())
    mig._backfill(db.connection())  # 다시 돌려도 같은 결과
    db.commit()
    db.expire_all()

    rows = {a.day: a for a in db.query(Attendance).filter(Attendance.user_id == uid).all()}
    assert set(rows) == {date(2026, 12, 1), date(2026, 12, 2)}
    assert svc.parse_activities(rows[date(2026, 12, 1)].activities) == ["비트코인"]
    assert db.get(Post, p1.id).attendance_id == rows[date(2026, 12, 1)].id
    assert db.get(Post, p2.id).attendance_id == db.get(Post, p3.id).attendance_id == rows[date(2026, 12, 2)].id
    assert svc.orange_total(db, uid) == 4  # 업로드한 날 2일 × 2


# ── API ─────────────────────────────────────────────────────────────


def test_api_check_in_and_today(client: TestClient) -> None:
    token, _ = _register(client)
    with _today_patch():
        empty = client.get("/api/v1/attendance/me/today", headers=_auth(token)).json()["data"]
        assert empty["checked_in"] is False and empty["oranges_today"] == 0

        res = client.post(
            "/api/v1/attendance/me", json={"activities": ["운동", "독서"], "memo": "5km"}, headers=_auth(token)
        )
        assert res.status_code == 200
        data = res.json()["data"]
    assert data["checked_in"] and data["activities"] == ["독서", "운동"]
    assert data["oranges_today"] == 1 and data["orange_total"] == 1
    assert "streak" not in data


def test_api_check_in_rejects_empty_and_unknown(client: TestClient) -> None:
    token, _ = _register(client)
    for body in ({"activities": []}, {"activities": ["수영"]}, {"activities": ["일상"], "memo": "x" * 301}):
        res = client.post("/api/v1/attendance/me", json=body, headers=_auth(token))
        assert res.status_code == 422
        assert res.json()["detail"]["code"] == "E_ATTENDANCE_INVALID"


def test_api_check_in_requires_login(client: TestClient) -> None:
    assert client.post("/api/v1/attendance/me", json={"activities": ["일상"]}).status_code == 401


def test_api_calendar_and_day(client: TestClient) -> None:
    token, _ = _register(client)
    with _today_patch():
        client.post("/api/v1/attendance/me", json={"activities": ["공부"]}, headers=_auth(token))
    cal = client.get("/api/v1/attendance/calendar?month=2026-12", headers=_auth(token)).json()["data"]
    assert cal["days"] == [{"day": "2026-12-15", "count": 1, "mine": True}]
    assert set(cal) == {"days"}

    day = client.get("/api/v1/attendance/days/2026-12-15", headers=_auth(token)).json()["data"]
    assert day["total"] == 1 and day["records"][0]["is_me"] and day["next_offset"] is None
    assert day["records"][0]["proof_post_id"] is None
    assert set(day) == {"total", "records", "next_offset"}

    assert client.get("/api/v1/attendance/calendar?month=2026-13").status_code == 400
    assert client.get("/api/v1/attendance/days/15-12-2026").status_code == 400


@patch("app.routes.videos.r2_service.get_cdn_url", return_value="https://cdn.example.com/v.mp4")
def test_api_upload_links_attendance(mock_cdn, client: TestClient) -> None:
    token, uid = _register(client)
    client.post("/api/v1/attendance/me", json={"activities": ["운동"]}, headers=_auth(token))
    res = client.post(
        "/api/v1/videos/confirm",
        json={"r2_key": f"videos/{uid}/ok.mp4", "duration_sec": 30, "tags": ["일상"]},
        headers=_auth(token),
    )
    assert res.status_code == 200
    today = client.get("/api/v1/attendance/me/today", headers=_auth(token)).json()["data"]
    assert today["has_proof"] and today["oranges_today"] == 2


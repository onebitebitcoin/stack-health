"""출석과 오렌지.

규칙 (2026-12-15 개편)
- 하루 한 번 출석한다. 날짜 경계는 timeframe.SERVICE_TZ(Asia/Seoul)다.
- 출석하면 오렌지 1개, 그날 영상·사진을 올려 출석에 게시물이 연결되면 1개 더 받는다.
  하루 최대 2개이고, 여러 번 올려도 늘지 않는다.
- 오렌지는 저장하지 않는다. 출석 행과 posts.attendance_id 에서 매번 계산한다.
  그래서 게시물을 지우면 그날의 인증 오렌지도 함께 빠진다.
- 출석의 한마디(memo)가 그날 인증 게시물의 설명(posts.caption)이다. 업로드 화면은 설명을 받지 않고,
  출석에서 한마디를 고치면 연결된 게시물의 설명도 같이 바뀐다. 쇼츠·공유 화면은 caption 을 그대로 읽는다.

주간 1,008개 배분(삭제된 services/harvest.py)을 대신한다.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone

from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.attendance import Attendance
from app.models.post import Post
from app.models.user import User
from app.models.video import Video
from app.services.post_visibility import PUBLIC
from app.services.timeframe import SERVICE_TZ, now_local

# 출석 활동의 단일 원본. 프론트 src/constants/activity.ts 와 순서까지 같아야 한다.
ACTIVITIES: tuple[str, ...] = ("독서", "운동", "공부", "일상", "비트코인")
# 업로드 카테고리(posts.tags[0]) → 출석 활동. 둘 다 같은 한글 원본을 쓴다.
DEFAULT_ACTIVITY = "일상"
MEMO_MAX_LEN = 300


class AttendanceError(ValueError):
    """사용자 입력이 출석 규칙에 맞지 않을 때."""


@dataclass(frozen=True)
class DayCount:
    day: date
    count: int
    mine: bool


@dataclass(frozen=True)
class DayRecord:
    user_id: int
    username: str
    avatar_url: str | None
    profile_color: str | None
    activities: list[str]
    memo: str | None
    has_proof: bool
    # 인증 탭(/videos)에서 열 수 있는 그날 인증 영상. 비공개뿐이면 None 이다(인증 탭에 나오지 않는다).
    proof_post_id: int | None
    is_me: bool


def today_local() -> date:
    return now_local().date()


def local_day(dt: datetime | None) -> date:
    """UTC 로 저장된 시각이 서비스 기준으로 며칠인지."""
    if dt is None:
        return today_local()
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(SERVICE_TZ).date()


def parse_activities(raw: str | None) -> list[str]:
    try:
        values = json.loads(raw or "[]")
    except (json.JSONDecodeError, TypeError):
        return []
    return [v for v in values if v in ACTIVITIES] if isinstance(values, list) else []


def normalize_activities(values: list[str]) -> list[str]:
    """중복을 빼고 ACTIVITIES 순서로 정렬한다. 모르는 값이나 빈 목록은 거부한다."""
    unknown = [v for v in values if v not in ACTIVITIES]
    if unknown:
        raise AttendanceError(f"알 수 없는 활동입니다: {', '.join(unknown)}")
    picked = [a for a in ACTIVITIES if a in set(values)]
    if not picked:
        raise AttendanceError("활동을 하나 이상 골라 주세요")
    return picked


def normalize_memo(memo: str | None) -> str | None:
    text = (memo or "").strip()
    if len(text) > MEMO_MAX_LEN:
        raise AttendanceError(f"메모는 {MEMO_MAX_LEN}자까지 쓸 수 있습니다")
    return text or None


def parse_tags(tags_raw: str | None) -> list:
    try:
        tags = json.loads(tags_raw or "[]")
    except (json.JSONDecodeError, TypeError):
        return []
    return tags if isinstance(tags, list) else []


def activity_from_tags(tags_raw: str | None) -> str:
    """업로드 카테고리를 출석 활동으로 옮긴다. 활동 목록에 없는 값은 일상으로 본다."""
    tags = parse_tags(tags_raw)
    first = tags[0] if tags else None
    return first if first in ACTIVITIES else DEFAULT_ACTIVITY


def find(db: Session, user_id: int, day: date) -> Attendance | None:
    return db.query(Attendance).filter(Attendance.user_id == user_id, Attendance.day == day).first()


def check_in(
    db: Session, user_id: int, activities: list[str], memo: str | None, day: date | None = None
) -> Attendance:
    """오늘 출석을 만들거나, 이미 했으면 활동과 메모만 바꾼다. 커밋은 호출한 쪽이 한다."""
    picked = normalize_activities(activities)
    note = normalize_memo(memo)
    target = day or today_local()
    row = find(db, user_id, target)
    if row is None:
        row = Attendance(user_id=user_id, day=target)
        db.add(row)
    row.activities = json.dumps(picked, ensure_ascii=False)
    row.memo = note
    db.flush()
    sync_captions(db, row)
    return row


def sync_captions(db: Session, row: Attendance) -> None:
    """출석 한마디를 그 출석에 연결된 게시물 설명으로 복사한다."""
    for post in db.query(Post).filter(Post.attendance_id == row.id).all():
        post.caption = row.memo
    db.flush()


def link_post(db: Session, post: Post) -> Attendance:
    """게시물을 그날 출석에 연결한다. 출석 전에 올렸으면 업로드 카테고리로 출석을 만든다.

    업로드 화면은 카테고리를 묻지 않으므로 태그가 비어 오면 출석에서 고른 활동을 태그로 쓴다.
    설명도 같다: 출석 한마디가 있으면 그것이 게시물 설명이 된다. 한마디가 비어 있고 게시물에
    설명이 실려 왔으면(예전 앱) 그 설명을 출석 한마디로 올린다.
    """
    day = local_day(post.created_at)
    row = find(db, post.user_id, day)
    if row is None:
        row = Attendance(
            user_id=post.user_id,
            day=day,
            activities=json.dumps([activity_from_tags(post.tags)], ensure_ascii=False),
            memo=normalize_memo((post.caption or "")[:MEMO_MAX_LEN]),
        )
        db.add(row)
        db.flush()
    post.attendance_id = row.id
    if row.memo:
        post.caption = row.memo
    elif post.caption and post.caption.strip():
        row.memo = normalize_memo(post.caption.strip()[:MEMO_MAX_LEN])
    if not parse_tags(post.tags):
        post.tags = row.activities
    db.flush()
    return row


def proof_ids(db: Session, attendance_ids: list[int], public_only: bool = False) -> set[int]:
    """게시물이 하나라도 연결된 출석 id. public_only 면 공개 게시물만 센다."""
    if not attendance_ids:
        return set()
    query = db.query(Post.attendance_id).filter(Post.attendance_id.in_(attendance_ids))
    if public_only:
        query = query.filter(Post.visibility == PUBLIC)
    return {row[0] for row in query.distinct().all()}


def feed_post_ids(db: Session, attendance_ids: list[int]) -> dict[int, int]:
    """출석 id → 인증 탭에 나오는 그날 첫 게시물 id. 피드와 같은 조건(공개 + 처리 완료 영상)으로 고른다."""
    if not attendance_ids:
        return {}
    rows = (
        db.query(Post.attendance_id, func.min(Post.id))
        .join(Video, Video.id == Post.video_id)
        .filter(Post.attendance_id.in_(attendance_ids), Post.visibility == PUBLIC, Video.status == "active")
        .group_by(Post.attendance_id)
        .all()
    )
    return {att_id: post_id for att_id, post_id in rows}


def orange_total(db: Session, user_id: int, start: date | None = None, end: date | None = None) -> int:
    """출석 일수 + 게시물이 연결된 출석 수. start/end 를 주면 그 기간(양 끝 포함)만 센다."""
    days_q = db.query(Attendance.id).filter(Attendance.user_id == user_id)
    if start is not None:
        days_q = days_q.filter(Attendance.day >= start)
    if end is not None:
        days_q = days_q.filter(Attendance.day <= end)
    ids = [row[0] for row in days_q.all()]
    return len(ids) + len(proof_ids(db, ids))


def week_oranges(db: Session, user_id: int, today: date | None = None) -> int:
    """이번 주(일~오늘) 받은 오렌지. 프로필 나무의 열매 수로 쓴다. 출석 달력과 같이 일요일에 주가 시작한다."""
    base = today or today_local()
    days_since_sunday = (base.weekday() + 1) % 7  # weekday(): 월=0 … 일=6
    return orange_total(db, user_id, base - timedelta(days=days_since_sunday), base)


def month_bounds(year: int, month: int) -> tuple[date, date]:
    first = date(year, month, 1)
    nxt = date(year + (month // 12), month % 12 + 1, 1)
    return first, nxt - timedelta(days=1)


def month_calendar(db: Session, year: int, month: int, viewer_id: int | None) -> list[DayCount]:
    first, last = month_bounds(year, month)
    counts = dict(
        db.query(Attendance.day, func.count(Attendance.id))
        .join(User, User.id == Attendance.user_id)
        .filter(Attendance.day >= first, Attendance.day <= last, User.is_banned.is_(False))
        .group_by(Attendance.day)
        .all()
    )
    mine: set[date] = set()
    if viewer_id is not None:
        mine = {
            row[0]
            for row in db.query(Attendance.day)
            .filter(Attendance.user_id == viewer_id, Attendance.day >= first, Attendance.day <= last)
            .all()
        }
    return [DayCount(day=d, count=c, mine=d in mine) for d, c in sorted(counts.items())]


def day_records(
    db: Session, day: date, viewer_id: int | None, limit: int, offset: int
) -> tuple[list[DayRecord], int]:
    """그날 출석한 사람들. 보는 사람 본인을 맨 위에 두고 나머지는 최근 출석 순이다."""
    base = (
        db.query(Attendance, User)
        .join(User, User.id == Attendance.user_id)
        .filter(Attendance.day == day, User.is_banned.is_(False))
    )
    total = base.count()
    me_first = (Attendance.user_id == (viewer_id or -1)).desc()
    rows = base.order_by(me_first, Attendance.created_at.desc(), Attendance.id.desc()).offset(offset).limit(limit).all()

    ids = [att.id for att, _ in rows]
    any_proof = proof_ids(db, ids)
    public_proof = proof_ids(db, ids, public_only=True)
    feed_posts = feed_post_ids(db, ids)
    records = []
    for att, user in rows:
        is_me = att.user_id == viewer_id
        records.append(
            DayRecord(
                user_id=user.id,
                username=user.username,
                avatar_url=user.avatar_url,
                profile_color=(user.app_settings or {}).get("profile_color"),
                activities=parse_activities(att.activities),
                memo=att.memo,
                # 비공개 게시물은 본인에게만 인증으로 보인다.
                has_proof=att.id in (any_proof if is_me else public_proof),
                proof_post_id=feed_posts.get(att.id),
                is_me=is_me,
            )
        )
    return records, total

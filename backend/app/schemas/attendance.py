from __future__ import annotations

from datetime import date

from pydantic import BaseModel, Field


class CheckInRequest(BaseModel):
    activities: list[str] = Field(..., max_length=10)
    memo: str | None = None


class TodaySchema(BaseModel):
    day: date
    checked_in: bool
    activities: list[str]
    memo: str | None
    has_proof: bool
    # 오늘 받은 오렌지: 출석 1 + 인증 1, 최대 2
    oranges_today: int
    orange_total: int
    # 이번 주(월~오늘) 받은 오렌지 — 프로필 나무 열매
    week_oranges: int


class CalendarDaySchema(BaseModel):
    day: date
    count: int
    mine: bool


class DayRecordSchema(BaseModel):
    user_id: int
    username: str
    avatar_url: str | None
    profile_color: str | None
    activities: list[str]
    memo: str | None
    has_proof: bool
    proof_post_id: int | None
    is_me: bool

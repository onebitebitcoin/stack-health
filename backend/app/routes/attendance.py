from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.routes.auth import get_active_user, get_optional_user
from app.schemas.attendance import (
    CalendarDaySchema,
    CheckInRequest,
    DayRecordSchema,
    TodaySchema,
)
from app.services import attendance as svc
from app.services.error_codes import (
    E_ATTENDANCE_INVALID,
    E_ATTENDANCE_INVALID_DATE,
    api_error,
)

router = APIRouter(prefix="/api/v1/attendance", tags=["attendance"])

DAY_PAGE_MAX = 50


def _today(db: Session, user: User) -> TodaySchema:
    day = svc.today_local()
    row = svc.find(db, user.id, day)
    has_proof = bool(row) and row.id in svc.proof_ids(db, [row.id])
    return TodaySchema(
        day=day,
        checked_in=row is not None,
        activities=svc.parse_activities(row.activities) if row else [],
        memo=row.memo if row else None,
        has_proof=has_proof,
        oranges_today=(1 if row else 0) + (1 if has_proof else 0),
        streak=svc.streak(db, user.id, day),
        orange_total=svc.orange_total(db, user.id),
        week_oranges=svc.week_oranges(db, user.id, day),
    )


def _parse_month(month: str | None) -> tuple[int, int]:
    if month is None:
        today = svc.today_local()
        return today.year, today.month
    try:
        year_s, mon_s = month.split("-")
        year, mon = int(year_s), int(mon_s)
        date(year, mon, 1)
    except ValueError:
        raise api_error(400, E_ATTENDANCE_INVALID_DATE, "month는 YYYY-MM 형식이어야 합니다")
    return year, mon


@router.get("/me/today")
def get_my_today(current_user: User = Depends(get_active_user), db: Session = Depends(get_db)) -> dict:
    return {"data": _today(db, current_user)}


@router.post("/me")
def check_in(
    req: CheckInRequest,
    current_user: User = Depends(get_active_user),
    db: Session = Depends(get_db),
) -> dict:
    try:
        svc.check_in(db, current_user.id, req.activities, req.memo)
    except svc.AttendanceError as exc:
        raise api_error(422, E_ATTENDANCE_INVALID, str(exc))
    db.commit()
    return {"data": _today(db, current_user)}


@router.get("/calendar")
def get_calendar(
    month: str | None = None,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict:
    year, mon = _parse_month(month)
    days = svc.month_calendar(db, year, mon, current_user.id if current_user else None)
    return {
        "data": {
            "month": f"{year:04d}-{mon:02d}",
            "today": svc.today_local(),
            "days": [CalendarDaySchema(day=d.day, count=d.count, mine=d.mine) for d in days],
        }
    }


@router.get("/days/{day}")
def get_day(
    day: str,
    limit: int = 20,
    offset: int = 0,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
) -> dict:
    try:
        target = date.fromisoformat(day)
    except ValueError:
        raise api_error(400, E_ATTENDANCE_INVALID_DATE, "day는 YYYY-MM-DD 형식이어야 합니다")
    limit = max(1, min(limit, DAY_PAGE_MAX))
    offset = max(0, offset)
    records, total = svc.day_records(db, target, current_user.id if current_user else None, limit, offset)
    return {
        "data": {
            "day": target,
            "total": total,
            "records": [DayRecordSchema(**r.__dict__) for r in records],
            "next_offset": offset + len(records) if offset + len(records) < total else None,
        }
    }

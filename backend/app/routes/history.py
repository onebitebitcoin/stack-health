from calendar import monthrange
from collections import defaultdict
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.post import Post
from app.models.video import Video
from app.models.user import User
from app.routes.auth import get_current_user as get_required_user
from app.services.timeframe import SERVICE_TZ, now_local, to_local_date

router = APIRouter(prefix="/api/v1/history", tags=["history"])


@router.get("")
def get_history(
    year: Optional[int] = None,
    month: Optional[int] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_required_user),
) -> dict:
    today = now_local()

    if year is None:
        year = today.year
    if month is None:
        month = today.month

    last_day = monthrange(year, month)[1]

    # 서비스 기준 시간대의 월 경계를 UTC로 바꿔 조회한다 (created_at 이 UTC 저장이라).
    month_start_local = datetime(year, month, 1, 0, 0, 0, tzinfo=SERVICE_TZ)
    month_end_local = datetime(year, month, last_day, 23, 59, 59, tzinfo=SERVICE_TZ)
    month_start_utc = month_start_local.astimezone(timezone.utc)
    month_end_utc = month_end_local.astimezone(timezone.utc)

    posts = (
        db.query(Post)
        .join(Post.video)
        .filter(
            Post.user_id == current_user.id,
            Video.status == "active",
            Post.created_at >= month_start_utc,
            Post.created_at <= month_end_utc,
        )
        .order_by(Post.created_at.asc())
        .all()
    )

    workout_days: dict[str, list[dict]] = defaultdict(list)
    for post in posts:
        date_str = to_local_date(post.created_at)
        pd = datetime.strptime(date_str, "%Y-%m-%d")
        if pd.year == year and pd.month == month:
            workout_days[date_str].append(
                {
                    "id": post.id,
                    "cdn_url": post.video.cdn_url,
                    "thumbnail_url": post.thumbnail_url,
                    "like_count": post.like_count,
                    "view_count": post.view_count,
                    "caption": post.caption,
                }
            )

    return {
        "data": {
            "year": year,
            "month": month,
            "total_days": len(workout_days),
            "workout_days": dict(workout_days),
        }
    }

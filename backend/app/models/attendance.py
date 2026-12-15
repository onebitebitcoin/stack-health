from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import Date, DateTime, ForeignKey, Integer, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class Attendance(Base):
    """하루 한 번의 출석. 날짜는 서비스 시간대(Asia/Seoul) 기준이다.

    오렌지는 저장하지 않고 이 테이블에서 계산한다: 출석한 날 1개, 그날 이 출석에
    연결된 게시물(posts.attendance_id)이 하나라도 있으면 1개 더.
    """

    __tablename__ = "attendances"
    __table_args__ = (UniqueConstraint("user_id", "day", name="uq_attendance_user_day"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    day: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    # JSON 배열 문자열. 값은 services.attendance.ACTIVITIES 중 하나 이상.
    activities: Mapped[str] = mapped_column(Text, nullable=False, default="[]")
    memo: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False
    )

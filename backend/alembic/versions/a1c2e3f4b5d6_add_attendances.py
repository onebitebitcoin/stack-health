"""attendances: 하루 한 번 출석 + posts.attendance_id, 지난 게시물로 출석 백필

expand 전용 마이그레이션이다(새 테이블, nullable 컬럼, 데이터 채움). 구 코드가 봐도 안전하다.
구 코드는 attendance_id 없이 게시물을 넣으므로, 배포 창에 올라온 게시물은 NULL 로 남는다.
다시 돌려도 같은 결과가 나오도록 백필은 비어 있는 것만 채운다.

백필 규칙 (기존 오렌지 재계산)
- 게시물을 (작성자, 한국 날짜)로 묶어 출석 1행을 만든다 → 출석 오렌지 1
- 그날 게시물을 모두 그 출석에 연결한다 → 인증 오렌지 1
- 활동은 그날 첫 게시물의 카테고리(tags[0]: 비트코인/일상), 메모는 그 캡션 앞 300자

Revision ID: a1c2e3f4b5d6
Revises: e4dd30e24ad7
Create Date: 2026-12-15 13:30:00.000000

"""
import json
from datetime import datetime, timezone
from typing import Sequence, Union
from zoneinfo import ZoneInfo

import sqlalchemy as sa
from alembic import op

revision: str = 'a1c2e3f4b5d6'
down_revision: Union[str, None] = 'e4dd30e24ad7'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

SERVICE_TZ = ZoneInfo("Asia/Seoul")
ACTIVITIES = ("독서", "운동", "공부", "일상", "비트코인")
MEMO_MAX_LEN = 300


def _activity(tags_raw):
    try:
        tags = json.loads(tags_raw or "[]")
    except (ValueError, TypeError):
        tags = []
    first = tags[0] if isinstance(tags, list) and tags else None
    return first if first in ACTIVITIES else "일상"


def _local_day(value):
    if isinstance(value, str):
        value = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if value.tzinfo is None:
        value = value.replace(tzinfo=timezone.utc)
    return value.astimezone(SERVICE_TZ).date()


def _backfill(conn) -> None:
    posts = conn.execute(
        sa.text(
            "SELECT id, user_id, created_at, tags, caption FROM posts "
            "WHERE attendance_id IS NULL ORDER BY created_at, id"
        )
    ).fetchall()
    attendances = sa.table(
        'attendances',
        sa.column('id', sa.Integer),
        sa.column('user_id', sa.Integer),
        sa.column('day', sa.Date),
        sa.column('activities', sa.Text),
        sa.column('memo', sa.Text),
    )
    cache: dict[tuple[int, object], int] = {}
    for post_id, user_id, created_at, tags, caption in posts:
        key = (user_id, _local_day(created_at))
        att_id = cache.get(key)
        if att_id is None:
            att_id = conn.execute(
                sa.text("SELECT id FROM attendances WHERE user_id = :u AND day = :d"),
                {"u": user_id, "d": key[1]},
            ).scalar()
        if att_id is None:
            memo = (caption or "").strip()[:MEMO_MAX_LEN] or None
            conn.execute(
                attendances.insert().values(
                    user_id=user_id,
                    day=key[1],
                    activities=json.dumps([_activity(tags)], ensure_ascii=False),
                    memo=memo,
                )
            )
            att_id = conn.execute(
                sa.text("SELECT id FROM attendances WHERE user_id = :u AND day = :d"),
                {"u": user_id, "d": key[1]},
            ).scalar()
        cache[key] = att_id
        conn.execute(
            sa.text("UPDATE posts SET attendance_id = :a WHERE id = :p"),
            {"a": att_id, "p": post_id},
        )


def upgrade() -> None:
    op.create_table(
        'attendances',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('user_id', sa.Integer(), nullable=False),
        sa.Column('day', sa.Date(), nullable=False),
        sa.Column('activities', sa.Text(), nullable=False, server_default='[]'),
        sa.Column('memo', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['user_id'], ['users.id']),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('user_id', 'day', name='uq_attendance_user_day'),
    )
    op.create_index('ix_attendances_user_id', 'attendances', ['user_id'])
    op.create_index('ix_attendances_day', 'attendances', ['day'])

    with op.batch_alter_table('posts', schema=None) as batch_op:
        batch_op.add_column(sa.Column('attendance_id', sa.Integer(), nullable=True))
        batch_op.create_index('ix_posts_attendance_id', ['attendance_id'])
        batch_op.create_foreign_key(
            'fk_posts_attendance_id', 'attendances', ['attendance_id'], ['id'], ondelete='SET NULL'
        )

    _backfill(op.get_bind())


def downgrade() -> None:
    with op.batch_alter_table('posts', schema=None) as batch_op:
        batch_op.drop_constraint('fk_posts_attendance_id', type_='foreignkey')
        batch_op.drop_index('ix_posts_attendance_id')
        batch_op.drop_column('attendance_id')
    op.drop_index('ix_attendances_day', table_name='attendances')
    op.drop_index('ix_attendances_user_id', table_name='attendances')
    op.drop_table('attendances')

"""남은 빈 게시물 설명을 그날 출석 한마디로 채운다 (데이터만)

c3e8a1f9d205 는 빈 칸을 한 번씩만 채웠다. 같은 날 게시물이 여럿인 출석은 그때 한 게시물의
설명이 한마디로 올라갔고, 설명이 비어 있던 나머지 게시물은 그대로 남았다. 그 게시물들에
그날 한마디를 넣는다. 이미 설명이 있는 게시물은 건드리지 않는다.

downgrade 는 하지 않는다: 원래 비어 있던 칸을 구분할 수 없다(필요하면 배포 전 백업에서 복구한다).

Revision ID: d4f1b2c7e906
Revises: c3e8a1f9d205
Create Date: 2026-12-17 21:00:00.000000

"""
from collections.abc import Sequence

from alembic import op

revision: str = "d4f1b2c7e906"
down_revision: str | None = "c3e8a1f9d205"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        UPDATE posts
        SET caption = (SELECT a.memo FROM attendances a WHERE a.id = posts.attendance_id)
        WHERE trim(coalesce(caption, '')) = ''
          AND attendance_id IN (
            SELECT id FROM attendances WHERE trim(coalesce(memo, '')) <> ''
          )
        """
    )


def downgrade() -> None:
    pass

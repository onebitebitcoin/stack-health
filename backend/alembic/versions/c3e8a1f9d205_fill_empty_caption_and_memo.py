"""출석 한마디와 게시물 설명 중 빈 쪽을 다른 쪽으로 채운다 (expand, 데이터만)

v0.43.0 부터 출석 한마디(attendances.memo)가 그날 인증 게시물의 설명(posts.caption)이다.
그 전에 올라간 게시물은 둘이 따로 입력돼, 한쪽만 비어 있는 경우가 있다. 빈 쪽만 채우고
이미 글이 있는 쪽은 건드리지 않는다.

1. 한마디가 있고 설명이 비어 있는 게시물 → 설명에 한마디를 넣는다.
2. 한마디가 비어 있고 설명이 있는 게시물이 연결된 출석 → 한마디에 그 설명을 넣는다.
   게시물이 여럿이면 가장 먼저 올린 것(id 가 가장 작은 것)을 쓰고, 300자(MEMO_MAX_LEN)에서 자른다.

1을 먼저 돌린다. 2에서 채운 한마디로 다른 게시물의 빈 설명까지 채우지 않기 위해서다.
downgrade 는 하지 않는다: 원래 비어 있던 칸을 구분할 수 없다(필요하면 배포 전 백업에서 복구한다).

Revision ID: c3e8a1f9d205
Revises: b7d2c9e1f304
Create Date: 2026-12-17 20:00:00.000000

"""
from typing import Sequence, Union

from alembic import op

revision: str = "c3e8a1f9d205"
down_revision: Union[str, None] = "b7d2c9e1f304"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

MEMO_MAX_LEN = 300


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
    op.execute(
        f"""
        UPDATE attendances
        SET memo = (
            SELECT substr(trim(p.caption), 1, {MEMO_MAX_LEN})
            FROM posts p
            WHERE p.attendance_id = attendances.id AND trim(coalesce(p.caption, '')) <> ''
            ORDER BY p.id
            LIMIT 1
        )
        WHERE trim(coalesce(memo, '')) = ''
          AND EXISTS (
            SELECT 1 FROM posts p
            WHERE p.attendance_id = attendances.id AND trim(coalesce(p.caption, '')) <> ''
          )
        """
    )


def downgrade() -> None:
    pass

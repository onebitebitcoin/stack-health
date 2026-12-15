"""챌린지·수확 테이블과 posts.challenge_id 를 지운다 (contract)

2026-12-15 에 챌린지 화면·API 와 주간 수확·배분을 없앴고(v0.41.0), 배포 창에서 구 코드가
깨지지 않도록 테이블만 남겨 두었다. v0.41.0 이 운영에 올라가 더 이상 이 테이블들을 읽는
코드가 없으므로 지운다.

구 슬롯(v0.41.0)의 Post 모델은 아직 challenge_id 를 매핑하므로, 이 마이그레이션은 구 슬롯이
종료된 뒤에 돌아야 한다 — backend/alembic/EXPAND_TARGET 이 바로 앞 리비전을 가리킨다.

downgrade 는 구조만 되살린다(데이터는 배포 전 백업에서 복구한다).

Revision ID: b7d2c9e1f304
Revises: a1c2e3f4b5d6
Create Date: 2026-12-16 08:00:00.000000

"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = 'b7d2c9e1f304'
down_revision: Union[str, None] = 'a1c2e3f4b5d6'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('posts', schema=None) as batch_op:
        batch_op.drop_constraint('fk_posts_challenge_id', type_='foreignkey')
        batch_op.drop_index('ix_posts_challenge_id')
        batch_op.drop_column('challenge_id')

    op.drop_table('challenge_participations')
    op.drop_table('challenges')
    op.drop_table('harvest_allocations')
    op.drop_table('harvest_rounds')
    op.drop_table('harvest_settings')


def downgrade() -> None:
    op.create_table(
        'harvest_settings',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('collect_enabled', sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column('updated_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_table(
        'harvest_rounds',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('start_date', sa.Date(), nullable=False),
        sa.Column('end_date', sa.Date(), nullable=False),
        sa.Column('total_oranges', sa.Integer(), nullable=False),
        sa.Column('seed', sa.Integer(), nullable=False),
        sa.Column('status', sa.String(), nullable=False),
        sa.Column('paid_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('btc_paid_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint('start_date', 'end_date', name='uq_harvest_round_range'),
    )
    op.create_table(
        'harvest_allocations',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('round_id', sa.Integer(), sa.ForeignKey('harvest_rounds.id', ondelete='CASCADE'), nullable=False, index=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True),
        sa.Column('uploads', sa.Integer(), nullable=False),
        sa.Column('comments', sa.Integer(), nullable=False),
        sa.Column('score', sa.Float(), nullable=False),
        sa.Column('oranges', sa.Integer(), nullable=False),
        sa.Column('collected_at', sa.DateTime(timezone=True), nullable=True),
        sa.UniqueConstraint('round_id', 'user_id', name='uq_harvest_allocation_round_user'),
    )
    op.create_table(
        'challenges',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('title', sa.String(100), nullable=False),
        sa.Column('description', sa.Text(), nullable=False),
        sa.Column('reward_title', sa.String(80), nullable=False),
        sa.Column('condition_value', sa.Integer(), nullable=False),
        sa.Column('goal_description', sa.String(200), nullable=True),
        sa.Column('recruit_start', sa.DateTime(timezone=True), nullable=True),
        sa.Column('recruit_end', sa.DateTime(timezone=True), nullable=True),
        sa.Column('max_participants', sa.Integer(), nullable=True),
        sa.Column('start_date', sa.DateTime(timezone=True), nullable=False),
        sa.Column('end_date', sa.DateTime(timezone=True), nullable=False),
        sa.Column('categories', sa.JSON(), nullable=False, server_default='[]'),
        sa.Column('is_active', sa.Boolean(), nullable=True),
        sa.Column('creator_id', sa.Integer(), sa.ForeignKey('users.id'), nullable=True),
        sa.Column('image_url', sa.String(500), nullable=True),
        sa.Column('image_thumb_url', sa.String(500), nullable=True),
        sa.Column('bitcoin_reward_sats', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_table(
        'challenge_participations',
        sa.Column('id', sa.Integer(), primary_key=True),
        sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id'), nullable=False, index=True),
        sa.Column('challenge_id', sa.Integer(), sa.ForeignKey('challenges.id'), nullable=False),
        sa.Column('upload_count', sa.Integer(), nullable=True),
        sa.Column('completed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('joined_at', sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    with op.batch_alter_table('posts', schema=None) as batch_op:
        batch_op.add_column(sa.Column('challenge_id', sa.Integer(), nullable=True))
        batch_op.create_index('ix_posts_challenge_id', ['challenge_id'])
        batch_op.create_foreign_key('fk_posts_challenge_id', 'challenges', ['challenge_id'], ['id'])

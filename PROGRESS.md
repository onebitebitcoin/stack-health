# 구현 진행 상황

계획: /Users/nsw/.claude/plans/squishy-booping-creek-of-af644910-a83e-40e1-b649-286169ffa0ac.md
브랜치: feat/attendance-home (push 금지 — dev/운영이 같은 코드를 공유)

## 완료된 Phase
- [x] Phase 1: 백엔드 출석 도메인 (모델·마이그레이션 백필·서비스·API·피드 필터·테스트) — 커밋은 git log 참조
  - 설계 변경: proof_post_id 대신 posts.attendance_id (게시물 삭제 시 재연결 불필요)
  - 주의: 기존 alembic 체인은 SQLite에서 처음부터 돌지 않는다(ALTER COLUMN TYPE). Phase 4는 create_all + stamp 로 시작
- [x] Phase 2: 백엔드 수확·배분 제거 (harvest_* 테이블·모델은 남김, DROP 은 다음 배포 contract)
- [x] Phase 3: 프론트엔드 출석 홈(/)·인증 영상(/videos, 활동 필터)·하단 메뉴·오렌지 카드, 수확 UI 제거
- [x] Phase 4: 운영 데이터 로컬 복사 + Tailscale 미리보기 (http://100.76.163.73:47813)
  - 스냅숏: output/prod-snapshot-20261215 (사용자·영상·게시물·팔로우 전체, 댓글·좋아요·알림 12월), 이전 DB 는 output/dev.db.bak-20261215
  - 백필 결과: 출석 950행 = (작성자, 한국 날짜) 950쌍, 108명 전원 오렌지 = 업로드 일수 × 2, 12월 달력 인원 일치
- [x] 추가 요청: 챌린지 기능 제거 (테이블은 다음 배포 contract 에서 DROP), 로컬 미리보기 자동 관리자 로그인
## 다음 배포 때 할 일
- contract 마이그레이션: harvest_*, challenges, challenge_participations, posts.challenge_id DROP


# 구현 진행 상황

계획: /Users/nsw/.claude/plans/squishy-booping-creek-of-af644910-a83e-40e1-b649-286169ffa0ac.md
브랜치: feat/attendance-home (push 금지 — dev/운영이 같은 코드를 공유)

## 완료된 Phase
- [x] Phase 1: 백엔드 출석 도메인 (모델·마이그레이션 백필·서비스·API·피드 필터·테스트) — 커밋은 git log 참조
  - 설계 변경: proof_post_id 대신 posts.attendance_id (게시물 삭제 시 재연결 불필요)
  - 주의: 기존 alembic 체인은 SQLite에서 처음부터 돌지 않는다(ALTER COLUMN TYPE). Phase 4는 create_all + stamp 로 시작
- [x] Phase 2: 백엔드 수확·배분 제거 (harvest_* 테이블·모델은 남김, DROP 은 다음 배포 contract)
- [x] Phase 3: 프론트엔드 출석 홈(/)·인증 영상(/videos, 활동 필터)·하단 메뉴·오렌지 카드, 수확 UI 제거
## 현재 진행 중
- [ ] Phase 4: 운영 데이터 로컬 복사 + Tailscale 미리보기 (http://100.76.163.73:47813)

- Phase 4 추가 요청: 로컬 미리보기는 로그인 없이 항상 admin 으로 들어간다 (SQLite + 개발 환경변수일 때만)

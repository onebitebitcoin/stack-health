# 프로젝트 탐색 인덱스 (PROJECT INDEX)

> **목적**: 파일 탐색 전에 이 문서를 먼저 읽고 정확한 위치로 바로 이동한다. 불필요한 `ls`/`grep`/디렉토리 순회를 줄여 토큰을 절약한다.
> **갱신 규칙**: 디렉토리/파일 구조가 바뀌면 이 문서도 함께 갱신한다.
> 아키텍처 상세는 `docs/ARCHITECTURE.md` 참조.

## 한눈에 보기

```
bitcoiners/
├── backend/    FastAPI API 서버 (Python + SQLAlchemy + Alembic)
├── frontend/   React SPA (Vite + TailwindCSS + Zustand + TanStack Query)
├── worker/     Redis 큐 기반 ffmpeg 비디오 처리 워커 (별도 systemd 서비스)
├── mobile/     Flutter WebView 래퍼 앱 (Android/iOS)
├── scripts/    설치/개발/테스트/배포 스크립트
├── docs/       비전·스펙·아키텍처 문서
└── meetings/   multi-agent 토론 회의록 (meetings/INDEX.md)
```

## 작업 유형 → 봐야 할 파일

| 하려는 작업 | 먼저 볼 파일 |
|---|---|
| API 엔드포인트 추가/수정 | `backend/app/routes/<도메인>.py` + `backend/app/schemas/` + `backend/tests/test_<도메인>.py` |
| DB 스키마 변경 | `backend/app/models/<도메인>.py` → `backend/alembic/` 마이그레이션 |
| 인증 (JWT/Google/Lightning) | `backend/app/services/auth.py`, `google_oauth.py`, `lnauth.py` + `backend/app/routes/auth.py` |
| 영상 업로드/스토리지 | `backend/app/routes/videos.py` + `backend/app/services/r2.py` (Cloudflare R2) |
| 영상 인코딩/병합/자막 처리 | `worker/tasks/full_pipeline.py`(단일), `full_pipeline_multi.py`(다중 미디어), `compose.py`(영상+이미지 concat), `merge.py`, `subtitle_extract.py` + `backend/app/services/job_queue.py` (Redis 큐 enqueue) |
| 영상 필터 (카툰·연필 스케치·오렌지 카툰·모네·흑백 카툰) | `backend/app/services/cartoon.py`(카툰 렌더러 + 공용 영상 변환 `filter_video`·`frame_renderer` — orange_cartoon용 영상 단위 밝기 기준 `_sample_video_tone_range`도 여기 있다) + `backend/app/services/sketch.py`(연필 스케치 렌더러 — 문턱값 없이 윤곽 세기를 연필 농도로 옮겨 깜빡임이 적다. 오렌지·흑백 카툰이 쓰는 윤곽선 `_line_mask`·휘도 `_reference_gray`·종이 결도 여기 있다) + `backend/app/services/orange_cartoon.py`(오렌지·먹 2색 리노컷 렌더러, `sample_tone_range` — 영상 전체 샘플로 밝기 기준을 한 번만 계산해 구간 병렬에서도 톤이 일정하다) + `backend/app/services/monet.py`(모네 인상주의 유화 렌더러 — 색 연산은 짧은 변 360px 작업 해상도에서 끝내고 원본 해상도에서는 캔버스 결만 곱해 기존 필터보다 빠르다) + `backend/app/services/mono_cartoon.py`(흑백 카툰 렌더러 — 오렌지 카툰과 같은 영상 단위 밝기 기준 위에 흰색·회색 2단계·먹 톤과 먹 윤곽선을 찍는다) + `POST /videos/filter-preview`(1프레임 미리보기, `video_filter=cartoon|sketch|orange_cartoon|monet|mono_cartoon`) + `worker/tasks/full_pipeline_multi.py`(`_apply_video_filter`) + `frontend/src/pages/upload/StepMedia.tsx`(효과 선택 드롭다운 UI) + `frontend/src/utils/videoFilter.ts`(옵션 목록·타입·배지 — `''`·`cartoon`·`sketch`·`orange_cartoon`·`monet`·`mono_cartoon`, 모네에는 "자연 배경 추천" 배지). 운동열(`heat`/`cartoon_heat`)·발자국(`footsteps`) 필터와 mediapipe 의존성은 v0.24.0 에서 제거됐다 |
| 다중 미디어 업로드 (영상≤1+이미지≤5) | `frontend/src/pages/upload/StepMedia.tsx`(영상·사진만 고르고 바로 올리는 한 단계. 설명 글은 출석 한마디가 대신한다 — `services/attendance.py`의 `link_post`·`sync_captions`. 자막 단계와 카테고리 선택은 2026-12-16, 설명 단계는 2026-12-17 제거) → `POST /videos/upload-multi` → `worker/tasks/full_pipeline_multi.py` (`docs/PLAN-2026-06-29-upload-multi-media.md`) |
| 자막 (Whisper 환각 필터 등) | `backend/app/services/subtitles.py` + `worker/tasks/subtitle.py` |
| 프론트 페이지 수정 | `frontend/src/pages/<페이지>.tsx` (라우팅: `frontend/src/App.tsx`) |
| 업로드 플로우 (UI) | `frontend/src/pages/upload/StepMedia.tsx` + `UploadPage.tsx` |
| API 클라이언트/타입 | `frontend/src/api/client.ts`, `types.ts`, `errors.ts` |
| 전역 상태 (auth/theme/ui) | `frontend/src/store/auth.ts`, `theme.ts`, `ui.ts` (Zustand) |
| 번역/문구 수정 (i18n) | `frontend/src/i18n/index.ts`(초기화·언어 감지) + `frontend/src/i18n/locales/{ko,en}/*.json`(네임스페이스 10개: common/auth/feed/upload/profile/admin/errors/notification/survey/attendance) — ko/en 키 집합이 반드시 일치해야 함 |
| 어드민 기능 | `backend/app/routes/admin.py` + `frontend/src/pages/AdminPage.tsx` + `backend/tests/test_admin.py` |
| 챌린지 (제거됨) | 2026-12-15 화면·API·업로드 연결을 지웠다. 테이블(`challenges`·`challenge_participations`)과 `posts.challenge_id` 컬럼은 v0.42.0 의 contract 마이그레이션 `b7d2c9e1f304` 에서 지웠다(수확 `harvest_*` 테이블도 함께). 예전 `/challenges` 링크는 `/` 로 보낸다(`App.tsx`) |
| 게시물 글 수정 | `PATCH /videos/posts/{id}` (`backend/app/routes/videos.py`, `PostUpdateRequest`) + `frontend/src/pages/PostEditPage.tsx` (`/posts/:id/edit`) |
| 게시물 공개 범위 (공개/비공개) | `posts.visibility` 컬럼 + `backend/app/services/post_visibility.py`(판정 단일 원본) + `backend/app/routes/{feed,users,comments,videos}.py` 필터 + `backend/app/main.py`(비공개는 OG 태그를 만들지 않는다) + 선택 UI `frontend/src/pages/upload/VisibilityPicker.tsx`(업로드·수정 화면 공용), 사후 전환 `frontend/src/pages/{ProfilePage,PostEditPage}.tsx` + `backend/tests/test_post_visibility.py`. **비공개는 챌린지 개설자의 검증 화면(`GET /challenges/{id}/videos`)과 내 기록(출석 달력의 내 영상 썸네일·오렌지 나무·`/users/me/stats`)에서는 빠지지 않는다** — 의도된 예외이니 필터를 추가하지 마라 |
| 피드·공개 프로필 정렬 순서 | `posts.published_at`(공개된 시각) + `post_visibility.publish_order_key()`(정렬식 단일 원본, `COALESCE(published_at, created_at)`). **업로드 시각(`created_at`)으로 정렬하지 마라** — 비공개로 올려 둔 영상을 나중에 공개하면 과거 업로드 위치에 묻힌다. `published_at` 은 처음 공개되는 순간 한 번만 적고 이후 바꾸지 않는다(공개·비공개를 반복해 피드 상단을 다시 차지하는 것을 막는다). 피드 커서는 post_id 를 그대로 쓰되 `(공개 시각, id)` 복합 키로 이어 붙인다 — `backend/app/routes/feed.py` |
| 팔로우 | `backend/app/models/follow.py` + `app/routes/users.py`(follow/followers/following) + `frontend/src/pages/{UserProfilePage,FollowListPage}.tsx` |
| 알림 (인앱) | `backend/app/models/notification.py` + `app/services/notification.py` + `app/routes/notifications.py` + `frontend/src/pages/NotificationsPage.tsx`(`/notifications`) + `frontend/src/hooks/useUnreadNotifications.ts` |
| 친구 초대 (referral) | `backend/app/services/referral.py` + `users.referral_code/referred_by_id` + `GET /users/me/referral` + `frontend/src/pages/InvitePage.tsx` (`/invite`), `?ref=` 캡처는 `App.tsx` |
| 출석·오렌지 | 하루 한 번 출석(활동 5개) + 같은 날 영상·사진 인증, 오렌지는 저장하지 않고 계산(출석 1 + 인증 1) — `backend/app/{models,services,routes,schemas}/attendance.py` + `posts.attendance_id` + 마이그레이션 `a1c2e3f4b5d6`(지난 게시물로 출석 백필) + `frontend/src/pages/attendance/`(달력 칸에 `/history` 의 내 인증 영상 썸네일을 깐다: `useMyMonthVideos.ts`) + `frontend/src/constants/activity.ts`(활동 목록, 백엔드 `ACTIVITIES` 와 같은 순서). 날짜별 출석 목록에서 인증 영상이 있는 사람을 누르면 `/videos?post=<id>` 로 가고, 피드 API 의 `start` 파라미터로 그 영상부터 보여 준다(`proof_post_id` 는 공개 + 처리 완료 영상만). 규칙과 바꾼 이유는 `docs/orange-tree.md` |
| BTC 시세 | `backend/app/services/btc_price.py`(CoinGecko 시세·Redis 캐시) + `posts.btc_price_krw`(기록 시점 가격 박제, 업로드 시 저장만 하고 현재 화면에서는 쓰지 않음) |
| 설문 기능 | `backend/app/{models,schemas,routes}/survey.py` + `frontend/src/pages/SurveyPage.tsx` + `AdminSurveys*.tsx` |
| 배포/인프라 | `scripts/deploy.sh` + `Dockerfile` + `CLAUDE.md`(blue-green 주의사항) |
| 도메인 전환 (서버 도메인 변경) | `docs/DOMAIN-CUTOVER.md` — DNS·인증서·nginx server_name·Google OAuth redirect_uri 재등록 순서와 각 단계 롤백 절차 |
| **라이트닝 로그인이 안 된다 / 계정이 새로 생긴다** | `docs/LNURL-DOMAIN-MIGRATION.md` — LNURL-auth 신원은 도메인에서 파생된다(LUD-04). `LNURL_BASE_URL` 은 서비스 도메인과 분리해 고정한다. `backend/app/{config.py,services/lnauth.py}` |
| **운영 배포 (v0.20.0 Orange Story)** | `docs/DEPLOY-NOTES-orange-story.md` — 배포 전 필독. 파괴적 마이그레이션(`reward_points` DROP)의 blue-green 창, 도메인 순서, 병행 운영 구성, 배포 후 확인 |
| 워커 배포 | `stack-health-worker@{1,2}.service`(systemd --user, host 전용 파일) + `scripts/deploy.sh` — 인스턴스 수는 `worker/.env`의 `WORKER_INSTANCES`. 워커 전용 배포 스크립트는 없다. 상세: `CLAUDE.md`(워커 멀티 인스턴스 주의사항) |
| 에러 코드 | `ERR_CODE.md` + `backend/app/services/error_codes.py` |
| 환경변수 | `.env.example` + `backend/ENV_VARS.md` |

## Backend (`backend/`)

- **진입점**: `app/main.py` — FastAPI app, 라우터 등록, 정적 SPA fallback
- **설정**: `app/config.py` (pydantic settings, `.env` 로드)
- **DB**: `app/database.py` / 마이그레이션 `alembic/`
- **routes/** (도메인별 API): `auth` `videos` `feed` `admin` `comments` `history` `attendance` `users` `survey` `notifications`
- **models/** (SQLAlchemy): `user` `video` `post` `post_like` `post_view` `comment` `comment_like` `admin_log` `lnauth_challenge` `app_links` `survey` `survey_response` `follow` `notification` `attendance`
- **schemas/** (Pydantic): `user` `video` `attendance` `survey`
- **services/** (비즈니스 로직):
  - `auth.py` JWT / `google_oauth.py` Google 로그인 / `lnauth.py` Lightning 로그인(LNURL-auth)
  - `timeframe.py` **날짜 경계 단일 원본** — `SERVICE_TZ`(Asia/Seoul) 고정. 캘린더·스트릭·나무 단계·일일 제한이 전부 여기를 거친다. 요청에서 타임존을 받지 않는다 / `share_token.py` 공유 링크 토큰
  - `r2.py` Cloudflare R2 업로드 / `job_queue.py` Redis 잡 큐 enqueue
  - `subtitles.py` 자막 생성·환각 필터 / `rate_limit.py` / `notify.py` 텔레그램(운영자) 알림 / `notification.py` 인앱(사용자) 알림 생성 / `error_codes.py`
  - `attendance.py` 출석·오렌지 — 활동 목록 `ACTIVITIES`, 출석하기(`check_in`), 업로드 연결(`link_post`), 오렌지 합계(`orange_total`), 연속 출석(`streak`), 월 달력(`month_calendar`), 날짜별 출석(`day_records`)
  - `payout.py` 비트코인 지급 더미 스텁(실제 Blink 연동은 제거됨, 네트워크 호출·실제 전송 없음) — `send_to_lightning_address`가 가짜 `DUMMY` 결과 반환. 관리자 테스트 지급(`POST /admin/blink/test-payout`, `GET /admin/blink/status`, `app/routes/admin.py`)이 사용
- **tests/**: 도메인별 `test_*.py` (pytest) — 실행: `cd backend && .venv/bin/pytest -q`

## Frontend (`frontend/`)

- **진입점**: `src/main.tsx` → `src/App.tsx` (React Router 라우팅 + RequireAuth)
- **SPA 라우트 → 페이지** (`src/pages/`):
  - `/` AttendanceHomePage(`pages/attendance/`), `/check-in` CheckInPage(하단 + 버튼, 오늘의 출석 등록·수정), `/videos` FeedPage(쇼츠, 메뉴 이름 "인증"), `/upload` UploadPage(+`upload/StepMedia.tsx`), `/profile` ProfilePage
  - `/login` LoginPage (`/login/lightning` `/login/email` `/login/register`)
  - `/survey/:slug` SurveyPage (공개 익명 설문, 비로그인 접근)
  - `/admin/surveys` AdminSurveysListPage / `/admin/surveys/new` & `/:id/edit` AdminSurveyEditorPage / `/:id/responses` AdminSurveyResponsesPage
  - `/admin` AdminPage, `/notifications` NotificationsPage, `/settings`, `/team`, `/terms`
  - `/shorts/:shareToken` SharedVideoPage (비로그인 공유), `/users/:userId` UserProfilePage
- **components/**: `VideoCard` `CommentSheet` `BottomNav` `SideNav` `UpdateBanner` 등 공용 UI
- **api/**: `client.ts`(fetch wrapper) `types.ts` `errors.ts`
- **store/** (Zustand): `auth` `theme` `ui` / **hooks/**: `useVersionCheck` `useUnreadNotifications`
- **utils/**: `subtitles` `calendar` `profileColor` `videoFilter` / **lib/**: `constants` `platform` `share`
- **constants/**: `category.ts` — 게시물 수정 화면(`PostEditPage`)의 메인 카테고리 2종. 업로드 화면은 카테고리를 묻지 않고, 백엔드 `link_post` 가 그날 출석 활동을 태그로 채운다. 원래는 업로드 메인 카테고리 2종(`비트코인` `일상`), 리브랜딩(운동 전용 → 나의 비트코인 기록 전반)으로 도입된 단일 소스. DB(`posts.tags[0]`)에 한글 원본 문자열 그대로 저장 — 값 변경 시 alembic 데이터 마이그레이션 필요
- **i18n/**: `index.ts`(i18next 초기화, `localStorage` 기반 언어 감지) + `locales/{ko,en}/*.json`(네임스페이스 10개 — common/auth/feed/upload/profile/admin/errors/notification/survey/attendance). ko/en 키 집합이 반드시 일치해야 한다 — 한쪽에만 키를 추가하면 `fallbackLng: 'ko'` 설정 때문에 라이브러리가 에러 없이 다른 언어 UI에 한국어 원문을 그대로 섞어 보여준다
- **테스트**: 유닛 `src/__tests__/` (Vitest) / E2E `e2e/*.spec.ts` (Playwright, `06-i18n.spec.ts`는 언어 전환 스모크 테스트)
- 빌드: `cd frontend && npm run build`

## Worker (`worker/`)

- **진입점**: `worker.py` — Redis 큐 폴링, ffmpeg 동시실행 리스 세마포어(Lua)
- **tasks/**: `full_pipeline.py`(단일 영상 업로드 파이프라인) `full_pipeline_multi.py`(다중 미디어 파이프라인) `compose.py`(영상≤1+이미지≤5 순서대로 concat) `merge.py`(영상+오디오 병합) `image_merge.py` `subtitle_extract.py` `subtitle.py`(+`build_srt_from_text` 텍스트→자막) + `backfill_*.py`(일회성 백필)
- `queue_client.py` Redis 잡 dequeue/ack / `notify.py` 텔레그램 / `health_check.py`
- 배포: `stack-health-worker@{1,2}.service`(systemd --user, host 전용 유닛)를 `scripts/deploy.sh`가 앱과 함께 재시작한다 — 상세 `CLAUDE.md` 참고. 워커 전용 배포 스크립트는 없다(`/opt` 전용서버 경로 문서는 `archive-meta/worker-opt/`)

## 운영/배포

- **Blue-Green**: blue=8017, green=8018, nginx upstream 전환 — **반드시 `CLAUDE.md` 숙지** (실제 nginx 설정은 `/etc/nginx/conf.d/stackhealth-upstream.conf`)
- `scripts/`: `install.sh` `dev.sh` `test.sh` `deploy.sh` `start.sh` + `hooks/`
- `Dockerfile` multi-stage (frontend build → backend serve)
- 버전: `VERSION` (push 전 bump 필수)

## 문서

| 문서 | 내용 |
|---|---|
| `docs/ARCHITECTURE.md` | 시스템 아키텍처 (구성도, 데이터 흐름) |
| `SPEC.md` | 구현 스펙 |
| `docs/vision.md` | 제품 비전, Phase A/B 경계 |
| `docs/team-vision.md` | multi-agent 토론 공통 컨텍스트 |
| `docs/discussion-report-spec.md` | 토론/보고 워크플로 단일 원본 |
| `AGENTS.md` | 최상위 작업 계약 (에이전트 14종, 검증 기준) |
| `ERR_CODE.md` | 에러 코드 정의 |
| `docs/DOMAIN-CUTOVER.md` | 서버 도메인을 stackhealth.life → story.onebitebitcoin.com 으로 바꿀 때 실행하는 인프라 전환 절차서. DNS·인증서·nginx·Google OAuth 재등록 순서와 각 단계 롤백 방법을 다룬다 |
| `docs/DEPLOY-NOTES-orange-story.md` | v0.19.1 → v0.20.0 배포 노트. 이 배포는 미적용 마이그레이션 3개(하나는 파괴적)를 한 번에 실어 나르므로 평소 배포와 위험도가 다르다 |
| `docs/LNURL-DOMAIN-MIGRATION.md` | 도메인 전환이 라이트닝 사용자 신원을 갈라놓은 사고의 원인·피해 범위·적용한 구조. `stackhealth.life` 를 왜 계속 살려둬야 하는지와, 구 도메인을 은퇴시키려면 무엇이 더 필요한지 |
| `docs/orange-tree.md` | 오렌지 규칙. 2026-12-15부터 출석 1 + 인증 1(하루 최대 2), 기존 오렌지는 지난 게시물로 재계산. 그 전의 주간 1,008개 배분·수확을 왜 없앴는지 |
| `meetings/INDEX.md` | 회의록 인덱스 |

## 탐색하지 않아도 되는 곳

`.omc/` `.omx/` `.playwright-mcp/` `.worktrees/` `.wrangler/` `archive-meta/` `output/` `tmp/` `subtitle-test/` `frontend/playwright-report*/` `frontend/test-results/` 루트의 `*.png` — 세션 산출물/아카이브. 명시 요청 없으면 읽지 않는다.

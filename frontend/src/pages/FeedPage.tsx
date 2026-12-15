import { useState, useRef, useCallback, useEffect, useMemo } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import client from '../api/client'
import type { FeedResponse } from '../api/types'
import VideoCard from '../components/VideoCard'
import LoginPromptSheet from '../components/LoginPromptSheet'
import CommentSheet from '../components/CommentSheet'
import LoadingScreen from '../components/LoadingScreen'
import LogoMark from '../components/LogoMark'
import { useUiStore } from '../store/ui'
import { useAuthStore } from '../store/auth'
import { ACTIVITIES, ACTIVITY_LABEL_KEYS, type Activity } from '../constants/activity'

async function fetchFeed(cursor: number | undefined, activity: Activity | null): Promise<FeedResponse> {
  const params = { ...(cursor ? { cursor } : {}), ...(activity ? { activity } : {}) }
  const res = await client.get<{ data: FeedResponse }>('/feed', { params })
  return res.data.data
}

interface FilterProps {
  value: Activity | null
  onChange: (value: Activity | null) => void
}

// 출석 활동으로 영상을 거른다. 영상 위에 떠 있어 배경을 반투명하게 깐다.
// 음소거(오른쪽 위)·일시정지 표시(왼쪽 위) 버튼 아래 줄(top-16)에 두어 화면 폭을 다 쓴다.
// 390px 폭에서 한국어 칩 6개가 한 줄에 들어가고, 넘치면(영어 등) 가로로 밀어 본다.
function ActivityFilter({ value, onChange }: FilterProps) {
  const { t } = useTranslation('attendance')
  const options: (Activity | null)[] = [null, ...ACTIVITIES]
  return (
    <div role="group" aria-label={t('filterAria')} className="absolute inset-x-0 top-16 z-20 flex gap-1 overflow-x-auto px-3 [scrollbar-width:none]">
      {options.map((opt) => {
        const on = value === opt
        return (
          <button
            key={opt ?? 'all'}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(opt)}
            className={`h-9 shrink-0 rounded-pill border px-3 text-label font-semibold ${
              on ? 'border-accent bg-accent text-accent-fg' : 'border-white/25 bg-black/45 text-white'
            }`}
          >
            {opt ? t(ACTIVITY_LABEL_KEYS[opt]) : t('filterAll')}
          </button>
        )
      })}
    </div>
  )
}

export default function FeedPage() {
  const { t } = useTranslation('feed')
  const userId = useAuthStore((s) => s.user?.id)
  const [activeIndex, setActiveIndex] = useState(0)
  const [showLogin, setShowLogin] = useState(false)
  const [isMuted, setIsMuted] = useState(true)
  const [commentPostId, setCommentPostId] = useState<number | null>(null)
  const [activity, setActivity] = useState<Activity | null>(null)
  const setCommentOpen = useUiStore((s) => s.setCommentOpen)
  // 시트 열린 채 라우트 이탈(뒤로가기 등) 시 전역 commentOpen 잔류 → BottomNav 영구 숨김 방지
  useEffect(() => () => setCommentOpen(false), [setCommentOpen])
  const containerRef = useRef<HTMLDivElement>(null)
  const touchStartY = useRef(0)

  const { data, fetchNextPage, hasNextPage, isLoading } = useInfiniteQuery({
    // 로그인 사용자가 바뀌면(로그인/로그아웃/계정 전환) 이전 사용자의 캐시(is_liked 등)가
    // 그대로 보이지 않도록 사용자 id를 키에 포함한다.
    queryKey: ['feed', userId ?? 'anon', activity ?? 'all'],
    queryFn: ({ pageParam }) => fetchFeed(pageParam as number | undefined, activity),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  })

  const posts = useMemo(() => data?.pages.flatMap((p) => p.posts) ?? [], [data])

  const goTo = useCallback(
    (idx: number) => {
      if (idx < 0 || idx >= posts.length) return
      setActiveIndex(idx)
      if (idx >= posts.length - 2 && hasNextPage) {
        fetchNextPage().catch(() => undefined)
      }
    },
    [posts.length, hasNextPage, fetchNextPage],
  )

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY
  }, [])

  const handleTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      const delta = touchStartY.current - e.changedTouches[0].clientY
      if (Math.abs(delta) < 30) return
      if (delta > 0) goTo(activeIndex + 1)
      else goTo(activeIndex - 1)
    },
    [activeIndex, goTo],
  )

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const preventScroll = (e: TouchEvent) => e.preventDefault()
    el.addEventListener('touchmove', preventScroll, { passive: false })
    return () => el.removeEventListener('touchmove', preventScroll)
  }, [])

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (e.deltaY > 30) goTo(activeIndex + 1)
      else if (e.deltaY < -30) goTo(activeIndex - 1)
    }
    el.addEventListener('wheel', handleWheel, { passive: false })
    return () => el.removeEventListener('wheel', handleWheel)
  }, [activeIndex, goTo])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.key === 'ArrowDown') { e.preventDefault(); goTo(activeIndex + 1) }
      else if (e.key === 'ArrowUp') { e.preventDefault(); goTo(activeIndex - 1) }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeIndex, goTo])

  function changeActivity(next: Activity | null) {
    setActivity(next)
    setActiveIndex(0)
  }

  if (isLoading) return <LoadingScreen />

  if (posts.length === 0) {
    return (
      <div className="relative flex h-[100dvh] flex-col items-center justify-center gap-4 bg-theme-page px-6 pb-nav-safe text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-card bg-theme-surface text-accent">
          <LogoMark aria-hidden="true" size={42} />
        </div>
        <div>
          <p className="font-semibold text-theme-primary">{t('emptyTitle')}</p>
          <p className="mt-1 text-body text-theme-muted">
            {t('emptySubtitle')}
          </p>
        </div>
        <ActivityFilter value={activity} onChange={changeActivity} />
      </div>
    )
  }

  return (
    <>
      <div className="h-[100dvh] bg-black flex justify-center">
        <div
          ref={containerRef}
          className="relative h-[100dvh] overflow-hidden w-full max-w-[430px]"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div
            style={{
              transform: `translateY(calc(-${activeIndex} * 100dvh))`,
              transition: 'transform 0.32s cubic-bezier(0.4, 0, 0.2, 1)',
              willChange: 'transform',
            }}
          >
            {posts.map((post, idx) => (
              <div key={post.id} style={{ height: '100dvh' }}>
                {Math.abs(idx - activeIndex) <= 1 ? (
                  <VideoCard
                    post={post}
                    onLoginRequired={() => setShowLogin(true)}
                    onCommentClick={() => { setCommentPostId(post.id); setCommentOpen(true) }}
                    isMuted={isMuted}
                    onToggleMute={() => setIsMuted((m) => !m)}
                  />
                ) : null}
              </div>
            ))}
          </div>
          <ActivityFilter value={activity} onChange={changeActivity} />
        </div>
      </div>
      {showLogin && <LoginPromptSheet onClose={() => setShowLogin(false)} />}
      <CommentSheet
        postId={commentPostId ?? 0}
        open={commentPostId !== null}
        onClose={() => { setCommentPostId(null); setCommentOpen(false) }}
        onLoginRequired={() => setShowLogin(true)}
      />
    </>
  )
}

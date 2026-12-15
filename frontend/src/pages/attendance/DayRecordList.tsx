import { useInfiniteQuery } from '@tanstack/react-query'
import { ChevronRight, Play } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { attendanceKeys, fetchDay } from '../../api/attendance'
import UserAvatar from '../../components/UserAvatar'
import { useAuthStore } from '../../store/auth'
import { ACTIVITY_LABEL_KEYS, type Activity } from '../../constants/activity'
import type { AttendanceRecord } from '../../api/types'

const PAGE_SIZE = 5

interface Props {
  /** YYYY-MM-DD */
  day: string
  today: string
}

const ROW_CLASS = 'flex gap-3 py-3'

// 인증 영상이 인증 탭에 있으면 줄 전체가 그 영상으로 가는 링크가 된다.
function RecordRow({ record, children }: { record: AttendanceRecord; children: ReactNode }) {
  const { t } = useTranslation('attendance')
  if (record.proof_post_id === null) return <div className={ROW_CLASS}>{children}</div>
  return (
    <Link
      to={`/videos?post=${record.proof_post_id}`}
      aria-label={t('openProof', { name: record.is_me ? t('me') : record.username })}
      className={`${ROW_CLASS} items-center transition-colors active:bg-theme-surface`}
    >
      {children}
      <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-theme-muted" />
    </Link>
  )
}

// 그날 출석한 사람들. 내 기록이 맨 위에 오고, 나머지는 "외 N명 더 보기"로 더 불러온다.
export default function DayRecordList({ day, today }: Props) {
  const { t } = useTranslation('attendance')
  const userId = useAuthStore((s) => s.user?.id ?? null)
  const query = useInfiniteQuery({
    queryKey: attendanceKeys.day(day, userId),
    queryFn: ({ pageParam }) => fetchDay(day, pageParam, PAGE_SIZE),
    initialPageParam: 0,
    getNextPageParam: (last) => last.next_offset ?? undefined,
  })
  const pages = query.data?.pages ?? []
  const records = pages.flatMap((p) => p.records)
  const total = pages[0]?.total ?? 0
  const [, m, d] = day.split('-').map(Number)
  const title = day === today ? t('dayTitleToday') : t('dayTitle', { month: m, day: d })

  return (
    <section className="flex flex-col gap-1" aria-labelledby="attendance-day-title">
      <div className="flex items-baseline justify-between">
        <h2 id="attendance-day-title" className="text-lead font-semibold text-theme-primary">{title}</h2>
        {total > 0 && <span className="text-label text-theme-muted">{t('dayCount', { count: total })}</span>}
      </div>

      {query.isError && (
        <div role="alert" className="flex items-center justify-between py-3 text-body text-theme-muted">
          {t('loadFailed')}
          <button type="button" onClick={() => query.refetch()} className="text-accent-text">{t('retry')}</button>
        </div>
      )}
      {query.isSuccess && total === 0 && <p className="py-3 text-body text-theme-muted">{t('dayEmpty')}</p>}

      <ul>
        {records.map((r) => (
          <li key={r.user_id} className="border-b border-theme-border">
            <RecordRow record={r}>
              <UserAvatar username={r.username} avatarUrl={r.avatar_url} profileColor={r.profile_color} size={36} />
              <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-body font-semibold text-theme-primary">{r.is_me ? t('me') : r.username}</span>
                  {r.activities.map((a) => (
                    <span key={a} className="rounded-pill bg-accent/15 px-2 py-1 text-label font-semibold text-accent-text">
                      {t(ACTIVITY_LABEL_KEYS[a as Activity] ?? a)}
                    </span>
                  ))}
                  {r.has_proof && (
                    <span className="inline-flex items-center gap-1 rounded-pill bg-theme-surface2 px-2 py-1 text-label text-theme-muted">
                      <Play size={10} fill="currentColor" aria-hidden="true" />
                      {t('proofBadge')}
                    </span>
                  )}
                </div>
                {r.memo && <p className="break-words text-body text-theme-primary">{r.memo}</p>}
              </div>
            </RecordRow>
          </li>
        ))}
      </ul>

      {query.hasNextPage && (
        <button
          type="button"
          onClick={() => query.fetchNextPage()}
          disabled={query.isFetchingNextPage}
          className="mt-2 min-h-[44px] rounded-card border border-theme-border text-body text-theme-primary disabled:opacity-50"
        >
          {t('more', { count: total - records.length })}
        </button>
      )}
    </section>
  )
}

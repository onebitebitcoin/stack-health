import { useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { attendanceKeys, fetchCalendar } from '../../api/attendance'
import { useAuthStore } from '../../store/auth'
import { getDaysInMonth, getFirstDayIndex, pad2 } from '../../utils/calendar'
import { shiftMonth } from './dates'
import { useMyMonthVideos } from './useMyMonthVideos'

interface Props {
  /** YYYY-MM */
  month: string
  /** YYYY-MM-DD, 서버가 정한 오늘 (한국 날짜) */
  today: string
  selectedDay: string
  onMonthChange: (month: string) => void
  onSelectDay: (day: string) => void
}

// 날짜 아래 숫자는 그날 출석한 사람 수(나 포함)다. 내가 출석한 날은 오렌지가 달리고,
// 인증 영상을 올린 날은 그 영상 썸네일이 칸 배경에 깔린다. 주는 월요일에 시작한다.
export default function AttendanceCalendar({ month, today, selectedDay, onMonthChange, onSelectDay }: Props) {
  const { t } = useTranslation('attendance')
  const userId = useAuthStore((s) => s.user?.id ?? null)
  const query = useQuery({ queryKey: attendanceKeys.calendar(month, userId), queryFn: () => fetchCalendar(month) })
  const [year, mon] = month.split('-').map(Number)
  const myVideos = useMyMonthVideos(month)
  const byDay = new Map((query.data?.days ?? []).map((d) => [d.day, d]))
  const myCount = (query.data?.days ?? []).filter((d) => d.mine).length
  const weekdays = t('weekdays', { returnObjects: true }) as string[]
  const leading = getFirstDayIndex(year, mon)
  const total = getDaysInMonth(year, mon)
  const cells: (number | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: total }, (_, i) => i + 1),
  ]
  const canGoNext = month < today.slice(0, 7)

  return (
    <section className="flex flex-col gap-3" aria-labelledby="attendance-calendar-title">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => onMonthChange(shiftMonth(month, -1))} aria-label={t('prevMonth')} className="flex h-11 w-9 items-center justify-center text-theme-muted">
            <ChevronLeft size={18} />
          </button>
          <h2 id="attendance-calendar-title" className="text-lead font-semibold text-theme-primary">
            {t('calendarTitle', { year, month: mon })}
          </h2>
          <button
            type="button"
            onClick={() => onMonthChange(shiftMonth(month, 1))}
            disabled={!canGoNext}
            aria-label={t('nextMonth')}
            className="flex h-11 w-9 items-center justify-center text-theme-muted disabled:opacity-30"
          >
            <ChevronRight size={18} />
          </button>
        </div>
        <span className="text-label text-theme-muted">{t('myDays', { count: myCount })}</span>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-label text-theme-muted">
        <span className="inline-flex items-center gap-1">
          <img src="/favicon.svg" alt="" width={14} height={14} />
          {t('legendMine')}
        </span>
        <span>{t('legendCount')}</span>
      </div>

      {query.isError ? (
        <div role="alert" className="flex items-center justify-between rounded-card bg-theme-surface px-4 py-3 text-body text-theme-muted">
          {t('loadFailed')}
          <button type="button" onClick={() => query.refetch()} className="text-accent-text">{t('retry')}</button>
        </div>
      ) : (
        <div className="grid grid-cols-7 gap-1 text-center" data-testid="attendance-calendar">
          {weekdays.map((w) => (
            <span key={w} className="pb-1 text-label text-theme-muted">{w}</span>
          ))}
          {cells.map((d, i) => {
            if (d === null) return <span key={`blank-${i}`} />
            const iso = `${month}-${pad2(d)}`
            const info = byDay.get(iso)
            const future = iso > today
            const selected = iso === selectedDay
            const thumb = myVideos[iso]?.[0]
            const count = info?.count ?? 0
            return (
              <button
                key={iso}
                type="button"
                disabled={future}
                onClick={() => onSelectDay(iso)}
                aria-pressed={selected}
                aria-label={t(info?.mine ? 'dayAriaMine' : 'dayAria', { month: mon, day: d, count })}
                className={`relative flex h-[66px] flex-col items-center justify-center gap-1 overflow-hidden rounded-[10px] ${selected ? 'bg-theme-surface2 ring-2 ring-accent' : ''}`}
              >
                {thumb && (
                  <>
                    {thumb.thumbnail_url ? (
                      <img src={thumb.thumbnail_url} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" decoding="async" data-testid="calendar-thumb" />
                    ) : (
                      <video src={thumb.cdn_url} className="absolute inset-0 h-full w-full object-cover" muted playsInline preload="metadata" data-testid="calendar-thumb" />
                    )}
                    <span className="absolute inset-0 bg-black/40" />
                  </>
                )}
                <span
                  className={`relative flex h-[18px] min-w-[22px] items-center justify-center rounded-pill px-1 text-label font-semibold ${
                    iso === today ? 'bg-theme-primary text-theme-page' : thumb ? 'text-white' : future ? 'text-theme-muted opacity-40' : info?.mine ? 'text-theme-primary' : 'text-theme-muted'
                  }`}
                >
                  {d}
                </span>
                <span className="relative flex h-[26px] w-[26px] items-center justify-center">
                  {info?.mine ? (
                    <img src="/favicon.svg" alt="" width={26} height={26} data-testid="calendar-orange" />
                  ) : !future ? (
                    <span className="h-1.5 w-1.5 rounded-pill bg-theme-border" />
                  ) : null}
                </span>
                <span className={`relative h-4 text-eyebrow leading-4 tracking-normal tabular-nums ${thumb ? 'text-white' : selected ? 'text-accent-text' : 'text-theme-muted'}`}>
                  {future || count === 0 ? '' : t('countPeople', { count })}
                </span>
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}

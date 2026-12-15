import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Check, Flame } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { attendanceKeys, fetchToday } from '../../api/attendance'
import LogoMark from '../../components/LogoMark'
import { ACTIVITY_LABEL_KEYS, type Activity } from '../../constants/activity'
import { useAuthStore } from '../../store/auth'
import AttendanceCalendar from './AttendanceCalendar'
import DayRecordList from './DayRecordList'
import { kstToday } from './dates'
import { CHECK_IN_PATH } from './paths'

// 출석 홈: 오늘 출석 상태, 달력, 그날 출석 기록. 출석 입력은 하단 + 버튼의 출석 등록 화면(/check-in)에서 한다.
export default function AttendanceHomePage() {
  const { t } = useTranslation('attendance')
  const token = useAuthStore((s) => s.token)

  const todayQuery = useQuery({ queryKey: attendanceKeys.today, queryFn: fetchToday, enabled: Boolean(token) })
  const status = todayQuery.data
  const today = status?.day ?? kstToday()

  const [month, setMonth] = useState(today.slice(0, 7))
  const [selectedDay, setSelectedDay] = useState(today)

  const activityText = (status?.activities ?? []).map((a) => t(ACTIVITY_LABEL_KEYS[a as Activity] ?? a)).join(' · ')

  return (
    <div className="min-h-[100dvh] bg-theme-page pb-nav-safe text-theme-primary">
      <div className="mx-auto flex max-w-[480px] flex-col gap-6 px-4 pb-8">
        <header className="flex h-14 items-center justify-between">
          <div className="flex items-center gap-2">
            <LogoMark size={24} aria-hidden="true" />
            <span className="font-display text-lead font-bold">Orange Story</span>
          </div>
          {status && status.streak > 0 && (
            <span className="inline-flex items-center gap-1 rounded-pill bg-accent/15 px-3 py-1 text-label font-semibold text-accent-text">
              <Flame size={14} aria-hidden="true" />
              {t('streak', { count: status.streak })}
            </span>
          )}
        </header>

        {!token && (
          <section className="flex flex-col gap-3 rounded-card bg-theme-surface p-4">
            <h1 className="text-title font-bold">{t('loginTitle')}</h1>
            <p className="text-body text-theme-muted">{t('loginSubtitle')}</p>
            <Link to="/login" className="flex min-h-[48px] items-center justify-center rounded-card bg-accent text-lead font-bold text-accent-fg">
              {t('loginCta')}
            </Link>
          </section>
        )}

        {token && todayQuery.isError && (
          <div role="alert" className="flex items-center justify-between rounded-card bg-theme-surface px-4 py-3 text-body text-theme-muted">
            {t('loadFailed')}
            <button type="button" onClick={() => todayQuery.refetch()} className="text-accent-text">{t('retry')}</button>
          </div>
        )}

        {token && status && !status.checked_in && (
          <section className="flex flex-col gap-3 rounded-card border border-accent/30 bg-accent/10 p-4">
            <div className="flex flex-col gap-1">
              <h1 className="text-lead font-bold">{t('todoTitle')}</h1>
              <p className="text-label text-theme-muted">{t('loginSubtitle')}</p>
            </div>
            <Link to={CHECK_IN_PATH} className="flex min-h-[48px] items-center justify-center rounded-card bg-accent text-lead font-bold text-accent-fg">
              {t('todoCta')}
            </Link>
          </section>
        )}

        {token && status?.checked_in && (
          <div className="flex items-center gap-3 rounded-card border border-accent/30 bg-accent/10 p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-pill bg-accent text-accent-fg">
              <Check size={20} strokeWidth={3} aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-lead font-bold">{t('doneTitle')}</p>
              <p className="truncate text-label text-accent-text">
                {t('doneSummary', { activities: activityText, oranges: status.oranges_today })}
              </p>
            </div>
            <Link to={CHECK_IN_PATH} className="flex min-h-[44px] shrink-0 items-center px-2 text-label text-theme-muted underline">
              {t('edit')}
            </Link>
          </div>
        )}

        <AttendanceCalendar
          month={month}
          today={today}
          selectedDay={selectedDay}
          onMonthChange={setMonth}
          onSelectDay={setSelectedDay}
        />
        <DayRecordList day={selectedDay} today={today} />
      </div>
    </div>
  )
}

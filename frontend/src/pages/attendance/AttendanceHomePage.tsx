import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Flame } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { attendanceKeys, checkIn, fetchToday } from '../../api/attendance'
import { getApiErrorMessage } from '../../api/errors'
import type { AttendanceToday } from '../../api/types'
import LogoMark from '../../components/LogoMark'
import { ACTIVITY_LABEL_KEYS, MEMO_MAX_LEN, type Activity } from '../../constants/activity'
import { useAuthStore } from '../../store/auth'
import ActivityPicker from './ActivityPicker'
import AttendanceCalendar from './AttendanceCalendar'
import DayRecordList from './DayRecordList'
import MyDayVideos from './MyDayVideos'
import { useMyMonthVideos } from './useMyMonthVideos'
import ProofUploadButton from './ProofUploadButton'
import { SERVICE_TZ, kstToday } from './dates'

const UPLOAD_PATH = '/upload?from=attendance'

export default function AttendanceHomePage() {
  const { t, i18n } = useTranslation('attendance')
  const token = useAuthStore((s) => s.token)
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const todayQuery = useQuery({ queryKey: attendanceKeys.today, queryFn: fetchToday, enabled: Boolean(token) })
  const status = todayQuery.data
  const today = status?.day ?? kstToday()

  const [editing, setEditing] = useState(false)
  const [picked, setPicked] = useState<string[]>([])
  const [memo, setMemo] = useState('')
  const [month, setMonth] = useState(today.slice(0, 7))
  const [selectedDay, setSelectedDay] = useState(today)
  const myVideos = useMyMonthVideos(selectedDay.slice(0, 7))

  const mutation = useMutation({
    mutationFn: () => checkIn(picked, memo),
    onSuccess: (data: AttendanceToday) => {
      toast.success(status?.checked_in ? t('checkInUpdated') : t('checkInSuccess'))
      queryClient.setQueryData(attendanceKeys.today, data)
      queryClient.invalidateQueries({ queryKey: ['attendance', 'calendar'] })
      queryClient.invalidateQueries({ queryKey: ['attendance', 'day', data.day] })
      setEditing(false)
      setSelectedDay(data.day)
      setMonth(data.day.slice(0, 7))
    },
    onError: (err) => toast.error(getApiErrorMessage(err, t('checkInFailed'))),
  })

  const showForm = Boolean(token) && status !== undefined && (!status.checked_in || editing)
  const dateLabel = new Intl.DateTimeFormat(i18n.language, { timeZone: SERVICE_TZ, month: 'long', day: 'numeric', weekday: 'long' }).format(new Date())

  function toggle(activity: Activity) {
    setPicked((prev) => (prev.includes(activity) ? prev.filter((a) => a !== activity) : [...prev, activity]))
  }

  function startEdit() {
    setPicked(status?.activities ?? [])
    setMemo(status?.memo ?? '')
    setEditing(true)
  }

  // 활동을 골라 둔 채 인증하러 가면 출석부터 저장한다. 고르지 않았으면 업로드 카테고리로 출석이 생긴다.
  async function goProof() {
    if (showForm && picked.length > 0) {
      try {
        await mutation.mutateAsync()
      } catch {
        return
      }
    }
    navigate(UPLOAD_PATH)
  }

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

        {showForm && status && (
          <form
            className="flex flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault()
              if (picked.length > 0) mutation.mutate()
            }}
          >
            <div className="flex flex-col gap-2">
              <span className="text-eyebrow uppercase text-theme-muted">{t('eyebrow', { date: dateLabel })}</span>
              <h1 className="text-display">{t('title')}</h1>
              <p className="text-body text-theme-muted">{t('subtitle')}</p>
            </div>

            <ActivityPicker selected={picked} onToggle={toggle} />

            <div className="flex flex-col gap-2">
              <label htmlFor="attendance-memo" className="text-label text-theme-primary">
                {t('memoLabel')} <span className="text-theme-muted">{t('optional')}</span>
              </label>
              <textarea
                id="attendance-memo"
                value={memo}
                maxLength={MEMO_MAX_LEN}
                onChange={(e) => setMemo(e.target.value)}
                placeholder={t('memoPlaceholder')}
                rows={3}
                className="resize-none rounded-card border border-theme-border bg-theme-surface px-4 py-3 text-body text-theme-primary placeholder:text-theme-muted focus:border-accent focus:outline-none"
              />
              <span className="self-end text-label text-theme-muted tabular-nums">
                {t('memoCount', { count: memo.length, max: MEMO_MAX_LEN })}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-label text-theme-primary">
                {t('uploadLabel')} <span className="text-theme-muted">{t('optional')}</span>
              </span>
              <ProofUploadButton hasProof={status.has_proof} onClick={goProof} disabled={mutation.isPending} />
            </div>

            <div className="flex gap-2">
              {editing && (
                <button type="button" onClick={() => setEditing(false)} className="min-h-[56px] rounded-card border border-theme-border px-5 text-body">
                  {t('cancelEdit')}
                </button>
              )}
              <button
                type="submit"
                disabled={picked.length === 0 || mutation.isPending}
                className="min-h-[56px] flex-1 rounded-card bg-accent text-lead font-bold text-accent-fg disabled:bg-theme-surface2 disabled:text-theme-muted"
              >
                {mutation.isPending ? t('submitting') : picked.length === 0 ? t('submitPick') : editing ? t('submitUpdate') : t('submit')}
              </button>
            </div>
          </form>
        )}

        {token && status?.checked_in && !editing && (
          <div className="flex flex-col gap-3">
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
              <button type="button" onClick={startEdit} className="min-h-[44px] shrink-0 px-2 text-label text-theme-muted underline">
                {t('edit')}
              </button>
            </div>
            <ProofUploadButton hasProof={status.has_proof} onClick={goProof} />
          </div>
        )}

        <AttendanceCalendar
          month={month}
          today={today}
          selectedDay={selectedDay}
          onMonthChange={setMonth}
          onSelectDay={setSelectedDay}
        />
        <MyDayVideos posts={myVideos[selectedDay] ?? []} />
        <DayRecordList day={selectedDay} today={today} />
      </div>
    </div>
  )
}

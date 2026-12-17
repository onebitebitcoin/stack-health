import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { attendanceKeys, checkIn, fetchToday } from '../../api/attendance'
import { getApiErrorMessage } from '../../api/errors'
import type { AttendanceToday } from '../../api/types'
import LoadingScreen from '../../components/LoadingScreen'
import { MEMO_MAX_LEN, type Activity } from '../../constants/activity'
import ActivityPicker from './ActivityPicker'
import ProofUploadButton from './ProofUploadButton'
import { SERVICE_TZ } from './dates'

const UPLOAD_PATH = '/upload?from=attendance'

// 오늘의 출석 등록 화면 (하단 + 버튼). 이미 출석했으면 그 내용을 채워 둔 채 수정 화면이 된다.
export default function CheckInPage() {
  const { t, i18n } = useTranslation('attendance')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const todayQuery = useQuery({ queryKey: attendanceKeys.today, queryFn: fetchToday })
  const status = todayQuery.data
  const editing = Boolean(status?.checked_in)

  const [picked, setPicked] = useState<string[]>([])
  const [memo, setMemo] = useState('')
  const [prefilled, setPrefilled] = useState(false)

  useEffect(() => {
    if (!status || prefilled) return
    setPicked(status.activities.slice(0, 1))
    setMemo(status.memo ?? '')
    setPrefilled(true)
  }, [status, prefilled])

  const mutation = useMutation({
    mutationFn: () => checkIn(picked, memo),
    onSuccess: (data: AttendanceToday) => {
      toast.success(editing ? t('checkInUpdated') : t('checkInSuccess'))
      queryClient.setQueryData(attendanceKeys.today, data)
      queryClient.invalidateQueries({ queryKey: ['attendance', 'calendar'] })
      queryClient.invalidateQueries({ queryKey: ['attendance', 'day', data.day] })
    },
    onError: (err) => toast.error(getApiErrorMessage(err, t('checkInFailed'))),
  })

  // 하나만 고른다. 예전에 여러 개 골라 둔 출석을 고치면 첫 번째 것이 선택된 채로 열린다.
  function select(activity: Activity) {
    setPicked([activity])
  }

  async function submit() {
    try {
      await mutation.mutateAsync()
    } catch {
      return
    }
    navigate('/')
  }

  // 활동을 골라 둔 채 인증하러 가면 출석부터 저장한다. 고르지 않았으면 업로드 카테고리로 출석이 생긴다.
  async function goProof() {
    if (picked.length > 0) {
      try {
        await mutation.mutateAsync()
      } catch {
        return
      }
    }
    navigate(UPLOAD_PATH)
  }

  if (todayQuery.isLoading) return <LoadingScreen />

  const dateLabel = new Intl.DateTimeFormat(i18n.language, { timeZone: SERVICE_TZ, month: 'long', day: 'numeric', weekday: 'long' }).format(new Date())

  return (
    <div className="min-h-[100dvh] bg-theme-page pb-nav-safe text-theme-primary">
      <div className="mx-auto flex max-w-[480px] flex-col gap-6 px-4 pb-8">
        <header className="flex h-14 items-center">
          <button type="button" onClick={() => navigate('/')} aria-label={t('back')} className="-ml-2 flex h-11 w-11 items-center justify-center text-theme-muted">
            <ArrowLeft size={22} />
          </button>
        </header>

        {todayQuery.isError || !status ? (
          <div role="alert" className="flex items-center justify-between rounded-card bg-theme-surface px-4 py-3 text-body text-theme-muted">
            {t('loadFailed')}
            <button type="button" onClick={() => todayQuery.refetch()} className="text-accent-text">{t('retry')}</button>
          </div>
        ) : (
          <form
            className="flex flex-col gap-5"
            onSubmit={(e) => {
              e.preventDefault()
              if (picked.length > 0) void submit()
            }}
          >
            <div className="flex flex-col gap-2">
              <span className="text-eyebrow uppercase text-theme-muted">{t('eyebrow', { date: dateLabel })}</span>
              <h1 className="text-display">{t('title')}</h1>
              <p className="text-body text-theme-muted">{t('subtitle')}</p>
            </div>

            <ActivityPicker selected={picked[0] ?? null} onSelect={select} />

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
              <div className="flex items-start justify-between gap-3 text-label text-theme-muted">
                <span>{t('memoHint')}</span>
                <span className="flex-shrink-0 tabular-nums">
                  {t('memoCount', { count: memo.length, max: MEMO_MAX_LEN })}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-label text-theme-primary">
                {t('uploadLabel')} <span className="text-theme-muted">{t('optional')}</span>
              </span>
              <ProofUploadButton hasProof={status.has_proof} onClick={goProof} disabled={mutation.isPending} />
            </div>

            <button
              type="submit"
              disabled={picked.length === 0 || mutation.isPending}
              className="min-h-[56px] rounded-card bg-accent text-lead font-bold text-accent-fg disabled:bg-theme-surface2 disabled:text-theme-muted"
            >
              {mutation.isPending ? t('submitting') : picked.length === 0 ? t('submitPick') : editing ? t('submitUpdate') : t('submit')}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}

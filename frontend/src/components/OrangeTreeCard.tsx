import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Info } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { attendanceKeys, fetchToday } from '../api/attendance'
import OrangeTree from './OrangeTree'

const MAX_FRUITS = 7

// 큰 숫자는 지금까지 모은 오렌지(출석 1 + 인증 1, 하루 최대 2), 열매는 이번 주 받은 오렌지 — 최대 7개.
// 오렌지는 서버가 출석 기록에서 매번 계산한다 (docs/orange-tree.md).
export default function OrangeTreeCard() {
  const { t } = useTranslation('profile')
  const [helpOpen, setHelpOpen] = useState(false)
  const query = useQuery({ queryKey: attendanceKeys.today, queryFn: fetchToday })
  const data = query.data

  return (
    <div className="mx-4 mb-4 rounded-card bg-theme-surface px-4 py-5">
      <div className="flex items-center gap-1">
        <h2 className="text-title font-semibold text-theme-primary">{t('orangeTitle')}</h2>
        <button
          type="button"
          aria-label={t('orangeHelpAria')}
          aria-expanded={helpOpen}
          aria-controls="orange-help"
          onClick={() => setHelpOpen((v) => !v)}
          className="p-1 text-theme-muted"
        >
          <Info size={16} />
        </button>
      </div>

      {helpOpen && (
        <div id="orange-help" className="mt-3 rounded-card bg-theme-surface2 px-3 py-2 text-label text-theme-muted">
          <p>{t('orangeHelpCheckIn')}</p>
          <p>{t('orangeHelpProof')}</p>
          <p>{t('orangeHelpTree')}</p>
        </div>
      )}

      {query.isLoading && <div className="mt-4 h-28 rounded-card bg-theme-surface2" />}
      {query.isError && <p role="alert" className="mt-4 text-body text-theme-muted">{t('orangeLoadFailed')}</p>}

      {data && (
        <div className="mt-4 flex items-center gap-4">
          <div className="shrink-0">
            <OrangeTree stage="tree" fruitCount={Math.min(MAX_FRUITS, data.week_oranges)} fruitSize="medium" size={112} />
          </div>
          <div className="min-w-0">
            <p className="text-label text-theme-muted">{t('orangeTotal')}</p>
            <p data-testid="orange-total" className="font-display text-display font-bold tabular-nums text-accent-text">
              {t('orangeCount', { count: data.orange_total })}
            </p>
            <p data-testid="orange-week" className="mt-1 text-body tabular-nums text-theme-primary">
              {data.week_oranges > 0 ? t('orangeWeek', { count: data.week_oranges }) : t('orangeWeekEmpty')}
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

import { Check } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import ActivityMark from '../../components/ActivityMark'
import { ACTIVITIES, ACTIVITY_LABEL_KEYS, type Activity } from '../../constants/activity'

interface Props {
  selected: string | null
  onSelect: (activity: Activity) => void
}

// 1열 목록. 하나만 고른다. 고른 항목은 테두리·배경·체크로 표시한다.
export default function ActivityPicker({ selected, onSelect }: Props) {
  const { t } = useTranslation('attendance')
  return (
    <div role="radiogroup" aria-label={t('activitiesLabel')} className="flex flex-col gap-2">
      {ACTIVITIES.map((activity) => {
        const on = selected === activity
        const key = ACTIVITY_LABEL_KEYS[activity]
        return (
          <button
            key={activity}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onSelect(activity)}
            className={`flex min-h-[60px] w-full items-center gap-3 rounded-card border-[1.5px] px-4 text-left transition-colors ${
              on ? 'border-accent bg-accent/10 text-accent-text' : 'border-theme-border bg-theme-surface text-theme-primary'
            }`}
          >
            <ActivityMark activity={activity} size={40} aria-hidden="true" className="shrink-0 text-accent" />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-lead font-semibold">{t(key)}</span>
              <span className="truncate text-label font-normal text-theme-muted">{t(key.replace('activity.', 'activityHint.'))}</span>
            </span>
            <span
              aria-hidden="true"
              className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-pill border-[1.5px] ${
                on ? 'border-accent bg-accent text-accent-fg' : 'border-theme-border'
              }`}
            >
              {on && <Check size={13} strokeWidth={3} />}
            </span>
          </button>
        )
      })}
    </div>
  )
}

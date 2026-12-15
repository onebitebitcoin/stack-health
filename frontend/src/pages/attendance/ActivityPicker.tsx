import { BookOpen, Bitcoin, Check, Dumbbell, PencilLine, Sun } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { ACTIVITIES, ACTIVITY_LABEL_KEYS, type Activity } from '../../constants/activity'

const ICONS: Record<Activity, LucideIcon> = {
  '독서': BookOpen,
  '운동': Dumbbell,
  '공부': PencilLine,
  '일상': Sun,
  '비트코인': Bitcoin,
}

interface Props {
  selected: string[]
  onToggle: (activity: Activity) => void
}

// 1열 목록. 여러 개를 고를 수 있고, 고른 항목은 테두리·배경·체크로 표시한다.
export default function ActivityPicker({ selected, onToggle }: Props) {
  const { t } = useTranslation('attendance')
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="sr-only">{t('activitiesLabel')}</legend>
      {ACTIVITIES.map((activity) => {
        const on = selected.includes(activity)
        const Icon = ICONS[activity]
        const key = ACTIVITY_LABEL_KEYS[activity]
        return (
          <button
            key={activity}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(activity)}
            className={`flex min-h-[60px] w-full items-center gap-3 rounded-card border-[1.5px] px-4 text-left transition-colors ${
              on ? 'border-accent bg-accent/10 text-accent-text' : 'border-theme-border bg-theme-surface text-theme-primary'
            }`}
          >
            <Icon size={22} strokeWidth={1.9} aria-hidden="true" className="shrink-0" />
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
    </fieldset>
  )
}

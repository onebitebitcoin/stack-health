import { Globe, Lock } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { PostVisibility } from '../../api/types'

interface Props {
  value: PostVisibility
  onChange: (v: PostVisibility) => void
}

const OPTIONS: { value: PostVisibility; Icon: typeof Globe }[] = [
  { value: 'public', Icon: Globe },
  { value: 'private', Icon: Lock },
]

// 공개 범위 선택. 업로드 화면과 게시물 수정 화면이 함께 쓴다.
export default function VisibilityPicker({ value, onChange }: Props) {
  const { t } = useTranslation('upload')
  return (
    <div>
      <p className="mb-2 text-body font-semibold text-theme-primary">{t('visibility.label')}</p>
      <div className="flex gap-2">
        {OPTIONS.map(({ value: option, Icon }) => (
          <button
            key={option}
            type="button"
            aria-pressed={value === option}
            onClick={() => onChange(option)}
            className={`flex flex-1 items-center justify-center gap-2 rounded-card py-3 text-body font-medium transition-colors ${
              value === option ? 'bg-accent text-accent-fg' : 'bg-theme-surface text-theme-muted'
            }`}
          >
            <Icon size={15} strokeWidth={2} />
            {t(`visibility.${option}`)}
          </button>
        ))}
      </div>
      <p className="mt-2 text-label text-theme-muted">
        {value === 'private' ? t('visibility.privateHint') : t('visibility.publicHint')}
      </p>
    </div>
  )
}

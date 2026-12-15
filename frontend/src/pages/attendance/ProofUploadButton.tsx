import { Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'

interface Props {
  /** 오늘 출석에 이미 게시물이 연결돼 인증 오렌지를 받았는지 */
  hasProof: boolean
  onClick: () => void
  disabled?: boolean
}

// 인증 오렌지는 하루 1개다. 받은 뒤에도 더 올릴 수는 있지만 오렌지는 늘지 않는다는 걸 회색 배지로 보여 준다.
export default function ProofUploadButton({ hasProof, onClick, disabled = false }: Props) {
  const { t } = useTranslation('attendance')
  if (hasProof) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className="flex min-h-[48px] w-full items-center gap-2 rounded-card border border-theme-border bg-theme-surface px-4 text-body font-medium text-theme-primary disabled:opacity-50"
      >
        <Plus size={18} aria-hidden="true" />
        <span className="flex-1 text-left">{t('proofMore')}</span>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-pill bg-theme-surface2 px-2 py-1 text-label text-theme-muted">
          <span aria-hidden="true" className="h-2 w-2 rounded-pill bg-accent" />
          {t('proofDone')}
        </span>
      </button>
    )
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex min-h-[52px] w-full items-center gap-3 rounded-card border-[1.5px] border-dashed border-accent/60 bg-transparent px-4 text-body font-medium text-theme-primary disabled:opacity-50"
    >
      <span className="flex-1 text-left">{t('proofCta')}</span>
      <img src="/favicon.svg" alt="" width={24} height={24} className="shrink-0" />
    </button>
  )
}

import { Globe, Lock } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { PostVisibility } from '../../api/types'
import type { MediaItem } from './StepMedia'
import type { VideoFilterValue } from '../../utils/videoFilter'
import MediaPreviewBox from './MediaPreviewBox'
import { MAIN_CATEGORIES, MAIN_CATEGORY_LABEL_KEYS, type MainCategory } from '../../constants/category'
import { CAPTION_MAX_LEN } from '../../constants/caption'

interface Props {
  mainCategory: MainCategory
  setMainCategory: (cat: MainCategory) => void
  visibility: PostVisibility
  setVisibility: (v: PostVisibility) => void
  caption: string
  setCaption: (v: string) => void
  limitError: string
  setLimitError: (v: string) => void
  error: string
  uploading: boolean
  onUpload: () => void
  // 업로드 전 접이식 미리보기용
  items: MediaItem[]
  subtitleSource: string
  subtitleLines: string[]
  subtitleSize: 'small' | 'large'
  subtitlePosition: 'top' | 'center' | 'bottom'
  videoFilter: VideoFilterValue
  filteredPreviewUrl: string | null
}

export default function StepMeta({
  mainCategory, setMainCategory,
  visibility, setVisibility,
  caption, setCaption, limitError, setLimitError, error, uploading, onUpload,
  items, subtitleSource, subtitleLines, subtitleSize, subtitlePosition,
  videoFilter, filteredPreviewUrl,
}: Props) {
  const { t } = useTranslation('upload')

  const MAIN_CATEGORY_LABELS = Object.fromEntries(
    MAIN_CATEGORIES.map((cat) => [cat, t(`tagChallenge.${MAIN_CATEGORY_LABEL_KEYS[cat]}`)]),
  ) as Record<MainCategory, string>

  async function handleUpload() {
    setLimitError('')
    onUpload()
  }

  return (
    <>
      <div className="flex flex-1 flex-col px-6 pt-2 pb-6 overflow-y-auto gap-4">
        {/* 카테고리 */}
        <div>
          <p className="mb-2 text-body font-semibold text-theme-primary">{t('tagChallenge.category')}</p>
          <div className="flex gap-2 mb-3">
            {MAIN_CATEGORIES.map((cat) => (
              <button
                key={cat}
                aria-pressed={mainCategory === cat}
                onClick={() => setMainCategory(cat)}
                className={`flex-1 rounded-card py-3 text-body font-medium transition-colors ${
                  mainCategory === cat ? 'bg-accent text-accent-fg' : 'bg-theme-surface text-theme-muted'
                }`}
              >
                {MAIN_CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

        </div>

        {/* 공개 범위 */}
        <div>
          <p className="mb-2 text-body font-semibold text-theme-primary">{t('visibility.label')}</p>
          <div className="flex gap-2">
            <button
              aria-pressed={visibility === 'public'}
              onClick={() => setVisibility('public')}
              className={`flex flex-1 items-center justify-center gap-2 rounded-card py-3 text-body font-medium transition-colors ${
                visibility === 'public' ? 'bg-accent text-accent-fg' : 'bg-theme-surface text-theme-muted'
              }`}
            >
              <Globe size={15} strokeWidth={2} />
              {t('visibility.public')}
            </button>
            <button
              aria-pressed={visibility === 'private'}
              onClick={() => setVisibility('private')}
              className={`flex flex-1 items-center justify-center gap-2 rounded-card py-3 text-body font-medium transition-colors ${
                visibility === 'private' ? 'bg-accent text-accent-fg' : 'bg-theme-surface text-theme-muted'
              }`}
            >
              <Lock size={15} strokeWidth={2} />
              {t('visibility.private')}
            </button>
          </div>
          <p className="mt-2 text-label text-theme-muted">
            {visibility === 'private' ? t('visibility.privateHint') : t('visibility.publicHint')}
          </p>
        </div>

        {/* 설명 */}
        <div className="flex flex-col gap-1">
          <p className="text-body font-semibold text-theme-primary mb-1">{t('caption.captionLabel')} <span className="text-label font-normal text-theme-muted">{t('caption.captionOptional')}</span></p>
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value.slice(0, CAPTION_MAX_LEN))}
            maxLength={CAPTION_MAX_LEN}
            placeholder={t('caption.captionPlaceholder')}
            rows={5}
            className="resize-none rounded-card bg-theme-surface px-4 py-3 text-theme-primary placeholder-theme-muted outline-none focus:ring-2 focus:ring-accent"
          />
          <p className="text-right text-label text-theme-muted">{caption.length}/{CAPTION_MAX_LEN}</p>
        </div>

        {/* 업로드 전 미리보기 */}
        {items.length > 0 && (
          <div>
            <p className="mb-2 text-body font-semibold text-theme-primary">{t('preview.title')}</p>
            <MediaPreviewBox
              items={items}
              subtitleSource={subtitleSource}
              subtitleLines={subtitleLines}
              subtitleSize={subtitleSize}
              subtitlePosition={subtitlePosition}
              videoFilter={videoFilter}
              filteredPreviewUrl={filteredPreviewUrl}
            />
          </div>
        )}

        {limitError && <p className="text-body text-danger">{limitError}</p>}
        {error && <p className="text-body text-danger">{error}</p>}

        <button onClick={handleUpload} disabled={uploading} className="mt-auto w-full rounded-card bg-accent py-3 font-semibold text-accent-fg disabled:opacity-60">
          {t('caption.uploadStart')}
        </button>
      </div>

    </>
  )
}

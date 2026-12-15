import { Link } from 'react-router-dom'
import { Play } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { HistoryWorkoutPost } from '../../api/types'

interface Props {
  posts: HistoryWorkoutPost[]
}

// 고른 날짜에 내가 올린 인증 영상. 누르면 그 영상 화면으로 간다.
export default function MyDayVideos({ posts }: Props) {
  const { t } = useTranslation('attendance')
  if (posts.length === 0) return null
  return (
    <section className="flex flex-col gap-2" aria-label={t('myDayVideos')}>
      <h3 className="text-label font-semibold text-theme-muted">{t('myDayVideos')}</h3>
      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
        {posts.map((post) => (
          <Link
            key={post.id}
            to={`/posts/${post.id}`}
            aria-label={t('openMyVideo')}
            className="relative aspect-[9/16] w-24 shrink-0 overflow-hidden rounded-card bg-theme-surface2"
          >
            {post.thumbnail_url ? (
              <img src={post.thumbnail_url} alt="" className="absolute inset-0 h-full w-full object-cover" loading="lazy" decoding="async" />
            ) : (
              <video src={post.cdn_url} className="absolute inset-0 h-full w-full object-cover" muted playsInline preload="metadata" />
            )}
            <span className="absolute inset-0 flex items-center justify-center bg-black/25 text-white">
              <Play size={20} fill="currentColor" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  )
}

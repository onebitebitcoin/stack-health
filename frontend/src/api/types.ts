export interface User {
  id: number
  email: string | null
  username: string
  lightning_address: string | null
  avatar_url: string | null
  is_admin: boolean
  app_settings: Record<string, unknown>
}

/** 게시물 공개 범위. private 은 작성자 본인에게만 보이고 피드·공유 링크에서 빠진다. */
export type PostVisibility = 'public' | 'private'

export interface Post {
  id: number
  video_id: number
  user_id: number
  caption: string | null
  tags: string[]
  like_count: number
  view_count: number
  comment_count: number
  is_liked: boolean
  created_at: string
  cdn_url: string
  username: string
  workout_start: string | null
  workout_end: string | null
  share_token: string
  thumbnail_url: string | null
  subtitle_url: string | null
  subtitle_text: string | null
  subtitle_status: string
  avatar_url: string | null
  profile_color: string | null
  visibility: PostVisibility
}

export interface FeedResponse {
  posts: Post[]
  next_cursor: number | null
}

export interface AdminVideo {
  id: number
  user_id: number
  username: string
  r2_key: string
  cdn_url: string
  thumbnail_url: string | null
  duration_sec: number | null
  status: string
  created_at: string
}

export interface AdminUser {
  id: number
  email: string | null
  username: string
  is_banned: boolean
  is_admin: boolean
  auth_provider: 'google' | 'lightning' | 'email'
  video_count: number
  referred_count: number
  referred_by_username: string | null
  lightning_address: string | null
  created_at: string
}

export interface AdminUsersResponse {
  users: AdminUser[]
  total: number
  page: number
  limit: number
  has_next: boolean
}

export interface Comment {
  id: number
  post_id: number
  user_id: number
  parent_id: number | null
  username: string
  avatar_url: string | null
  profile_color: string | null
  content: string
  created_at: string
  like_count: number
  is_liked: boolean
  replies?: Comment[]
}

export interface HistoryWorkoutPost {
  id: number
  cdn_url: string
  like_count: number
  view_count: number
  caption: string | null
  thumbnail_url?: string | null
  subtitle_url?: string | null
  subtitle_text?: string | null
  subtitle_status?: string
}

/** `/history` 의 영상 한 건. 출석 달력 칸 썸네일만 그린다. */
export interface HistoryDayVideo {
  cdn_url: string
  thumbnail_url: string | null
}

export interface HistoryResponse {
  workout_days: Record<string, HistoryDayVideo[]>
}

export interface PublicPost {
  id: number
  cdn_url: string
  like_count: number
  view_count: number
  comment_count: number
  caption: string | null
  created_at: string
  thumbnail_url?: string | null
  subtitle_url?: string | null
  subtitle_text?: string | null
  subtitle_status?: string
}

export interface UserProfile {
  user: {
    id: number
    username: string
    avatar_url: string | null
    created_at: string
  }
  post_count: number
  posts: PublicPost[]
  follower_count: number
  following_count: number
  is_following: boolean
}

export interface FollowUser {
  id: number
  username: string
  avatar_url: string | null
  profile_color: string | null
  is_following: boolean
}

export interface MyStats {
  total_posts: number
}

export type SubtitleLanguage = 'ko' | 'en' | 'auto'

export interface NotificationActor {
  id: number
  username: string
  avatar_url: string | null
  profile_color: string | null
}

export interface AppNotification {
  id: number
  type: 'comment' | 'like' | 'follow'
  post_id: number | null
  comment_id: number | null
  is_read: boolean
  created_at: string
  actor: NotificationActor
}

export interface SurveyQuestion {
  id: string
  type: 'scale' | 'single' | 'multi' | 'text'
  title: string
  description: string | null
  required: boolean
  options: string[] | null
  scale_min: number | null
  scale_max: number | null
  scale_min_label: string | null
  scale_max_label: string | null
}

export interface Survey {
  id: number
  slug: string
  title: string
  description: string | null
  questions: SurveyQuestion[]
  is_active: boolean
  is_open: boolean
  closes_at: string | null
  created_at: string
  updated_at: string
}

export interface SurveyListItem {
  id: number
  slug: string
  title: string
  is_open: boolean
  is_active: boolean
  closes_at: string | null
  response_count: number
  created_at: string
}

export interface SurveyResponse {
  id: number
  answers: Record<string, unknown>
  created_at: string
}

export type SurveyAggregateScaleValue = {
  avg: number
  count: number
  distribution: Record<string, number>
}

export type SurveyAggregateOptionValue = Record<string, number>

export type SurveyAggregateValue = SurveyAggregateScaleValue | SurveyAggregateOptionValue

export type SurveyAggregate = Record<string, SurveyAggregateValue>

// 출석과 오렌지: 출석 1 + 같은 날 영상·사진 인증 1, 하루 최대 2 (docs/orange-tree.md)
export interface AttendanceToday {
  day: string
  checked_in: boolean
  activities: string[]
  memo: string | null
  /** 오늘 출석에 게시물이 연결됐는지 (인증 오렌지를 받았는지) */
  has_proof: boolean
  oranges_today: number
  orange_total: number
  /** 이번 주(월~오늘) 받은 오렌지 — 프로필 나무 열매 */
  week_oranges: number
}

export interface AttendanceCalendarDay {
  day: string
  count: number
  mine: boolean
}

export interface AttendanceCalendar {
  days: AttendanceCalendarDay[]
}

export interface AttendanceRecord {
  user_id: number
  username: string
  avatar_url: string | null
  profile_color: string | null
  activities: string[]
  memo: string | null
  has_proof: boolean
  /** 인증 탭에서 열 수 있는 그날 인증 영상. 비공개 영상뿐이면 null */
  proof_post_id: number | null
  is_me: boolean
}

export interface AttendanceDay {
  total: number
  records: AttendanceRecord[]
  next_offset: number | null
}

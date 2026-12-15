/**
 * 출석 활동 — 단일 소스. 백엔드 `app/services/attendance.py` 의 `ACTIVITIES` 와 순서까지 같다.
 *
 * DB(`attendances.activities`)에는 한글 원본 문자열이 저장된다.
 * 비트코인·일상은 업로드 카테고리(constants/category.ts)와 같은 값이라, 출석 전에 업로드하면
 * 업로드 카테고리가 그대로 출석 활동이 된다.
 */
export const ACTIVITIES = ['독서', '운동', '공부', '일상', '비트코인'] as const
export type Activity = typeof ACTIVITIES[number]

/** 활동 값 → i18n 키(attendance 네임스페이스) */
export const ACTIVITY_LABEL_KEYS: Record<Activity, string> = {
  '독서': 'activity.reading',
  '운동': 'activity.workout',
  '공부': 'activity.study',
  '일상': 'activity.daily',
  '비트코인': 'activity.bitcoin',
}

export const MEMO_MAX_LEN = 300

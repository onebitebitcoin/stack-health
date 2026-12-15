import { pad2 } from '../../utils/calendar'

export const SERVICE_TZ = 'Asia/Seoul'

/** 서비스 기준(한국) 오늘 날짜 YYYY-MM-DD. 서버 응답 전이나 비로그인일 때 쓴다. */
export function kstToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: SERVICE_TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

/** YYYY-MM 에서 delta 달만큼 옮긴 YYYY-MM */
export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`
}

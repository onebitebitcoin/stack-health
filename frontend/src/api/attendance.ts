import client from './client'
import type { AttendanceCalendar, AttendanceDay, AttendanceToday } from './types'

export const attendanceKeys = {
  today: ['attendance', 'today'] as const,
  // 응답에 '내 출석' 여부가 들어 있어서, 로그인한 사람이 바뀌면 다른 캐시를 써야 한다
  calendar: (month: string, userId: number | null) => ['attendance', 'calendar', month, userId ?? 'anon'] as const,
  day: (day: string, userId: number | null) => ['attendance', 'day', day, userId ?? 'anon'] as const,
}

export async function fetchToday(): Promise<AttendanceToday> {
  const res = await client.get<{ data: AttendanceToday }>('/attendance/me/today')
  return res.data.data
}

export async function checkIn(activities: string[], memo: string): Promise<AttendanceToday> {
  const res = await client.post<{ data: AttendanceToday }>('/attendance/me', { activities, memo })
  return res.data.data
}

export async function fetchCalendar(month: string): Promise<AttendanceCalendar> {
  const res = await client.get<{ data: AttendanceCalendar }>('/attendance/calendar', { params: { month } })
  return res.data.data
}

export async function fetchDay(day: string, offset = 0, limit = 5): Promise<AttendanceDay> {
  const res = await client.get<{ data: AttendanceDay }>(`/attendance/days/${day}`, { params: { offset, limit } })
  return res.data.data
}

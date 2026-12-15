import client from './client'
import type { AttendanceCalendar, AttendanceDay, AttendanceToday } from './types'

export const attendanceKeys = {
  today: ['attendance', 'today'] as const,
  calendar: (month: string) => ['attendance', 'calendar', month] as const,
  day: (day: string) => ['attendance', 'day', day] as const,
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

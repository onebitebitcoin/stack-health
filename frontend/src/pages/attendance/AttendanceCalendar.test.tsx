import { act, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import AttendanceCalendar from './AttendanceCalendar'
import { useAuthStore } from '../../store/auth'
import type { User } from '../../api/types'

vi.mock('../../api/client', () => ({ default: { get: vi.fn() } }))

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockClient = await import('../../api/client').then((m) => m.default) as any

beforeEach(() => {
  vi.clearAllMocks()
  useAuthStore.getState().logout()
})

describe('AttendanceCalendar', () => {
  it('로그인한 사람이 바뀌면 달력을 다시 받아 내 출석 오렌지를 보여 준다', async () => {
    // 비로그인 응답에는 mine 이 없고, 로그인 뒤 응답에는 있다
    let calendarCalls = 0
    mockClient.get.mockImplementation((url: string) => {
      if (url === '/history') {
        return Promise.resolve({ data: { data: { year: 2026, month: 12, streak: 0, total_days: 0, workout_days: {} } } })
      }
      calendarCalls += 1
      const mine = calendarCalls > 1
      return Promise.resolve({ data: { data: { month: '2026-12', today: '2026-12-15', days: [{ day: '2026-12-14', count: 3, mine }] } } })
    })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <AttendanceCalendar month="2026-12" today="2026-12-15" selectedDay="2026-12-15" onMonthChange={vi.fn()} onSelectDay={vi.fn()} />
      </QueryClientProvider>,
    )
    expect(await screen.findByText('나 0일 출석')).toBeInTheDocument()
    expect(screen.queryByTestId('calendar-orange')).not.toBeInTheDocument()

    act(() => useAuthStore.getState().login('tok', { id: 1, username: 'boss' } as User))

    await waitFor(() => expect(screen.getAllByTestId('calendar-orange')).toHaveLength(1))
    expect(screen.getByText('나 1일 출석')).toBeInTheDocument()
    expect(calendarCalls).toBe(2)
  })
})

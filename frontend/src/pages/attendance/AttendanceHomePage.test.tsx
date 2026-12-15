import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import toast from 'react-hot-toast'
import AttendanceHomePage from './AttendanceHomePage'
import type { AttendanceToday } from '../../api/types'

vi.mock('../../api/client', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}))
vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
}))
let token: string | null = 'tok'
vi.mock('../../store/auth', () => ({
  useAuthStore: (sel: (s: unknown) => unknown) => sel({ token, user: token ? { id: 1 } : null }),
}))

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockClient = await import('../../api/client').then((m) => m.default) as any

const BASE: AttendanceToday = {
  day: '2026-12-15',
  checked_in: false,
  activities: [],
  memo: null,
  has_proof: false,
  oranges_today: 0,
  streak: 0,
  orange_total: 4,
  week_oranges: 1,
}

function mockApi(today: AttendanceToday) {
  mockClient.get.mockImplementation((url: string) => {
    if (url === '/attendance/me/today') return Promise.resolve({ data: { data: today } })
    if (url === '/attendance/calendar') {
      return Promise.resolve({
        data: { data: { month: '2026-12', today: '2026-12-15', days: [
          { day: '2026-12-14', count: 3, mine: true },
          { day: '2026-12-15', count: 2, mine: false },
        ] } },
      })
    }
    if (url.startsWith('/attendance/days/')) {
      const day = url.split('/').pop()
      return Promise.resolve({
        data: { data: { day, total: 1, next_offset: null, records: [
          { user_id: 9, username: `runner-${day}`, avatar_url: null, profile_color: null, activities: ['운동'], memo: '5km', has_proof: true, is_me: false },
        ] } },
      })
    }
    if (url === '/history') {
      return Promise.resolve({
        data: { data: { year: 2026, month: 12, streak: 1, total_days: 1, workout_days: {
          '2026-12-14': [{ id: 77, cdn_url: 'https://cdn.test/77.mp4', thumbnail_url: 'https://cdn.test/77.jpg', like_count: 0, view_count: 0, caption: null }],
        } } },
      })
    }
    return Promise.reject(new Error(`unexpected ${url}`))
  })
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AttendanceHomePage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  token = 'tok'
  // 첫 화면의 달·선택 날짜는 서버 응답 전에 기기 시계(한국 날짜)로 정해진다
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-15T03:00:00Z'))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('AttendanceHomePage', () => {
  it('활동을 고르기 전에는 출석 버튼이 비활성이다', async () => {
    mockApi(BASE)
    renderPage()
    const submit = await screen.findByRole('button', { name: '활동을 골라 주세요' })
    expect(submit).toBeDisabled()

    await userEvent.click(screen.getByRole('button', { name: /^독서/ }))
    expect(screen.getByRole('button', { name: '출석 완료' })).toBeEnabled()
  })

  it('출석에 성공하면 성공 메시지와 완료 배너를 보여 준다', async () => {
    mockApi(BASE)
    mockClient.post.mockResolvedValue({
      data: { data: { ...BASE, checked_in: true, activities: ['운동'], memo: '5km', oranges_today: 1, streak: 1 } },
    })
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: /^운동/ }))
    await userEvent.type(screen.getByLabelText(/조금 더 자세히/), '5km')
    await userEvent.click(screen.getByRole('button', { name: '출석 완료' }))

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('출석했어요. 오렌지 +1'))
    expect(mockClient.post).toHaveBeenCalledWith('/attendance/me', { activities: ['운동'], memo: '5km' })
    expect(await screen.findByText('오늘 출석 완료')).toBeInTheDocument()
    expect(screen.getByText('운동 · 오늘 오렌지 1개')).toBeInTheDocument()
  })

  it('출석에 실패하면 실패 메시지를 보여 주고 입력을 유지한다', async () => {
    mockApi(BASE)
    mockClient.post.mockRejectedValue(new Error('network'))
    renderPage()
    await userEvent.click(await screen.findByRole('button', { name: /^공부/ }))
    await userEvent.click(screen.getByRole('button', { name: '출석 완료' }))

    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1))
    expect(toast.success).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: /^공부/ })).toHaveAttribute('aria-pressed', 'true')
  })

  it('인증 오렌지를 받기 전에는 추가 안내, 받은 뒤에는 받음 배지를 보여 준다', async () => {
    mockApi({ ...BASE, checked_in: true, activities: ['독서'], oranges_today: 1 })
    const { unmount } = renderPage()
    expect(await screen.findByRole('button', { name: /영상·사진으로 인증하고 오렌지 더 받기/ })).toBeInTheDocument()
    unmount()

    mockApi({ ...BASE, checked_in: true, activities: ['독서'], has_proof: true, oranges_today: 2 })
    renderPage()
    expect(await screen.findByText('오늘 오렌지 받음')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /영상·사진으로 인증하고 오렌지 더 받기/ })).not.toBeInTheDocument()
  })

  it('달력은 내가 출석한 날에만 오렌지를 달고, 날짜를 누르면 그날 기록을 보여 준다', async () => {
    mockApi(BASE)
    renderPage()
    const calendar = await screen.findByTestId('attendance-calendar')
    await waitFor(() => expect(within(calendar).getAllByTestId('calendar-orange')).toHaveLength(1))
    expect(await screen.findByText('runner-2026-12-15')).toBeInTheDocument()

    await userEvent.click(within(calendar).getByRole('button', { name: /12월 14일, 나도 출석/ }))
    expect(await screen.findByText('12월 14일 출석 기록')).toBeInTheDocument()
    expect(await screen.findByText('runner-2026-12-14')).toBeInTheDocument()
  })

  it('인증 영상을 올린 날은 달력 칸에 썸네일이 깔리고, 그날을 고르면 내 영상으로 가는 링크가 나온다', async () => {
    mockApi(BASE)
    renderPage()
    const calendar = await screen.findByTestId('attendance-calendar')
    const day14 = await within(calendar).findByRole('button', { name: /12월 14일, 나도 출석/ })
    await waitFor(() => expect(within(day14).getByTestId('calendar-thumb')).toHaveAttribute('src', 'https://cdn.test/77.jpg'))
    expect(screen.queryByRole('link', { name: '내 인증 영상 보기' })).not.toBeInTheDocument()

    await userEvent.click(day14)
    expect(await screen.findByRole('link', { name: '내 인증 영상 보기' })).toHaveAttribute('href', '/posts/77')
  })

  it('로그인하지 않았으면 출석 대신 로그인 안내를 보여 준다', async () => {
    token = null
    mockApi(BASE)
    renderPage()
    expect(screen.getByText('로그인하고 오늘 출석하기')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '출석 완료' })).not.toBeInTheDocument()
    expect(mockClient.get).not.toHaveBeenCalledWith('/attendance/me/today')
  })
})

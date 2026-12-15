import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import toast from 'react-hot-toast'
import CheckInPage from './CheckInPage'
import type { AttendanceToday } from '../../api/types'

vi.mock('../../api/client', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}))
vi.mock('react-hot-toast', () => ({
  default: { success: vi.fn(), error: vi.fn() },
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
  orange_total: 4,
  week_oranges: 1,
}

function mockToday(today: AttendanceToday) {
  mockClient.get.mockImplementation((url: string) =>
    url === '/attendance/me/today' ? Promise.resolve({ data: { data: today } }) : Promise.reject(new Error(`unexpected ${url}`)),
  )
}

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/check-in']}>
        <Routes>
          <Route path="/check-in" element={<CheckInPage />} />
          <Route path="/" element={<p>출석 홈</p>} />
          <Route path="/upload" element={<p>업로드 화면</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('CheckInPage', () => {
  it('활동을 고르기 전에는 출석 버튼이 비활성이다', async () => {
    mockToday(BASE)
    renderPage()
    expect(await screen.findByRole('button', { name: '활동을 골라 주세요' })).toBeDisabled()

    await userEvent.click(screen.getByRole('radio', { name: /^독서/ }))
    expect(screen.getByRole('button', { name: '출석 완료' })).toBeEnabled()
  })

  it('출석에 성공하면 성공 메시지를 띄우고 출석 홈으로 돌아간다', async () => {
    mockToday(BASE)
    mockClient.post.mockResolvedValue({ data: { data: { ...BASE, checked_in: true, activities: ['운동'], memo: '5km', oranges_today: 1 } } })
    renderPage()
    await userEvent.click(await screen.findByRole('radio', { name: /^운동/ }))
    await userEvent.type(screen.getByLabelText(/조금 더 자세히/), '5km')
    await userEvent.click(screen.getByRole('button', { name: '출석 완료' }))

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('출석했어요. 오렌지 +1'))
    expect(mockClient.post).toHaveBeenCalledWith('/attendance/me', { activities: ['운동'], memo: '5km' })
    expect(await screen.findByText('출석 홈')).toBeInTheDocument()
  })

  it('활동은 하나만 고를 수 있어 다른 활동을 누르면 앞의 선택이 풀린다', async () => {
    mockToday(BASE)
    mockClient.post.mockResolvedValue({ data: { data: { ...BASE, checked_in: true, activities: ['운동'], oranges_today: 1 } } })
    renderPage()
    await userEvent.click(await screen.findByRole('radio', { name: /^독서/ }))
    await userEvent.click(screen.getByRole('radio', { name: /^운동/ }))
    expect(screen.getByRole('radio', { name: /^독서/ })).toHaveAttribute('aria-checked', 'false')
    expect(screen.getByRole('radio', { name: /^운동/ })).toHaveAttribute('aria-checked', 'true')
    await userEvent.click(screen.getByRole('button', { name: '출석 완료' }))
    expect(mockClient.post).toHaveBeenCalledWith('/attendance/me', { activities: ['운동'], memo: '' })
  })

  it('예전에 여러 활동으로 출석했으면 첫 번째 활동만 선택된 채로 열린다', async () => {
    mockToday({ ...BASE, checked_in: true, activities: ['독서', '운동'], oranges_today: 1 })
    renderPage()
    expect(await screen.findByRole('radio', { name: /^독서/ })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByRole('radio', { name: /^운동/ })).toHaveAttribute('aria-checked', 'false')
  })

  it('출석에 실패하면 실패 메시지를 보여 주고 입력을 유지한다', async () => {
    mockToday(BASE)
    mockClient.post.mockRejectedValue(new Error('network'))
    renderPage()
    await userEvent.click(await screen.findByRole('radio', { name: /^공부/ }))
    await userEvent.click(screen.getByRole('button', { name: '출석 완료' }))

    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1))
    expect(toast.success).not.toHaveBeenCalled()
    expect(screen.getByRole('radio', { name: /^공부/ })).toHaveAttribute('aria-checked', 'true')
  })

  it('이미 출석했으면 내용을 채워 둔 수정 화면이 된다', async () => {
    mockToday({ ...BASE, checked_in: true, activities: ['독서'], memo: '책 30쪽', oranges_today: 1 })
    renderPage()
    expect(await screen.findByRole('radio', { name: /^독서/ })).toHaveAttribute('aria-checked', 'true')
    expect(screen.getByLabelText(/조금 더 자세히/)).toHaveValue('책 30쪽')
    expect(screen.getByRole('button', { name: '출석 내용 저장' })).toBeEnabled()
  })

  it('인증 오렌지를 받기 전에는 추가 안내, 받은 뒤에는 받음 배지를 보여 준다', async () => {
    mockToday(BASE)
    const { unmount } = renderPage()
    expect(await screen.findByRole('button', { name: /영상·사진으로 인증하고 오렌지 더 받기/ })).toBeInTheDocument()
    unmount()

    mockToday({ ...BASE, checked_in: true, activities: ['독서'], has_proof: true, oranges_today: 2 })
    renderPage()
    expect(await screen.findByText('오늘 오렌지 받음')).toBeInTheDocument()
  })

  it('영상·사진 올리기를 누르면 고른 활동으로 출석부터 저장하고 업로드 화면으로 간다', async () => {
    mockToday(BASE)
    mockClient.post.mockResolvedValue({ data: { data: { ...BASE, checked_in: true, activities: ['독서'], oranges_today: 1 } } })
    renderPage()
    await userEvent.click(await screen.findByRole('radio', { name: /^독서/ }))
    await userEvent.click(screen.getByRole('button', { name: /영상·사진으로 인증하고 오렌지 더 받기/ }))

    expect(await screen.findByText('업로드 화면')).toBeInTheDocument()
    expect(mockClient.post).toHaveBeenCalledWith('/attendance/me', { activities: ['독서'], memo: '' })
  })
})

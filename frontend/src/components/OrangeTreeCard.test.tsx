import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import OrangeTreeCard from './OrangeTreeCard'

vi.mock('../api/client', () => ({ default: { get: vi.fn() } }))

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockClient = await import('../api/client').then((m) => m.default) as any

function renderCard() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <OrangeTreeCard />
    </QueryClientProvider>,
  )
}

const TODAY = {
  day: '2026-12-15', checked_in: true, activities: ['운동'], memo: null,
  has_proof: true, oranges_today: 2, streak: 3, orange_total: 24, week_oranges: 5,
}

beforeEach(() => vi.clearAllMocks())

describe('OrangeTreeCard', () => {
  it('지금까지 모은 오렌지와 이번 주 오렌지를 보여 준다', async () => {
    mockClient.get.mockResolvedValue({ data: { data: TODAY } })
    renderCard()
    expect(await screen.findByTestId('orange-total')).toHaveTextContent('24개')
    expect(screen.getByTestId('orange-week')).toHaveTextContent('이번 주 5개')
    expect(mockClient.get).toHaveBeenCalledWith('/attendance/me/today')
  })

  it('이번 주 오렌지가 없으면 출석 안내를 보여 준다', async () => {
    mockClient.get.mockResolvedValue({ data: { data: { ...TODAY, week_oranges: 0 } } })
    renderCard()
    expect(await screen.findByTestId('orange-week')).toHaveTextContent('출석하면 이번 주 열매가 열려요')
  })

  it('도움말 버튼으로 오렌지 규칙을 펼친다', async () => {
    mockClient.get.mockResolvedValue({ data: { data: TODAY } })
    renderCard()
    await userEvent.click(screen.getByRole('button', { name: '오렌지를 얻는 방법' }))
    expect(screen.getByText(/하루 최대 2개예요/)).toBeInTheDocument()
  })

  it('불러오지 못하면 에러를 알린다', async () => {
    mockClient.get.mockRejectedValue(new Error('boom'))
    renderCard()
    expect(await screen.findByRole('alert')).toHaveTextContent('오렌지 정보를 불러오지 못했습니다')
  })
})

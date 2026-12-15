import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import UploadPage from './UploadPage'

vi.mock('../api/client', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}))
vi.mock('./upload/StepMedia', () => ({
  default: ({ onNext }: { onNext: () => void }) => <button onClick={onNext}>next</button>,
}))
vi.mock('./upload/StepSubtitle', () => ({
  default: ({ onNext }: { onNext: () => void }) => <button onClick={onNext}>next2</button>,
}))
vi.mock('./upload/StepMeta', () => ({
  default: () => <div data-testid="meta">meta</div>,
}))

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockClient = await import('../api/client').then((m) => m.default) as any

beforeEach(() => {
  vi.clearAllMocks()
  mockClient.get.mockResolvedValue({ data: { data: {} } })
})

describe('UploadPage', () => {
  it('세 단계를 거쳐 글 입력 단계에 닿고, 없어진 챌린지 목록은 부르지 않는다', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <UploadPage />
        </MemoryRouter>
      </QueryClientProvider>,
    )
    await userEvent.click(await screen.findByText('next'))
    await userEvent.click(await screen.findByText('next2'))
    expect(await screen.findByTestId('meta')).toBeInTheDocument()
    const urls = mockClient.get.mock.calls.map((c: unknown[]) => String(c[0]))
    expect(urls.some((u: string) => u.startsWith('/challenges'))).toBe(false)
  })
})

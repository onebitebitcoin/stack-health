import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import FeedPage from './FeedPage'

vi.mock('../api/client', () => ({
  default: { get: vi.fn() },
}))
vi.mock('../components/VideoCard', () => ({
  default: ({ post }: { post: { id: number } }) => <div data-testid="video-card">{post.id}</div>,
}))
vi.mock('../components/CommentSheet', () => ({ default: () => null }))

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockClient = await import('../api/client').then((m) => m.default) as any

function renderAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <FeedPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  mockClient.get.mockResolvedValue({ data: { data: { posts: [{ id: 55 }, { id: 54 }], next_cursor: null } } })
})

describe('FeedPage 시작 영상', () => {
  it('?post= 로 들어오면 그 영상부터 달라고 요청하고 첫 화면에 그 영상을 띄운다', async () => {
    renderAt('/videos?post=55')
    const cards = await screen.findAllByTestId('video-card')
    expect(cards[0]).toHaveTextContent('55')
    expect(mockClient.get).toHaveBeenCalledWith('/feed', { params: { start: 55 } })
  })

  it('post 가 없거나 숫자가 아니면 처음부터 불러온다', async () => {
    renderAt('/videos?post=abc')
    await screen.findAllByTestId('video-card')
    expect(mockClient.get).toHaveBeenCalledWith('/feed', { params: {} })
  })
})

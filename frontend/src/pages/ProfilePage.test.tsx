import { act, fireEvent, render, screen } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import ProfilePage from './ProfilePage'
import { useAuthStore } from '../store/auth'
import type { User } from '../api/types'

vi.mock('../api/client', () => ({
  default: { get: vi.fn(), patch: vi.fn() },
}))
vi.mock('../components/OrangeTreeCard', () => ({ default: () => null }))
vi.mock('../hooks/useUnreadNotifications', () => ({ useUnreadNotifications: () => 0 }))

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockClient = await import('../api/client').then((m) => m.default) as any

function makePosts(count: number) {
  return Array.from({ length: count }, (_, i) => ({
    id: 100 - i,
    cdn_url: `https://cdn.test/${100 - i}.mp4`,
    thumbnail_url: `https://cdn.test/${100 - i}.jpg`,
    caption: null,
    created_at: '2026-01-01T00:00:00Z',
    like_count: 0,
    view_count: 0,
    comment_count: 0,
    visibility: 'public',
  }))
}

function renderWithPosts(count: number) {
  mockClient.get.mockImplementation((url: string) => {
    if (url === '/videos/my-posts') {
      return Promise.resolve({ data: { data: { posts: makePosts(count), has_more: false, week_offset: 0 } } })
    }
    return Promise.resolve({ data: { data: {} } })
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <ProfilePage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  act(() => useAuthStore.getState().login('tok', { id: 1, username: 'me' } as User))
})

describe('ProfilePage 내 영상', () => {
  it('영상이 10개를 넘으면 최근 10개만 보여 주고 더보기를 누르면 10개씩 더 붙인다', async () => {
    renderWithPosts(23)
    expect(await screen.findAllByLabelText('수정')).toHaveLength(10)

    fireEvent.click(screen.getByRole('button', { name: '더보기' }))
    expect(screen.getAllByLabelText('수정')).toHaveLength(20)

    fireEvent.click(screen.getByRole('button', { name: '더보기' }))
    expect(screen.getAllByLabelText('수정')).toHaveLength(23)
    expect(screen.queryByRole('button', { name: '더보기' })).not.toBeInTheDocument()
  })

  it('영상이 10개 이하면 더보기를 보여 주지 않는다', async () => {
    renderWithPosts(10)
    expect(await screen.findAllByLabelText('수정')).toHaveLength(10)
    expect(screen.queryByRole('button', { name: '더보기' })).not.toBeInTheDocument()
  })
})

import { render, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import App from '../App'
import { useAuthStore } from '../store/auth'

vi.mock('../api/client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
  },
}))
vi.mock('../hooks/useVersionCheck', () => ({
  useVersionCheck: () => ({ updateAvailable: false, serverVersion: null }),
}))

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockClient = await import('../api/client').then((m) => m.default) as any

function renderApp() {
  window.history.pushState({}, '', '/')
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  useAuthStore.getState().logout()
  mockClient.get.mockResolvedValue({ data: { data: { month: '2026-12', today: '2026-12-15', days: [], day: '2026-12-15', total: 0, records: [], next_offset: null } } })
})

afterEach(() => vi.unstubAllEnvs())

describe('개발용 자동 로그인', () => {
  it('VITE_DEV_AUTO_LOGIN=true 이면 토큰이 없을 때 dev-login 으로 관리자 로그인한다', async () => {
    vi.stubEnv('VITE_DEV_AUTO_LOGIN', 'true')
    mockClient.post.mockResolvedValue({
      data: { data: { access_token: 'acc', refresh_token: 'ref', user: { id: 1, username: 'boss', is_admin: true } } },
    })
    renderApp()
    await waitFor(() => expect(useAuthStore.getState().token).toBe('acc'))
    expect(mockClient.post).toHaveBeenCalledWith('/auth/dev-login')
    expect(useAuthStore.getState().user?.is_admin).toBe(true)
  })

  it('환경변수가 없으면 dev-login 을 부르지 않는다', async () => {
    renderApp()
    await waitFor(() => expect(mockClient.get).toHaveBeenCalled())
    expect(mockClient.post).not.toHaveBeenCalledWith('/auth/dev-login')
    expect(useAuthStore.getState().token).toBeNull()
  })
})

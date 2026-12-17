import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import UploadPage from './UploadPage'

vi.mock('../api/client', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}))
vi.mock('./upload/StepMedia', () => ({
  MAX_IMAGES: 5,
  IMAGE_CLIP_SECONDS: 3,
  default: ({ onAddFiles, onSubmit, setVisibility }: { onAddFiles: (f: FileList) => void; onSubmit: () => void; setVisibility: (v: string) => void }) => (
    <>
      <button onClick={() => setVisibility('private')}>private</button>
      <button onClick={() => onAddFiles([new File(['x'], 'a.jpg', { type: 'image/jpeg' })] as unknown as FileList)}>add</button>
      <button onClick={onSubmit}>upload</button>
    </>
  ),
}))

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockClient = await import('../api/client').then((m) => m.default) as any

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  URL.createObjectURL = vi.fn(() => 'blob:preview')
  mockClient.get.mockResolvedValue({ data: { data: { status: 'pending' } } })
  mockClient.post.mockResolvedValue({ data: { data: { job_id: 'job-1' } } })
})

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <UploadPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('UploadPage', () => {
  it('미디어만 고르면 바로 올리고, 설명 글은 보내지 않는다', async () => {
    renderPage()
    expect(screen.queryByTestId('step-bar')).not.toBeInTheDocument()

    await userEvent.click(screen.getByText('add'))
    await userEvent.click(screen.getByText('upload'))

    await waitFor(() => expect(mockClient.post).toHaveBeenCalled())
    const [url, form] = mockClient.post.mock.calls[0] as [string, FormData]
    expect(url).toBe('/videos/upload-multi')
    expect(form.get('caption')).toBeNull()
    expect(form.get('visibility')).toBe('public')
    expect(form.getAll('files')).toHaveLength(1)
  })

  it('비공개를 고르면 비공개로 올린다', async () => {
    renderPage()
    await userEvent.click(screen.getByText('add'))
    await userEvent.click(screen.getByText('private'))
    await userEvent.click(screen.getByText('upload'))

    await waitFor(() => expect(mockClient.post).toHaveBeenCalled())
    const [, form] = mockClient.post.mock.calls[0] as [string, FormData]
    expect(form.get('visibility')).toBe('private')
  })
})

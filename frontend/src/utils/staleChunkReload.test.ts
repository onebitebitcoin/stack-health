import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { installStaleChunkReload } from './staleChunkReload'

function fakeWindow() {
  const target = new EventTarget()
  const store = new Map<string, string>()
  const reload = vi.fn()
  const win = {
    addEventListener: target.addEventListener.bind(target),
    sessionStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v) },
    },
    location: { reload },
  } as unknown as Window
  const fire = () => {
    const e = new Event('vite:preloadError', { cancelable: true })
    target.dispatchEvent(e)
    return e
  }
  return { win, reload, fire }
}

describe('installStaleChunkReload', () => {
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-16T00:00:00Z')) })
  afterEach(() => { vi.useRealTimers() })

  it('화면 파일을 못 불러오면 오류를 삼키고 한 번 새로고침한다', () => {
    const { win, reload, fire } = fakeWindow()
    installStaleChunkReload(win)
    const e = fire()
    expect(e.defaultPrevented).toBe(true)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('10초 안에 다시 실패하면 새로고침하지 않고 오류를 그대로 둔다', () => {
    const { win, reload, fire } = fakeWindow()
    installStaleChunkReload(win)
    fire()
    vi.advanceTimersByTime(5_000)
    const second = fire()
    expect(second.defaultPrevented).toBe(false)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('10초가 지나 다시 실패하면 다시 새로고침한다', () => {
    const { win, reload, fire } = fakeWindow()
    installStaleChunkReload(win)
    fire()
    vi.advanceTimersByTime(11_000)
    fire()
    expect(reload).toHaveBeenCalledTimes(2)
  })
})

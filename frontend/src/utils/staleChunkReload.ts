const RELOADED_AT_KEY = 'stale_chunk_reloaded_at'
const RELOAD_GUARD_MS = 10_000

/**
 * 배포(재빌드)로 예전 화면 파일이 지워진 뒤, 이미 열려 있던 앱이 그 파일을 불러오다
 * 404 가 나면 화면이 비어 버린다. Vite 가 그때 내는 vite:preloadError 를 받아
 * 페이지를 한 번 새로고침해 새 빌드를 받게 한다.
 * 새로고침 뒤에도 실패하면 10초 안에는 다시 새로고침하지 않는다(무한 새로고침 방지).
 */
export function installStaleChunkReload(win: Window = window): void {
  win.addEventListener('vite:preloadError', (event) => {
    const last = Number(win.sessionStorage.getItem(RELOADED_AT_KEY) ?? 0)
    if (Date.now() - last < RELOAD_GUARD_MS) return
    win.sessionStorage.setItem(RELOADED_AT_KEY, String(Date.now()))
    event.preventDefault()
    win.location.reload()
  })
}

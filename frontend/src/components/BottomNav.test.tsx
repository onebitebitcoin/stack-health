import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import BottomNav from './BottomNav'
import { useAuthStore } from '../store/auth'
import type { User } from '../api/types'

vi.mock('../hooks/useUnreadNotifications', () => ({ useUnreadNotifications: () => 0 }))

function renderNav() {
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="*" element={<BottomNav />} />
      </Routes>
      <Routes>
        <Route path="/check-in" element={<p>출석 등록 화면</p>} />
        <Route path="/login" element={<p>로그인 화면</p>} />
        <Route path="*" element={null} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  useAuthStore.getState().logout()
})

describe('BottomNav', () => {
  it('+ 버튼은 업로드가 아니라 오늘의 출석 등록 화면으로 간다', async () => {
    useAuthStore.getState().login('tok', { id: 1, username: 'me' } as User)
    renderNav()
    expect(screen.getByRole('link', { name: /인증/ })).toHaveAttribute('href', '/videos')
    await userEvent.click(screen.getByRole('button', { name: '오늘의 출석 등록' }))
    expect(await screen.findByText('출석 등록 화면')).toBeInTheDocument()
  })

  it('로그인하지 않았으면 + 버튼이 로그인 화면으로 간다', async () => {
    renderNav()
    await userEvent.click(screen.getByRole('button', { name: '오늘의 출석 등록' }))
    expect(await screen.findByText('로그인 화면')).toBeInTheDocument()
  })
})

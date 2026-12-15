import { useQuery } from '@tanstack/react-query'
import client from '../../api/client'
import type { HistoryResponse, HistoryWorkoutPost } from '../../api/types'
import { useAuthStore } from '../../store/auth'

/**
 * 이달 내가 올린 인증 영상을 한국 날짜별로 묶어 돌려준다 (`/history`).
 * 키 첫 칸이 'history' 라 업로드·삭제 때 걸어 둔 무효화가 그대로 먹는다.
 */
export function useMyMonthVideos(month: string): Record<string, HistoryWorkoutPost[]> {
  const userId = useAuthStore((s) => s.user?.id ?? null)
  const [year, mon] = month.split('-').map(Number)
  const query = useQuery({
    queryKey: ['history', year, mon, userId],
    queryFn: async () => {
      const res = await client.get<{ data: HistoryResponse }>('/history', { params: { year, month: mon } })
      return res.data.data
    },
    enabled: userId !== null,
  })
  return query.data?.workout_days ?? {}
}

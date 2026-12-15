export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

// 달력은 일요일부터 시작한다. 1일의 요일 칸 위치(0=일 … 6=토)
export function getFirstDayIndex(year: number, month: number): number {
  return new Date(year, month - 1, 1).getDay()
}

export function pad2(n: number): string {
  return n.toString().padStart(2, '0')
}

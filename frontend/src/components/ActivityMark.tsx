import { BookOpen, Dumbbell, PencilLine, Sun } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { SVGProps } from 'react'
import type { Activity } from '../constants/activity'
import LogoMark from './LogoMark'

// 비트코인은 로고 그대로(번개). 나머지는 같은 열매에 활동 모양을 뚫는다.
const GLYPHS: Record<Exclude<Activity, '비트코인'>, LucideIcon> = {
  '독서': BookOpen,
  '운동': Dumbbell,
  '공부': PencilLine,
  '일상': Sun,
}

// 활동마다 감귤류 색을 다르게 한다. 비트코인은 브랜드 오렌지(호출부의 text-accent)를 그대로 쓴다.
// 라임은 잎(--leaf)과 색이 붙어 보여 잎을 진초록으로 낮춘다.
const FRUIT: Record<Exclude<Activity, '비트코인'>, { color: string; leaf?: string }> = {
  '독서': { color: '#F2C230' }, // 레몬
  '운동': { color: '#E5482E' }, // 블러드 오렌지
  '공부': { color: '#9CCB3B', leaf: 'var(--leaf-deep)' }, // 라임
  '일상': { color: '#F08A7E' }, // 자몽
}

// 열매(중심 24,28 · 반지름 14) 안쪽 20×20 칸. 48 좌표계로 줄어들므로 선을 굵게 그려야 뚫린 모양이 보인다.
const GLYPH_BOX = { x: 14, y: 18, size: 20, strokeWidth: 2.6 }

interface ActivityMarkProps extends Omit<SVGProps<SVGSVGElement>, 'ref'> {
  activity: Activity
  size?: number
}

/** 출석 활동 아이콘. 오렌지 로고(LogoMark)와 같은 열매·꼭지·잎에 활동 모양을 뚫어 한 가족으로 보이게 한다. */
export default function ActivityMark({ activity, size = 32, style, ...props }: ActivityMarkProps) {
  if (activity === '비트코인') return <LogoMark size={size} style={style} {...props} />
  const Glyph = GLYPHS[activity]
  const fruit = FRUIT[activity]
  return (
    <LogoMark
      size={size}
      style={{ ...style, color: fruit.color }}
      leafColor={fruit.leaf}
      cutout={
        <Glyph
          x={GLYPH_BOX.x}
          y={GLYPH_BOX.y}
          size={GLYPH_BOX.size}
          strokeWidth={GLYPH_BOX.strokeWidth}
          color="black"
        />
      }
      {...props}
    />
  )
}

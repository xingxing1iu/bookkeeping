import type { Emotion } from './types'

export interface EmotionMeta {
  key: Emotion
  label: string
  color: string
  hint: string
}

export const EMOTIONS: EmotionMeta[] = [
  { key: 'happy', label: '开心', color: '#e8a33d', hint: '花得值' },
  { key: 'impulse', label: '冲动', color: '#df5a3f', hint: '没多想' },
  { key: 'regret', label: '后悔', color: '#8b6fb8', hint: '买完悔' },
  { key: 'necessary', label: '必要', color: '#0f7a63', hint: '不得不' },
]

export function emotionOf(key: string | null | undefined): EmotionMeta | null {
  return EMOTIONS.find((item) => item.key === key) ?? null
}

/** 22:00 - 05:59 视为深夜 */
export function isLateNight(date: Date) {
  const hour = date.getHours()
  return hour >= 22 || hour < 6
}

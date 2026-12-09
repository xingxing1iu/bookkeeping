import { pad } from './date'

export interface DueInfo {
  /** 下次还款日 'YYYY-MM-DD' */
  date: string
  /** 距离今天的天数，0 表示今天 */
  days: number
}

function dateInMonth(year: number, monthIndex: number, day: number) {
  const lastDay = new Date(year, monthIndex + 1, 0).getDate()
  return new Date(year, monthIndex, Math.min(day, lastDay))
}

function toKey(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/**
 * 根据还款日（每月第几天）计算下次还款日期。
 * 当月还款日已过则顺延到下个月，月末不足时取当月最后一天。
 */
export function nextDueDate(dueDay: number, from = new Date()): DueInfo {
  const today = new Date(from.getFullYear(), from.getMonth(), from.getDate())
  let target = dateInMonth(today.getFullYear(), today.getMonth(), dueDay)
  if (target.getTime() < today.getTime()) {
    target = dateInMonth(today.getFullYear(), today.getMonth() + 1, dueDay)
  }
  const days = Math.round((target.getTime() - today.getTime()) / 86400000)
  return { date: toKey(target), days }
}

export function dueLabel(days: number) {
  if (days <= 0) return '今天还款'
  if (days === 1) return '明天还款'
  return `${days} 天后还款`
}

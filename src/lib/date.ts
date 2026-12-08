export function pad(n: number) {
  return String(n).padStart(2, '0')
}

/** 'YYYY-MM-01' */
export function monthKey(year: number, month: number) {
  return `${year}-${pad(month)}-01`
}

export function currentMonthKey() {
  const d = new Date()
  return monthKey(d.getFullYear(), d.getMonth() + 1)
}

export function parseMonth(key: string) {
  return { year: Number(key.slice(0, 4)), month: Number(key.slice(5, 7)) }
}

export function monthLabel(key: string) {
  const { year, month } = parseMonth(key)
  return `${year}年${month}月`
}

export function shiftMonth(key: string, delta: number) {
  const { year, month } = parseMonth(key)
  const d = new Date(year, month - 1 + delta, 1)
  return monthKey(d.getFullYear(), d.getMonth() + 1)
}

/** 返回该月第一天的 'YYYY-MM-DD' 与最后一天的 'YYYY-MM-DD' */
export function monthRange(key: string) {
  const { year, month } = parseMonth(key)
  const lastDay = new Date(year, month, 0).getDate()
  return {
    start: `${year}-${pad(month)}-01`,
    end: `${year}-${pad(month)}-${pad(lastDay)}`,
  }
}

/** 本地时区的今天 'YYYY-MM-DD' */
export function today() {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function isCurrentMonth(key: string) {
  return key === currentMonthKey()
}

const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

/** '12月8日 周一' */
export function dayLabel(dateStr: string) {
  const [y, m, d] = dateStr.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  if (dateStr === today()) return `今天 · ${m}月${d}日`
  const yesterday = new Date()
  yesterday.setDate(yesterday.getDate() - 1)
  if (dateStr === `${yesterday.getFullYear()}-${pad(yesterday.getMonth() + 1)}-${pad(yesterday.getDate())}`) {
    return `昨天 · ${m}月${d}日`
  }
  return `${m}月${d}日 ${WEEKDAYS[date.getDay()]}`
}

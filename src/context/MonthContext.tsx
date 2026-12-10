import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { currentMonthKey } from '../lib/date'

const STORAGE_KEY = 'bookkeeping.month'

interface MonthValue {
  month: string
  setMonth: (month: string) => void
}

const MonthContext = createContext<MonthValue>({
  month: currentMonthKey(),
  setMonth: () => {},
})

function loadMonth() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved && /^\d{4}-\d{2}-01$/.test(saved)) return saved
  } catch {
    // 忽略
  }
  return currentMonthKey()
}

/** 首页、明细、预算、报告共用同一个月份，切换后互相同步 */
export function MonthProvider({ children }: { children: ReactNode }) {
  const [month, setMonthState] = useState(loadMonth)

  const setMonth = useCallback((next: string) => {
    setMonthState(next)
    try {
      localStorage.setItem(STORAGE_KEY, next)
    } catch {
      // 忽略
    }
  }, [])

  return <MonthContext.Provider value={{ month, setMonth }}>{children}</MonthContext.Provider>
}

export function useMonth() {
  return useContext(MonthContext)
}

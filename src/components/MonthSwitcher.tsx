import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { monthKey, parseMonth, shiftMonth } from '../lib/date'

interface Props {
  value: string
  onChange: (month: string) => void
}

export default function MonthSwitcher({ value, onChange }: Props) {
  const { year, month } = parseMonth(value)
  const thisYear = new Date().getFullYear()
  const years: number[] = []
  for (let y = thisYear + 1; y >= thisYear - 5; y -= 1) years.push(y)
  if (!years.includes(year)) years.unshift(year)

  return (
    <div className="flex items-center rounded-full border border-line/80 bg-white px-1 py-1 shadow-card">
      <button
        type="button"
        aria-label="上个月"
        onClick={() => onChange(shiftMonth(value, -1))}
        className="flex h-7 w-7 items-center justify-center rounded-full text-muted transition active:bg-black/5"
      >
        <ChevronLeft size={16} />
      </button>

      <div className="flex items-baseline">
        <select
          value={year}
          aria-label="选择年份"
          onChange={(e) => onChange(monthKey(Number(e.target.value), month))}
          className="num cursor-pointer appearance-none bg-transparent pl-1 pr-0.5 text-[12.5px] font-semibold outline-none"
        >
          {years.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <span className="text-[11px] text-muted">年</span>

        <select
          value={month}
          aria-label="选择月份"
          onChange={(e) => onChange(monthKey(year, Number(e.target.value)))}
          className="num cursor-pointer appearance-none bg-transparent pl-1 pr-0.5 text-[12.5px] font-semibold outline-none"
        >
          {Array.from({ length: 12 }, (_, index) => index + 1).map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </select>
        <span className="pr-0.5 text-[11px] text-muted">月</span>
        <ChevronDown size={13} className="ml-0.5 text-muted" />
      </div>

      <button
        type="button"
        aria-label="下个月"
        onClick={() => onChange(shiftMonth(value, 1))}
        className="flex h-7 w-7 items-center justify-center rounded-full text-muted transition active:bg-black/5"
      >
        <ChevronRight size={16} />
      </button>
    </div>
  )
}

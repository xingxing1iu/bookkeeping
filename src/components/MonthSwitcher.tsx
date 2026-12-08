import { ChevronLeft, ChevronRight } from 'lucide-react'
import { monthLabel, shiftMonth } from '../lib/date'

interface Props {
  value: string
  onChange: (month: string) => void
}

export default function MonthSwitcher({ value, onChange }: Props) {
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
      <span className="num min-w-[76px] text-center text-[12.5px] font-semibold">{monthLabel(value)}</span>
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

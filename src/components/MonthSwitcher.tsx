import { useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import { currentMonthKey, monthKey, parseMonth, shiftMonth } from '../lib/date'

interface Props {
  value: string
  onChange: (month: string) => void
}

export default function MonthSwitcher({ value, onChange }: Props) {
  const { year, month } = parseMonth(value)
  const [open, setOpen] = useState(false)
  const [panelYear, setPanelYear] = useState(year)

  const openPanel = () => {
    setPanelYear(year)
    setOpen(true)
  }

  const pick = (nextYear: number, nextMonth: number) => {
    onChange(monthKey(nextYear, nextMonth))
    setOpen(false)
  }

  const thisYear = new Date().getFullYear()
  const thisMonth = new Date().getMonth() + 1

  return (
    <>
      <div className="flex items-center rounded-full border border-line/80 bg-white px-1 py-1 shadow-card">
        <button
          type="button"
          aria-label="上个月"
          onClick={() => onChange(shiftMonth(value, -1))}
          className="flex h-7 w-7 items-center justify-center rounded-full text-muted transition active:bg-black/5"
        >
          <ChevronLeft size={16} />
        </button>

        <button
          type="button"
          onClick={openPanel}
          aria-label="选择年月"
          className="flex items-center gap-1 rounded-full px-1.5 py-0.5 transition active:bg-black/5"
        >
          <span className="num text-[12.5px] font-semibold">
            {year}年{month}月
          </span>
          <ChevronDown size={13} className="text-muted" />
        </button>

        <button
          type="button"
          aria-label="下个月"
          onClick={() => onChange(shiftMonth(value, 1))}
          className="flex h-7 w-7 items-center justify-center rounded-full text-muted transition active:bg-black/5"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 backdrop-blur-[2px]"
            onClick={() => setOpen(false)}
          >
            <div
              className="w-full max-w-[480px] rounded-t-[28px] bg-paper px-5 pb-[max(22px,env(safe-area-inset-bottom))] pt-5 shadow-[0_-12px_40px_rgba(0,0,0,0.18)]"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-line" />

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  aria-label="上一年"
                  onClick={() => setPanelYear((prev) => prev - 1)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-muted shadow-card active:bg-black/5"
                >
                  <ChevronLeft size={17} />
                </button>

                <div className="flex items-baseline gap-1">
                  <span className="num text-[19px] font-semibold">{panelYear}</span>
                  <span className="text-[12px] text-muted">年</span>
                  {panelYear === thisYear && (
                    <span className="chip ml-1 bg-primary/10 text-primary">今年</span>
                  )}
                </div>

                <button
                  type="button"
                  aria-label="下一年"
                  onClick={() => setPanelYear((prev) => prev + 1)}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-muted shadow-card active:bg-black/5"
                >
                  <ChevronRight size={17} />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-4 gap-2">
                {Array.from({ length: 12 }, (_, index) => index + 1).map((item) => {
                  const active = panelYear === year && item === month
                  const isThisMonth = panelYear === thisYear && item === thisMonth
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => pick(panelYear, item)}
                      className={`relative rounded-2xl py-2.5 text-[13px] transition ${
                        active
                          ? 'bg-primary font-semibold text-white shadow-[0_6px_16px_rgb(var(--primary)/0.28)]'
                          : 'border border-line/80 bg-white text-ink active:bg-black/5'
                      }`}
                    >
                      {item}月
                      {isThisMonth && !active && (
                        <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-primary" />
                      )}
                    </button>
                  )
                })}
              </div>

              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const now = parseMonth(currentMonthKey())
                    pick(now.year, now.month)
                  }}
                  className="btn-ghost flex-1 !py-2.5 text-[12.5px]"
                >
                  回到本月
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="btn-ghost flex-1 !py-2.5 text-[12.5px]"
                >
                  取消
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  )
}

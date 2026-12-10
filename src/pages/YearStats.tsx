import { useEffect, useMemo, useState } from 'react'
import { Loader2, TrendingUp } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { ProgressBar } from '../components/Charts'
import PageHeader from '../components/PageHeader'
import { useLedger } from '../context/LedgerContext'
import { useMonth } from '../context/MonthContext'
import { categoryOf } from '../lib/categories'
import { monthKey } from '../lib/date'
import { fmtMoney, percent } from '../lib/money'
import { supabase } from '../lib/supabase'
import type { Transaction } from '../lib/types'

export default function YearStats() {
  const { current } = useLedger()
  const { month, setMonth } = useMonth()
  const navigate = useNavigate()
  const ledgerId = current?.id ?? null
  const [year, setYear] = useState(() => Number(month.slice(0, 4)))
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!ledgerId) {
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    setError(null)

    supabase
      .from('transactions')
      .select('*')
      .eq('ledger_id', ledgerId)
      .gte('occurred_at', `${year}-01-01`)
      .lte('occurred_at', `${year}-12-31`)
      .order('occurred_at', { ascending: false })
      .then(({ data, error: err }) => {
        if (!active) return
        if (err) setError(err.message)
        else setTransactions((data ?? []) as Transaction[])
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [ledgerId, year])

  const stats = useMemo(() => {
    const monthly = Array.from({ length: 12 }, () => ({ expense: 0, income: 0 }))
    const categories = new Map<string, number>()
    let income = 0
    let expense = 0

    for (const tx of transactions) {
      const monthIndex = Number(tx.occurred_at.slice(5, 7)) - 1
      const amount = Number(tx.amount)
      if (monthIndex < 0 || monthIndex > 11) continue
      if (tx.type === 'expense') {
        monthly[monthIndex].expense += amount
        expense += amount
        categories.set(tx.category, (categories.get(tx.category) ?? 0) + amount)
      } else {
        monthly[monthIndex].income += amount
        income += amount
      }
    }

    const maxExpense = Math.max(...monthly.map((item) => item.expense), 1)
    const topMonth = monthly.reduce(
      (best, item, index) => (item.expense > monthly[best].expense ? index : best),
      0,
    )

    return {
      monthly,
      maxExpense,
      topMonth,
      income,
      expense,
      balance: income - expense,
      slices: [...categories.entries()]
        .map(([name, value]) => ({
          name,
          value,
          color: categoryOf('expense', name).color,
        }))
        .sort((a, b) => b.value - a.value),
    }
  }, [transactions])

  const years = useMemo(() => {
    const now = new Date().getFullYear()
    const list: number[] = []
    for (let item = now + 1; item >= now - 6; item -= 1) list.push(item)
    if (!list.includes(year)) list.unshift(year)
    return list
  }, [year])

  const openMonth = (index: number) => {
    setMonth(monthKey(year, index + 1))
    navigate('/transactions')
  }

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="年度统计"
        subtitle={`${year} 年 · 共 ${transactions.length} 笔记录`}
        back
        right={
          <select
            value={year}
            aria-label="选择年份"
            onChange={(e) => setYear(Number(e.target.value))}
            className="num cursor-pointer rounded-full border border-line/80 bg-white px-3 py-1.5 text-[12.5px] font-semibold shadow-card outline-none"
          >
            {years.map((item) => (
              <option key={item} value={item}>
                {item} 年
              </option>
            ))}
          </select>
        }
      />

      {error && <div className="card px-4 py-3 text-[12.5px] text-expense">加载失败：{error}</div>}

      {loading ? (
        <div className="flex h-[50vh] items-center justify-center text-muted">
          <Loader2 className="animate-spin" size={22} />
        </div>
      ) : transactions.length === 0 ? (
        <section className="card px-5 py-10 text-center">
          <TrendingUp size={26} className="mx-auto text-[#c9cdc6]" />
          <p className="mt-3 text-[13.5px] font-medium">{year} 年还没有记录</p>
          <p className="mt-1.5 text-[12px] text-muted">记几笔之后就能看到全年趋势</p>
        </section>
      ) : (
        <>
          <section className="card home-card relative overflow-hidden p-5">
            <div className="pointer-events-none absolute -right-14 -top-16 h-40 w-40 rounded-full bg-primary/15 blur-2xl" />
            <div className="relative">
              <p className="text-[11.5px] font-medium tracking-wide text-muted">{year} 年结余</p>
              <p
                className={`num mt-1.5 text-[32px] font-semibold tracking-tight ${
                  stats.balance < 0 ? 'text-expense' : 'text-ink'
                }`}
              >
                {fmtMoney(stats.balance)}
              </p>
              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-white/80 px-3.5 py-2.5 ring-1 ring-line/60">
                  <p className="text-[10.5px] text-muted">全年收入</p>
                  <p className="num mt-1 text-[14px] font-semibold text-primary">
                    {fmtMoney(stats.income)}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/80 px-3.5 py-2.5 ring-1 ring-line/60">
                  <p className="text-[10.5px] text-muted">全年支出</p>
                  <p className="num mt-1 text-[14px] font-semibold text-expense">
                    {fmtMoney(stats.expense)}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="card home-card mt-4 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold">月度支出</h2>
              <p className="text-[11px] text-muted">点柱子查看当月明细</p>
            </div>
            <div className="mt-3 flex items-end gap-1.5">
              {stats.monthly.map((item, index) => {
                const height = Math.max(Math.round((item.expense / stats.maxExpense) * 100), 2)
                return (
                  <button
                    key={index}
                    type="button"
                    onClick={() => openMonth(index)}
                    title={`${index + 1}月 支出 ${fmtMoney(item.expense)}`}
                    className="flex flex-1 flex-col items-center gap-1"
                  >
                    <div className="flex h-28 w-full items-end">
                      <span
                        className={`w-full rounded-t-md ${
                          item.expense > 0 ? 'bg-gradient-to-t from-primary/35 to-primary' : 'bg-line'
                        }`}
                        style={{ height: `${height}%` }}
                      />
                    </div>
                    <span
                      className={`text-[10px] ${
                        index + 1 === Number(month.slice(5, 7)) && year === Number(month.slice(0, 4))
                          ? 'font-semibold text-primary'
                          : 'text-muted'
                      }`}
                    >
                      {index + 1}
                    </span>
                  </button>
                )
              })}
            </div>
            <p className="mt-2 text-[11px] text-muted">
              支出最高的月份是 {stats.topMonth + 1} 月（{fmtMoney(stats.monthly[stats.topMonth].expense)}），
              月均 {fmtMoney(stats.expense / 12)}
            </p>
          </section>

          <section className="card home-card mt-4 p-5">
            <h2 className="text-[14px] font-semibold">全年支出构成</h2>
            <div className="mt-3 space-y-3">
              {stats.slices.slice(0, 6).map((slice) => (
                <div key={slice.name}>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-[12.5px]">
                      <span className="h-2 w-2 rounded-full" style={{ background: slice.color }} />
                      {slice.name}
                    </span>
                    <span className="num text-[12px] font-semibold">
                      {fmtMoney(slice.value)}
                      <span className="ml-1 text-[10.5px] font-normal text-muted">
                        {percent(slice.value, stats.expense)}%
                      </span>
                    </span>
                  </div>
                  <div className="mt-1.5">
                    <ProgressBar value={slice.value} max={stats.expense} color={slice.color} height={5} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="card home-card mt-4 p-5">
            <h2 className="text-[14px] font-semibold">全年小结</h2>
            <ul className="mt-2.5 space-y-2 text-[12.5px] leading-relaxed text-muted">
              <li>
                储蓄率 {stats.income > 0 ? `${percent(stats.balance, stats.income)}%` : '—'}
                {stats.balance < 0 && '（全年支出超过收入）'}
              </li>
              <li>
                {stats.balance >= 0
                  ? `平均每天花 ${fmtMoney(stats.expense / 365)}，每月净存 ${fmtMoney(stats.balance / 12)}`
                  : `平均每天花 ${fmtMoney(stats.expense / 365)}，建议先压一压非必要开销`}
              </li>
              <li>点上方任意柱子，可以直接跳到那个月的明细</li>
            </ul>
          </section>
        </>
      )}
    </div>
  )
}

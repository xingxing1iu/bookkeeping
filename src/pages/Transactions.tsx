import { useEffect, useMemo, useState } from 'react'
import { FileUp, Loader2, ReceiptText } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import MonthSwitcher from '../components/MonthSwitcher'
import PageHeader from '../components/PageHeader'
import TransactionItem from '../components/TransactionItem'
import { useLedger } from '../context/LedgerContext'
import { useMonth } from '../context/MonthContext'
import { dayLabel, monthRange } from '../lib/date'
import { fmtMoney } from '../lib/money'
import { supabase } from '../lib/supabase'
import type { Transaction } from '../lib/types'

type Filter = 'all' | 'expense' | 'income'

export default function Transactions() {
  const navigate = useNavigate()
  const { current, canEdit } = useLedger()
  const ledgerId = current?.id ?? null
  const [searchParams] = useSearchParams()
  const monthParam = searchParams.get('month') ?? ''
  const { month, setMonth } = useMonth()

  // 从导入页/年度统计带过来的月份，同步到全局月份
  useEffect(() => {
    if (/^\d{4}-\d{2}-01$/.test(monthParam)) setMonth(monthParam)
  }, [monthParam, setMonth])
  const [filter, setFilter] = useState<Filter>('all')
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!ledgerId) { setLoading(false); return }
    let active = true
    setLoading(true)
    setError(null)
    const { start, end } = monthRange(month)

    supabase
      .from('transactions')
      .select('*')
      .eq('ledger_id', ledgerId)
      .gte('occurred_at', start)
      .lte('occurred_at', end)
      .order('occurred_at', { ascending: false })
      .order('created_at', { ascending: false })
      .then(({ data, error: err }) => {
        if (!active) return
        if (err) setError(err.message)
        else setTransactions((data ?? []) as Transaction[])
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [month, ledgerId])

  const totals = useMemo(() => {
    let expense = 0
    let income = 0
    for (const tx of transactions) {
      if (tx.type === 'expense') expense += Number(tx.amount)
      else income += Number(tx.amount)
    }
    return { expense, income }
  }, [transactions])

  const groups = useMemo(() => {
    const filtered = transactions.filter((tx) => filter === 'all' || tx.type === filter)
    const map = new Map<string, Transaction[]>()
    for (const tx of filtered) {
      const list = map.get(tx.occurred_at)
      if (list) list.push(tx)
      else map.set(tx.occurred_at, [tx])
    }
    return [...map.entries()]
  }, [transactions, filter])

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="明细"
        subtitle="每一笔都算数"
        right={
          <div className="flex items-center gap-2">
            {canEdit && (
              <button
                type="button"
                onClick={() => navigate('/import')}
                className="flex h-9 items-center gap-1 rounded-full border border-line/80 bg-white px-3 text-[12px] text-muted transition active:bg-black/5"
              >
                <FileUp size={14} />
                导入
              </button>
            )}
            <MonthSwitcher value={month} onChange={setMonth} />
          </div>
        }
      />

      <div className="mb-4 flex gap-2">
        {(
          [
            ['all', '全部'],
            ['expense', '支出'],
            ['income', '收入'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={`chip ${
              filter === value
                ? 'bg-ink text-white'
                : 'border border-line/80 bg-white text-muted'
            }`}
          >
            {label}
          </button>
        ))}
        <div className="ml-auto flex items-center gap-2 text-[11.5px] text-muted">
          <span className="num">支出 {fmtMoney(totals.expense)}</span>
          <span className="text-line">|</span>
          <span className="num">收入 {fmtMoney(totals.income)}</span>
        </div>
      </div>

      {loading ? (
        <div className="flex h-[50vh] items-center justify-center text-muted">
          <Loader2 className="animate-spin" size={22} />
        </div>
      ) : error ? (
        <div className="card px-4 py-6 text-center text-[12.5px] text-expense">
          加载失败：{error}
        </div>
      ) : groups.length === 0 ? (
        <div className="card px-5 py-14 text-center">
          <ReceiptText size={26} className="mx-auto text-[#c9cdc6]" />
          <p className="mt-3 text-[13px] font-medium">这个月还没有记录</p>
          <p className="mt-1 text-[12px] text-muted">
            {canEdit ? '点底部的「记一笔」开始吧' : '当前账本由对方维护，你只能查看'}
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map(([date, list]) => {
            const dayExpense = list
              .filter((tx) => tx.type === 'expense')
              .reduce((sum, tx) => sum + Number(tx.amount), 0)
            return (
              <section key={date}>
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <h2 className="text-[12px] font-medium text-muted">{dayLabel(date)}</h2>
                  {dayExpense > 0 && (
                    <span className="num text-[11.5px] text-muted">支出 {fmtMoney(dayExpense)}</span>
                  )}
                </div>
                <div className="card divide-y divide-line/70 px-4 py-1">
                  {list.map((tx) => (
                    <TransactionItem key={tx.id} tx={tx} />
                  ))}
                </div>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import {
  ArrowDownLeft,
  ArrowUpRight,
  Brain,
  ChevronRight,
  CreditCard as CreditCardIcon,
  Loader2,
  LogIn,
  PiggyBank,
  ReceiptText,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useMonth } from '../context/MonthContext'
import { DonutChart, ProgressBar } from '../components/Charts'
import MonthSwitcher from '../components/MonthSwitcher'
import TransactionItem from '../components/TransactionItem'
import { useLedger } from '../context/LedgerContext'
import { categoryOf } from '../lib/categories'
import { monthRange, parseMonth } from '../lib/date'
import { fmtMoney, percent } from '../lib/money'
import { sendNotification, notifyPermission } from '../lib/notify'
import { dueLabel, nextDueDate } from '../lib/reminders'
import { supabase } from '../lib/supabase'
import type { Budget, CreditCard, Transaction } from '../lib/types'

function greeting() {
  const hour = new Date().getHours()
  if (hour < 6) return '夜深了'
  if (hour < 11) return '早上好'
  if (hour < 14) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

export default function Dashboard() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const { current } = useLedger()
  const ledgerId = current?.id ?? null
  const { month, setMonth } = useMonth()
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [cards, setCards] = useState<CreditCard[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!ledgerId) { setLoading(false); return }
    let active = true
    setLoading(true)
    setError(null)
    const { start, end } = monthRange(month)

    Promise.all([
      supabase
        .from('transactions')
        .select('*')
        .eq('ledger_id', ledgerId)
        .gte('occurred_at', start)
        .lte('occurred_at', end)
        .order('occurred_at', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase.from('budgets').select('*').eq('ledger_id', ledgerId).eq('month', month),
      supabase.from('credit_cards').select('*').eq('ledger_id', ledgerId).eq('active', true),
    ]).then(([txRes, budgetRes, cardRes]) => {
      if (!active) return
      if (txRes.error || budgetRes.error || cardRes.error) {
        setError((txRes.error ?? budgetRes.error ?? cardRes.error)?.message ?? '加载失败')
      } else {
        setTransactions((txRes.data ?? []) as Transaction[])
        setBudgets((budgetRes.data ?? []) as Budget[])
        setCards((cardRes.data ?? []) as CreditCard[])
      }
      setLoading(false)
    })

    return () => {
      active = false
    }
  }, [month, ledgerId])

  const summary = useMemo(() => {
    let expense = 0
    let income = 0
    const byCategory = new Map<string, number>()

    for (const tx of transactions) {
      const amount = Number(tx.amount)
      if (tx.type === 'expense') {
        expense += amount
        byCategory.set(tx.category, (byCategory.get(tx.category) ?? 0) + amount)
      } else {
        income += amount
      }
    }

    const slices = [...byCategory.entries()]
      .map(([name, value]) => ({ name, value, color: categoryOf('expense', name).color }))
      .sort((a, b) => b.value - a.value)

    return { expense, income, balance: income - expense, slices }
  }, [transactions])

  const soonCards = useMemo(
    () =>
      cards
        .map((card) => ({ card, due: nextDueDate(card.due_day) }))
        .filter((item) => item.due.days <= 7)
        .sort((a, b) => a.due.days - b.due.days),
    [cards],
  )

  // 打开应用时对 3 天内到期的卡片发一次本地通知
  useEffect(() => {
    if (notifyPermission() !== 'granted') return
    for (const item of soonCards) {
      if (item.due.days > 3) continue
      const key = `bookkeeping.notified.${item.card.id}.${item.due.date}`
      try {
        if (localStorage.getItem(key)) continue
      } catch {
        continue
      }
      sendNotification(
        '信用卡还款提醒',
        `${item.card.name} · ${dueLabel(item.due.days)}（${item.due.date}）`,
        key,
      )
      try {
        localStorage.setItem(key, '1')
      } catch {
        // 忽略
      }
    }
  }, [soonCards])

  const totalBudget = Number(budgets.find((b) => b.category === '')?.amount ?? 0)
  const remain = totalBudget - summary.expense
  const used = percent(summary.expense, totalBudget)

  if (loading) {
    return (
      <div className="flex h-[70vh] items-center justify-center text-muted">
        <Loader2 className="animate-spin" size={22} />
      </div>
    )
  }

  return (
    <div className="animate-fade-up">
      <header className="mb-5 flex items-start justify-between">
        <div className="min-w-0">
          <p className="truncate text-[11.5px] font-medium tracking-wide text-muted">
            {current?.name ?? '小账本'}
            {current?.role === 'viewer' && ' · 只读'}
          </p>
          <h1 className="mt-1 text-[23px] font-semibold tracking-tight">
            {greeting()}
            {(session?.user.user_metadata?.display_name as string | undefined)?.trim()
              ? `，${(session?.user.user_metadata?.display_name as string).trim()}`
              : ''}
          </h1>
        </div>
        <MonthSwitcher value={month} onChange={setMonth} />
      </header>

      {error && (
        <div className="card mb-4 px-4 py-3 text-[12.5px] text-expense">
          数据加载失败：{error}
        </div>
      )}

      {!session && (
        <section className="card home-card mb-4 flex items-center gap-3 p-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <LogIn size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px] font-medium">登录后开始记账</p>
            <p className="mt-0.5 text-[11px] text-muted">数据同步到你的账号，换手机也不丢</p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="btn-primary w-auto shrink-0 !px-3.5 !py-2 text-[12px]"
          >
            登录
          </button>
        </section>
      )}

      <section
        className="relative overflow-hidden rounded-[26px] border border-white/70 p-5 shadow-[0_18px_40px_rgb(var(--primary)/0.12)]"
        style={{
          background:
            'linear-gradient(145deg, #ffffff 0%, rgb(var(--primary) / 0.08) 55%, rgb(var(--primary) / 0.18) 100%)',
        }}
      >
        <div className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full border border-primary/20" />
        <div className="pointer-events-none absolute -right-3 -top-3 h-20 w-20 rounded-full bg-primary/10" />
        <div className="pointer-events-none absolute -bottom-14 -left-10 h-32 w-32 rounded-full bg-white/60 blur-2xl" />

        <div className="relative">
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-1.5 text-[11.5px] font-medium tracking-wide text-muted">
              <Wallet size={13} className="text-primary" />
              本月结余
            </p>
            <span className="shrink-0 rounded-full bg-white/70 px-2 py-0.5 text-[10.5px] text-muted ring-1 ring-white/70">
              {parseMonth(month).year}年{parseMonth(month).month}月 · {transactions.length} 笔
            </span>
          </div>

          <p
            className={`num mt-2 text-[34px] font-semibold tracking-tight ${
              summary.balance < 0 ? 'text-expense' : 'text-ink'
            }`}
          >
            {fmtMoney(summary.balance)}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <div className="flex items-center gap-2.5 rounded-2xl bg-white/75 px-3 py-2.5 ring-1 ring-white/70">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <ArrowDownLeft size={14} />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] text-muted">收入</p>
                <p className="num truncate text-[13.5px] font-semibold text-primary">
                  {fmtMoney(summary.income)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2.5 rounded-2xl bg-white/75 px-3 py-2.5 ring-1 ring-white/70">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#df5a3f]/10 text-expense">
                <ArrowUpRight size={14} />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] text-muted">支出</p>
                <p className="num truncate text-[13.5px] font-semibold text-expense">
                  {fmtMoney(summary.expense)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {soonCards.length > 0 && (
        <section className="card home-card mt-4 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CreditCardIcon size={16} className="text-primary" />
              <h2 className="text-[14px] font-semibold">还款提醒</h2>
            </div>
            <Link to="/cards" className="flex items-center text-[12px] text-muted">
              管理
              <ChevronRight size={14} />
            </Link>
          </div>
          <div className="mt-2 divide-y divide-line/70">
            {soonCards.map(({ card, due }) => (
              <div key={card.id} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-medium">{card.name}</p>
                  <p className="num mt-0.5 text-[11.5px] text-muted">还款日 {due.date}</p>
                </div>
                <span
                  className={`chip ${
                    due.days <= 3 ? 'bg-expense/10 text-expense' : 'bg-primary/10 text-primary'
                  }`}
                >
                  {dueLabel(due.days)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="card home-card mt-4 p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <PiggyBank size={16} className="text-primary" />
            <h2 className="text-[14px] font-semibold">本月预算</h2>
          </div>
          <Link to="/budget" className="flex items-center text-[12px] text-muted">
            {totalBudget > 0 ? '查看' : '去设置'}
            <ChevronRight size={14} />
          </Link>
        </div>

        {totalBudget > 0 ? (
          <>
            <div className="mt-3 flex items-baseline justify-between">
              <p className="num text-[13px] text-muted">
                已用 {fmtMoney(summary.expense)} / {fmtMoney(totalBudget)}
              </p>
              <p className={`num text-[12.5px] font-semibold ${remain < 0 ? 'text-expense' : 'text-primary'}`}>
                {remain < 0 ? `超支 ${fmtMoney(Math.abs(remain))}` : `剩余 ${fmtMoney(remain)}`}
              </p>
            </div>
            <div className="mt-2.5">
              <ProgressBar value={summary.expense} max={totalBudget} color={remain < 0 ? '#df5a3f' : '#0f7a63'} />
            </div>
            <p className="mt-1.5 text-[11px] text-muted">已使用 {used}%</p>
          </>
        ) : (
          <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
            {!current || current.role === 'owner'
              ? '还没有设置本月预算，设一个目标更容易控制开销。'
              : '对方还没有设置本月预算。'}
          </p>
        )}
      </section>

      <section className="card home-card mt-4 p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-[14px] font-semibold">支出构成</h2>
          <Link to="/transactions" className="flex items-center text-[12px] text-muted">
            明细
            <ChevronRight size={14} />
          </Link>
        </div>

        {summary.slices.length === 0 ? (
          <div className="py-8 text-center">
            <Sparkles size={20} className="mx-auto text-[#c9cdc6]" />
            <p className="mt-2 text-[12.5px] text-muted">本月还没有支出记录</p>
          </div>
        ) : (
          <div className="mt-4 flex items-center gap-5">
            <DonutChart slices={summary.slices} total={summary.expense} />
            <div className="min-w-0 flex-1 space-y-2.5">
              {summary.slices.slice(0, 4).map((slice) => (
                <div key={slice.name} className="flex items-center gap-2">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ background: slice.color }}
                  />
                  <span className="min-w-0 flex-1 truncate text-[12px] text-muted">{slice.name}</span>
                  <span className="num text-[12px] font-semibold">{fmtMoney(slice.value)}</span>
                </div>
              ))}
              {summary.slices.length > 4 && (
                <p className="text-[11px] text-muted">等 {summary.slices.length} 个分类</p>
              )}
            </div>
          </div>
        )}
      </section>

      <Link to="/insights" className="card home-card mt-4 flex items-center gap-3 p-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <Brain size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-medium">消费心理报告</p>
          <p className="mt-0.5 text-[11px] text-muted">看看这个月的钱花在什么情绪上</p>
        </div>
        <ChevronRight size={15} className="text-[#c9cdc6]" />
      </Link>

      <Link to="/year" className="card home-card mt-3 flex items-center gap-3 p-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <TrendingUp size={17} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13.5px] font-medium">年度统计</p>
          <p className="mt-0.5 text-[11px] text-muted">全年收支与月度趋势</p>
        </div>
        <ChevronRight size={15} className="text-[#c9cdc6]" />
      </Link>

      <section className="card home-card mt-4 p-5">
        <div className="mb-1 flex items-center justify-between">
          <h2 className="text-[14px] font-semibold">最近记录</h2>
          <Link to="/transactions" className="flex items-center text-[12px] text-muted">
            全部
            <ChevronRight size={14} />
          </Link>
        </div>

        {transactions.length === 0 ? (
          <div className="py-8 text-center">
            <ReceiptText size={22} className="mx-auto text-[#c9cdc6]" />
            <p className="mt-2 text-[12.5px] text-muted">
              {current?.role === 'owner' ? '点击下方「记一笔」开始记录' : '这个账本还没有记录'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-line/70">
            {transactions.slice(0, 5).map((tx) => (
              <TransactionItem key={tx.id} tx={tx} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

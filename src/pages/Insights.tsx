import { useEffect, useMemo, useState } from 'react'
import { Brain, Loader2, Moon, Sparkles } from 'lucide-react'
import { DonutChart, ProgressBar } from '../components/Charts'
import MonthSwitcher from '../components/MonthSwitcher'
import PageHeader from '../components/PageHeader'
import { useLedger } from '../context/LedgerContext'
import { useMonth } from '../context/MonthContext'
import { monthLabel, monthRange } from '../lib/date'
import { EMOTIONS, isLateNight } from '../lib/emotions'
import { fmtMoney, percent, fmtAmount } from '../lib/money'
import { supabase } from '../lib/supabase'
import type { Emotion, Transaction } from '../lib/types'

const EMPTY_STATS = (): Record<Emotion, { count: number; amount: number }> => ({
  happy: { count: 0, amount: 0 },
  impulse: { count: 0, amount: 0 },
  regret: { count: 0, amount: 0 },
  necessary: { count: 0, amount: 0 },
})

export default function Insights() {
  const { current } = useLedger()
  const ledgerId = current?.id ?? null
  const { month, setMonth } = useMonth()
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
      .eq('type', 'expense')
      .gte('occurred_at', start)
      .lte('occurred_at', end)
      .then(({ data, error: err }) => {
        if (!active) return
        if (err) setError(err.message)
        else setTransactions((data ?? []) as Transaction[])
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [ledgerId, month])

  const stats = useMemo(() => {
    const byEmotion = EMPTY_STATS()
    let totalExpense = 0
    let taggedAmount = 0
    let taggedCount = 0
    let nightAmount = 0
    let impulseNightCount = 0
    let impulseNightAmount = 0
    const impulseCategories = new Map<string, number>()

    for (const tx of transactions) {
      const amount = Number(tx.amount)
      totalExpense += amount
      const emotion = tx.emotion
      if (!emotion || !(emotion in byEmotion)) continue

      taggedCount += 1
      taggedAmount += amount
      byEmotion[emotion].count += 1
      byEmotion[emotion].amount += amount

      if (isLateNight(new Date(tx.created_at))) {
        nightAmount += amount
        if (emotion === 'impulse') {
          impulseNightCount += 1
          impulseNightAmount += amount
        }
      }
      if (emotion === 'impulse') {
        impulseCategories.set(tx.category, (impulseCategories.get(tx.category) ?? 0) + amount)
      }
    }

    return {
      byEmotion,
      totalExpense,
      taggedAmount,
      taggedCount,
      nightAmount,
      impulseNightCount,
      impulseNightAmount,
      expenseCount: transactions.length,
      impulseCategories: [...impulseCategories.entries()].sort((a, b) => b[1] - a[1]),
    }
  }, [transactions])

  const insights = useMemo(() => {
    const list: string[] = []
    const { byEmotion, taggedAmount, taggedCount, expenseCount, impulseNightCount } = stats
    if (taggedCount === 0) return list

    const impulse = byEmotion.impulse
    if (impulse.count > 0) {
      const nightShare = percent(impulseNightCount, impulse.count)
      list.push(
        `冲动消费 ${impulse.count} 笔，共 ${fmtMoney(impulse.amount)}；其中 ${nightShare}% 发生在深夜（22:00–6:00）。`,
      )
    } else {
      list.push('本月没有标记为「冲动」的支出，控制得不错。')
    }

    const regret = byEmotion.regret
    if (regret.count > 0) {
      list.push(
        `有 ${regret.count} 笔支出让你后悔，合计 ${fmtMoney(regret.amount)}，平均每笔 ${fmtMoney(regret.amount / regret.count)}。`,
      )
    }

    const necessary = byEmotion.necessary
    list.push(
      `必要支出占已标记金额的 ${percent(necessary.amount, taggedAmount)}%，其余是情绪型消费。`,
    )

    const happy = byEmotion.happy
    if (happy.count > 0) {
      list.push(`开心消费 ${happy.count} 笔，平均 ${fmtMoney(happy.amount / happy.count)}/笔。`)
    }

    const untagged = expenseCount - taggedCount
    if (untagged > 0) list.push(`还有 ${untagged} 笔支出没有打标签，补上后报告会更准。`)

    return list
  }, [stats])

  const slices = EMOTIONS.map((item) => ({
    name: item.label,
    value: stats.byEmotion[item.key].amount,
    color: item.color,
  })).filter((slice) => slice.value > 0)

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="消费心理报告"
        subtitle={monthLabel(month)}
        back
        right={<MonthSwitcher value={month} onChange={setMonth} />}
      />

      {error && <div className="card px-4 py-3 text-[12.5px] text-expense">加载失败：{error}</div>}

      {loading ? (
        <div className="flex h-[50vh] items-center justify-center text-muted">
          <Loader2 className="animate-spin" size={22} />
        </div>
      ) : stats.taggedCount === 0 ? (
        <section className="card px-5 py-10 text-center">
          <Brain size={26} className="mx-auto text-[#c9cdc6]" />
          <p className="mt-3 text-[13.5px] font-medium">这个月还没有情绪标签</p>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
            记账时给支出选一个「开心 / 冲动 / 后悔 / 必要」，
            <br />
            月底就能看到自己的消费心理画像。
          </p>
        </section>
      ) : (
        <>
          <section className="card p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold">情绪构成</h2>
              <p className="num text-[11.5px] text-muted">
                已标记 {stats.taggedCount}/{stats.expenseCount} 笔
              </p>
            </div>
            <div className="mt-4 flex items-center gap-5">
              <DonutChart slices={slices} total={stats.taggedAmount} caption="已标记支出" />
              <div className="min-w-0 flex-1 space-y-2.5">
                {EMOTIONS.filter((item) => stats.byEmotion[item.key].count > 0).map((item) => {
                  const value = stats.byEmotion[item.key]
                  return (
                    <div key={item.key} className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ background: item.color }}
                      />
                      <span className="w-9 shrink-0 text-[12px] text-muted">{item.label}</span>
                      <span className="num min-w-0 flex-1 truncate text-[11px] text-muted">
                        {value.count} 笔
                      </span>
                      <span className="num shrink-0 text-[12px] font-semibold">
                        {fmtMoney(value.amount)}
                      </span>
                    </div>
                  )
                })}
              </div>
            </div>
          </section>

          <section className="card mt-4 p-5">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-primary" />
              <h2 className="text-[14px] font-semibold">本月洞察</h2>
            </div>
            <ul className="mt-3 space-y-2.5">
              {insights.map((text) => (
                <li key={text} className="flex gap-2 text-[12.5px] leading-relaxed text-muted">
                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-primary" />
                  {text}
                </li>
              ))}
            </ul>
          </section>

          {stats.impulseNightCount > 0 && (
            <section className="card mt-4 p-5">
              <div className="flex items-center gap-2">
                <Moon size={16} className="text-[#8b6fb8]" />
                <h2 className="text-[14px] font-semibold">深夜冲动</h2>
              </div>
              <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
                22 点后你更容易冲动下单：{stats.impulseNightCount} 笔，共{' '}
                {fmtMoney(stats.impulseNightAmount)}。深夜把想买的东西先放购物车，第二天再看。
              </p>
            </section>
          )}

          {stats.impulseCategories.length > 0 && (
            <section className="card mt-4 p-5">
              <h2 className="text-[14px] font-semibold">冲动消费花在哪</h2>
              <div className="mt-3 space-y-3">
                {stats.impulseCategories.slice(0, 4).map(([name, amount]) => (
                  <div key={name}>
                    <div className="flex items-center justify-between">
                      <span className="text-[12.5px]">{name}</span>
                      <span className="num text-[12px] font-semibold">{fmtMoney(amount)}</span>
                    </div>
                    <div className="mt-1.5">
                      <ProgressBar
                        value={amount}
                        max={stats.byEmotion.impulse.amount}
                        color="#df5a3f"
                        height={5}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="card mt-4 p-5">
            <h2 className="text-[14px] font-semibold">本月已标记支出</h2>
            <p className="num mt-2 text-[22px] font-semibold">{fmtMoney(stats.taggedAmount)}</p>
            <p className="mt-1 text-[11.5px] text-muted">
              占本月总支出 {percent(stats.taggedAmount, stats.totalExpense)}%，深夜消费{' '}
              {fmtMoney(stats.nightAmount)}
            </p>
            <div className="mt-2.5">
              <ProgressBar
                value={stats.taggedAmount}
                max={stats.totalExpense}
                color="#0f7a63"
                height={6}
              />
            </div>
          </section>

          <p className="mt-5 px-2 text-center text-[11px] leading-relaxed text-muted">
            报告基于你记账时的情绪标签和记账时间（22:00–6:00 视为深夜），
            共 {stats.expenseCount} 笔支出、合计 ¥{fmtAmount(stats.totalExpense)}。
          </p>
        </>
      )}
    </div>
  )
}

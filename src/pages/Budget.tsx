import { useEffect, useMemo, useState } from 'react'
import { Check, Loader2 } from 'lucide-react'
import MonthSwitcher from '../components/MonthSwitcher'
import PageHeader from '../components/PageHeader'
import { ProgressBar } from '../components/Charts'
import { useAuth } from '../context/AuthContext'
import { useLedger } from '../context/LedgerContext'
import { useCategories } from '../context/CategoryContext'
import { useMonth } from '../context/MonthContext'
import { categoriesOf } from '../lib/categories'
import { monthRange } from '../lib/date'
import { fmtMoney, sanitizeAmount } from '../lib/money'
import { supabase } from '../lib/supabase'
import type { Budget, Transaction } from '../lib/types'

export default function BudgetPage() {
  // 订阅自定义分类，保证预算里能出现新增的分类
  useCategories()
  const { session } = useAuth()
  const { current, canEdit } = useLedger()
  const ledgerId = current?.id ?? null
  const { month, setMonth } = useMonth()
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [saved, setSaved] = useState<Budget[]>([])
  const [spending, setSpending] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [toast, setToast] = useState(false)

  useEffect(() => {
    if (!ledgerId) { setLoading(false); return }
    let active = true
    setLoading(true)
    setError(null)
    const { start, end } = monthRange(month)

    Promise.all([
      supabase.from('budgets').select('*').eq('ledger_id', ledgerId).eq('month', month),
      supabase
        .from('transactions')
        .select('*')
        .eq('ledger_id', ledgerId)
        .eq('type', 'expense')
        .gte('occurred_at', start)
        .lte('occurred_at', end),
    ]).then(([budgetRes, txRes]) => {
      if (!active) return
      if (budgetRes.error || txRes.error) {
        setError((budgetRes.error ?? txRes.error)?.message ?? '加载失败')
        setLoading(false)
        return
      }

      const rows = (budgetRes.data ?? []) as Budget[]
      const nextDraft: Record<string, string> = {}
      for (const row of rows) {
        nextDraft[row.category] = String(row.amount)
      }

      const spent: Record<string, number> = {}
      for (const tx of (txRes.data ?? []) as Transaction[]) {
        const amount = Number(tx.amount)
        spent[tx.category] = (spent[tx.category] ?? 0) + amount
      }

      setSaved(rows)
      setDraft(nextDraft)
      setSpending(spent)
      setLoading(false)
    })

    return () => {
      active = false
    }
  }, [month, ledgerId])

  const totalDraft = Number(draft[''] ?? 0)
  const totalSpent = useMemo(
    () => Object.values(spending).reduce((sum, value) => sum + value, 0),
    [spending],
  )
  const totalRemain = totalDraft - totalSpent

  const update = (category: string, value: string) => {
    setDraft((prev) => ({ ...prev, [category]: sanitizeAmount(value) }))
  }

  const save = async () => {
    if (!session || !ledgerId) {
      setError('登录状态已过期，请重新登录')
      return
    }
    setSaving(true)
    setError(null)

    const rows = Object.entries(draft)
      .map(([category, raw]) => ({ category, amount: Number(raw) }))
      .filter((row) => Number.isFinite(row.amount) && row.amount > 0)
      .map((row) => ({ ...row, user_id: session.user.id, ledger_id: ledgerId, month }))

    const keep = new Set(rows.map((row) => row.category))
    const staleIds = saved.filter((row) => !keep.has(row.category)).map((row) => row.id)

    if (staleIds.length > 0) {
      const { error: deleteError } = await supabase.from('budgets').delete().in('id', staleIds)
      if (deleteError) {
        setError(deleteError.message)
        setSaving(false)
        return
      }
    }

    if (rows.length > 0) {
      const { error: upsertError } = await supabase
        .from('budgets')
        .upsert(rows, { onConflict: 'ledger_id,month,category' })
      if (upsertError) {
        setError(upsertError.message)
        setSaving(false)
        return
      }
    }

    const { data } = await supabase.from('budgets').select('*').eq('ledger_id', ledgerId).eq('month', month)
    setSaved((data ?? []) as Budget[])
    setSaving(false)
    setToast(true)
    window.setTimeout(() => setToast(false), 1800)
  }

  return (
    <div className="animate-fade-up">
      <PageHeader title="预算" subtitle="给每个月一点边界感" right={<MonthSwitcher value={month} onChange={setMonth} />} />

      {loading ? (
        <div className="flex h-[50vh] items-center justify-center text-muted">
          <Loader2 className="animate-spin" size={22} />
        </div>
      ) : (
        <>
          <section className="card p-5">
            <div className="flex items-center justify-between">
              <p className="label">本月总预算</p>
              {totalDraft > 0 && (
                <p className={`num text-[11.5px] ${totalRemain < 0 ? 'text-expense' : 'text-primary'}`}>
                  {totalRemain < 0
                    ? `已超支 ${fmtMoney(Math.abs(totalRemain))}`
                    : `还剩 ${fmtMoney(totalRemain)}`}
                </p>
              )}
            </div>
            <div className="mt-2 flex items-baseline gap-2 border-b border-line pb-2">
              <span className="text-[22px] font-semibold text-muted">¥</span>
              <input
                value={draft[''] ?? ''}
                onChange={(e) => update('', e.target.value)}
                disabled={!canEdit}
                inputMode="decimal"
                placeholder="0.00"
                aria-label="本月总预算"
                className="num w-full bg-transparent text-[30px] font-semibold tracking-tight outline-none placeholder:text-[#d7d9d3] disabled:text-ink"
              />
            </div>
            {totalDraft > 0 && (
              <>
                <div className="mt-3">
                  <ProgressBar
                    value={totalSpent}
                    max={totalDraft}
                    color={totalRemain < 0 ? '#df5a3f' : '#0f7a63'}
                  />
                </div>
                <p className="num mt-2 text-[11.5px] text-muted">
                  已花 {fmtMoney(totalSpent)} / {fmtMoney(totalDraft)}
                </p>
              </>
            )}
          </section>

          <section className="card mt-4 px-5 py-3">
            <p className="label mb-1 mt-2">分类预算（选填）</p>
            <div className="divide-y divide-line/70">
              {categoriesOf('expense').map((category) => {
                const Icon = category.icon
                const value = draft[category.name] ?? ''
                const budget = Number(value)
                const used = spending[category.name] ?? 0
                const over = budget > 0 && used > budget

                return (
                  <div key={category.name} className="py-3">
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                        style={{ background: `${category.color}16`, color: category.color }}
                      >
                        <Icon size={17} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13.5px] font-medium">{category.name}</p>
                        <p className={`num text-[11px] ${over ? 'text-expense' : 'text-muted'}`}>
                          已花 {fmtMoney(used)}
                          {budget > 0 && ` / ${fmtMoney(budget)}`}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 rounded-xl border border-line px-2.5 py-1.5">
                        <span className="text-[12px] text-muted">¥</span>
                        <input
                          value={value}
                          onChange={(e) => update(category.name, e.target.value)}
                          disabled={!canEdit}
                          inputMode="decimal"
                          placeholder="0"
                          aria-label={`${category.name}预算`}
                          className="num w-16 bg-transparent text-right text-[13px] outline-none placeholder:text-[#c6c9c2]"
                        />
                      </div>
                    </div>
                    {budget > 0 && (
                      <div className="mt-2 pl-12">
                        <ProgressBar
                          value={used}
                          max={budget}
                          height={5}
                          color={over ? '#df5a3f' : category.color}
                        />
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </section>

          {error && <p className="mt-3 text-[12.5px] text-expense">{error}</p>}

          {canEdit ? (
            <button type="button" onClick={save} disabled={saving} className="btn-primary mt-5">
              {saving ? (
                <Loader2 size={17} className="animate-spin" />
              ) : toast ? (
                <Check size={17} />
              ) : null}
              {toast ? '已保存' : '保存预算'}
            </button>
          ) : (
            <p className="mt-4 text-center text-[11.5px] text-muted">
              当前账本由对方维护，你只能查看预算
            </p>
          )}
        </>
      )}
    </div>
  )
}

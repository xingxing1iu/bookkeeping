import { useEffect, useMemo, useState } from 'react'
import { Check, HandCoins, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { useLedger } from '../context/LedgerContext'
import { fmtMoney, sanitizeAmount } from '../lib/money'
import { supabase } from '../lib/supabase'
import type { Debt, DebtDirection } from '../lib/types'

interface FormState {
  id?: string
  direction: DebtDirection
  counterparty: string
  amount: string
  paid: string
  due_date: string
  note: string
}

function emptyForm(direction: DebtDirection): FormState {
  return { direction, counterparty: '', amount: '', paid: '', due_date: '', note: '' }
}

export default function Debts() {
  const { session } = useAuth()
  const { current, canEdit } = useLedger()
  const ledgerId = current?.id ?? null
  const [tab, setTab] = useState<DebtDirection>('lend')
  const [debts, setDebts] = useState<Debt[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<FormState | null>(null)
  const [saving, setSaving] = useState(false)

  const load = async () => {
    if (!ledgerId) { setLoading(false); return }
    setLoading(true)
    const { data, error: err } = await supabase
      .from('debts')
      .select('*')
      .eq('ledger_id', ledgerId)
      .order('created_at', { ascending: false })
    if (err) setError(err.message)
    else setDebts((data ?? []) as Debt[])
    setLoading(false)
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ledgerId])

  const summary = useMemo(() => {
    let lend = 0
    let borrow = 0
    for (const debt of debts) {
      const remaining = Math.max(0, Number(debt.amount) - Number(debt.paid_amount))
      if (debt.direction === 'lend') lend += remaining
      else borrow += remaining
    }
    return { lend, borrow }
  }, [debts])

  const list = debts.filter((debt) => debt.direction === tab)

  const openNew = () => {
    setError(null)
    setForm(emptyForm(tab))
  }

  const openEdit = (debt: Debt) => {
    setError(null)
    setForm({
      id: debt.id,
      direction: debt.direction,
      counterparty: debt.counterparty,
      amount: String(debt.amount),
      paid: String(debt.paid_amount),
      due_date: debt.due_date ?? '',
      note: debt.note ?? '',
    })
  }

  const save = async () => {
    if (!form || !session || !current) return
    const amount = Number(form.amount)
    const paid = form.paid === '' ? 0 : Number(form.paid)
    if (!form.counterparty.trim()) {
      setError('请填写对方名字')
      return
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('请输入有效金额')
      return
    }
    if (!Number.isFinite(paid) || paid < 0 || paid > amount) {
      setError('已还金额不能超过总金额')
      return
    }
    setError(null)
    setSaving(true)

    const payload = {
      ledger_id: current.id,
      direction: form.direction,
      counterparty: form.counterparty.trim(),
      amount: Math.round(amount * 100) / 100,
      paid_amount: Math.round(paid * 100) / 100,
      due_date: form.due_date || null,
      note: form.note.trim() || null,
    }

    const result = form.id
      ? await supabase.from('debts').update(payload).eq('id', form.id)
      : await supabase.from('debts').insert({ ...payload, created_by: session.user.id })

    setSaving(false)
    if (result.error) {
      setError(result.error.message)
      return
    }
    setForm(null)
    void load()
  }

  const settle = async (debt: Debt) => {
    const { error: err } = await supabase
      .from('debts')
      .update({ paid_amount: debt.amount })
      .eq('id', debt.id)
    if (err) setError(err.message)
    else void load()
  }

  const remove = async (debt: Debt) => {
    if (!window.confirm(`删除与「${debt.counterparty}」的这笔记录？`)) return
    const { error: err } = await supabase.from('debts').delete().eq('id', debt.id)
    if (err) setError(err.message)
    else void load()
  }

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="借还台账"
        subtitle="不计入收支统计"
        back
        right={
          canEdit ? (
            <button
              type="button"
              onClick={openNew}
              className="flex h-9 items-center gap-1 rounded-full bg-primary px-3.5 text-[12.5px] font-medium text-white transition active:scale-95"
            >
              <Plus size={15} />
              新增
            </button>
          ) : undefined
        }
      />

      <section className="grid grid-cols-2 gap-3">
        <div className="card px-4 py-3.5">
          <p className="text-[11px] text-muted">应收（谁欠我）</p>
          <p className="num mt-1 text-[18px] font-semibold text-primary">{fmtMoney(summary.lend)}</p>
        </div>
        <div className="card px-4 py-3.5">
          <p className="text-[11px] text-muted">应付（我欠谁）</p>
          <p className="num mt-1 text-[18px] font-semibold text-expense">{fmtMoney(summary.borrow)}</p>
        </div>
      </section>

      <div className="mt-4 flex gap-2">
        {(
          [
            ['lend', '谁欠我钱'],
            ['borrow', '我欠谁钱'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={`chip ${
              tab === value ? 'bg-ink text-white' : 'border border-line/80 bg-white text-muted'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <p className="mt-3 text-[12.5px] text-expense">{error}</p>}

      {form && (
        <section className="card mt-4 p-5">
          <h2 className="text-[14px] font-semibold">
            {form.id ? '编辑记录' : form.direction === 'lend' ? '新增应收' : '新增应付'}
          </h2>

          <p className="label mb-2 mt-4">对方</p>
          <input
            value={form.counterparty}
            onChange={(e) => setForm({ ...form, counterparty: e.target.value.slice(0, 20) })}
            placeholder="对方名字"
            className="field"
          />

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <p className="label mb-2">总金额</p>
              <input
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: sanitizeAmount(e.target.value) })}
                inputMode="decimal"
                placeholder="0.00"
                className="field num"
              />
            </div>
            <div>
              <p className="label mb-2">已还金额</p>
              <input
                value={form.paid}
                onChange={(e) => setForm({ ...form, paid: sanitizeAmount(e.target.value) })}
                inputMode="decimal"
                placeholder="0"
                className="field num"
              />
            </div>
          </div>

          <p className="label mb-2 mt-4">约定日期（选填）</p>
          <input
            type="date"
            value={form.due_date}
            onChange={(e) => setForm({ ...form, due_date: e.target.value })}
            className="field num"
          />

          <p className="label mb-2 mt-4">备注</p>
          <input
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value.slice(0, 30) })}
            placeholder="选填，比如：旅游 AA、房租垫付"
            className="field"
          />

          <div className="mt-5 flex gap-2">
            <button type="button" onClick={() => setForm(null)} className="btn-ghost flex-1 !py-3">
              取消
            </button>
            <button type="button" onClick={save} disabled={saving} className="btn-primary flex-1 !py-3">
              {saving && <Loader2 size={16} className="animate-spin" />}
              保存
            </button>
          </div>
        </section>
      )}

      {loading ? (
        <div className="flex h-[40vh] items-center justify-center text-muted">
          <Loader2 className="animate-spin" size={22} />
        </div>
      ) : list.length === 0 ? (
        <section className="card mt-4 px-5 py-12 text-center">
          <HandCoins size={24} className="mx-auto text-[#c9cdc6]" />
          <p className="mt-3 text-[13px] font-medium">
            {tab === 'lend' ? '还没有人欠你钱' : '你还没有欠款记录'}
          </p>
          <p className="mt-1 text-[12px] text-muted">
            {canEdit ? '点右上角「新增」记录一笔' : '当前账本由对方维护'}
          </p>
        </section>
      ) : (
        <section className="mt-4 space-y-3">
          {list.map((debt) => {
            const amount = Number(debt.amount)
            const paid = Number(debt.paid_amount)
            const remaining = Math.max(0, amount - paid)
            const settled = remaining <= 0
            return (
              <div key={debt.id} className="card px-4 py-3.5">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium">{debt.counterparty}</p>
                    <p className="mt-0.5 text-[11.5px] text-muted">
                      {debt.note || (debt.direction === 'lend' ? '应收' : '应付')}
                      {debt.due_date && ` · 约定 ${debt.due_date}`}
                    </p>
                  </div>
                  <div className="text-right">
                    <p
                      className={`num text-[15px] font-semibold ${
                        settled
                          ? 'text-muted line-through'
                          : debt.direction === 'lend'
                            ? 'text-primary'
                            : 'text-expense'
                      }`}
                    >
                      {fmtMoney(remaining)}
                    </p>
                    <p className="num text-[10.5px] text-muted">共 {fmtMoney(amount)}</p>
                  </div>
                </div>

                {paid > 0 && !settled && (
                  <div className="mt-2.5">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#f0f0ea]">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${Math.min(100, (paid / amount) * 100)}%` }}
                      />
                    </div>
                    <p className="num mt-1 text-[10.5px] text-muted">已还 {fmtMoney(paid)}</p>
                  </div>
                )}

                {settled ? (
                  <p className="mt-2 flex items-center gap-1 text-[11.5px] text-primary">
                    <Check size={13} /> 已结清
                  </p>
                ) : (
                  canEdit && (
                    <div className="mt-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(debt)}
                        className="flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-[11.5px] text-muted"
                      >
                        <Pencil size={13} />
                        还款 / 编辑
                      </button>
                      <button
                        type="button"
                        onClick={() => settle(debt)}
                        className="flex items-center gap-1 rounded-full bg-primary/10 px-3 py-1.5 text-[11.5px] text-primary"
                      >
                        <Check size={13} />
                        结清
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(debt)}
                        aria-label="删除"
                        className="ml-auto flex h-7 w-7 items-center justify-center rounded-full text-expense active:bg-black/5"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )
                )}
              </div>
            )
          })}
        </section>
      )}

      <p className="mt-5 text-center text-[11px] leading-relaxed text-muted">
        借还记录只做台账，不会写进收支明细，也不影响预算与结余。
      </p>
    </div>
  )
}

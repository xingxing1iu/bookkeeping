import { useEffect, useMemo, useState } from 'react'
import { Check, Loader2, Pencil, Plus, Repeat, Trash2 } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { useLedger } from '../context/LedgerContext'
import { categoriesOf, categoryOf } from '../lib/categories'
import { fmtMoney, sanitizeAmount } from '../lib/money'
import { supabase } from '../lib/supabase'
import type { RecurringRule, TxType } from '../lib/types'

interface FormState {
  id?: string
  type: TxType
  amount: string
  category: string
  day: string
  note: string
  active: boolean
}

function emptyForm(): FormState {
  return {
    type: 'expense',
    amount: '',
    category: categoriesOf('expense')[0].name,
    day: '1',
    note: '',
    active: true,
  }
}

export default function Recurring() {
  const { session } = useAuth()
  const { current, canEdit } = useLedger()
  const ledgerId = current?.id ?? null
  const [rules, setRules] = useState<RecurringRule[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<FormState | null>(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const load = async () => {
    if (!ledgerId) { setLoading(false); return }
    setLoading(true)
    const { data, error: err } = await supabase
      .from('recurring_rules')
      .select('*')
      .eq('ledger_id', ledgerId)
      .order('created_at')
    if (err) setError(err.message)
    else setRules((data ?? []) as RecurringRule[])
    setLoading(false)
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ledgerId])

  const categoryList = useMemo(() => categoriesOf(form?.type ?? 'expense'), [form?.type])

  const openNew = () => {
    setMessage(null)
    setForm(emptyForm())
  }

  const openEdit = (rule: RecurringRule) => {
    setMessage(null)
    setForm({
      id: rule.id,
      type: rule.type,
      amount: String(rule.amount),
      category: rule.category,
      day: String(rule.day_of_month),
      note: rule.note ?? '',
      active: rule.active,
    })
  }

  const save = async () => {
    if (!form || !session || !current) return
    const amount = Number(form.amount)
    const day = Number(form.day)
    if (!Number.isFinite(amount) || amount <= 0) {
      setError('请输入有效金额')
      return
    }
    if (!Number.isInteger(day) || day < 1 || day > 31) {
      setError('每月执行日需在 1 - 31 之间')
      return
    }
    setError(null)
    setSaving(true)

    const payload = {
      ledger_id: current.id,
      type: form.type,
      amount: Math.round(amount * 100) / 100,
      category: form.category,
      note: form.note.trim() || null,
      day_of_month: day,
      active: form.active,
    }

    const result = form.id
      ? await supabase.from('recurring_rules').update(payload).eq('id', form.id)
      : await supabase.from('recurring_rules').insert({ ...payload, created_by: session.user.id })

    setSaving(false)
    if (result.error) {
      setError(result.error.message)
      return
    }
    setForm(null)
    setMessage('已保存')
    void load()
  }

  const remove = async (rule: RecurringRule) => {
    if (!window.confirm(`删除「${rule.note || rule.category}」这条固定收支？已生成的记录不会删除。`)) return
    const { error: err } = await supabase.from('recurring_rules').delete().eq('id', rule.id)
    if (err) setError(err.message)
    else void load()
  }

  const toggle = async (rule: RecurringRule) => {
    const { error: err } = await supabase
      .from('recurring_rules')
      .update({ active: !rule.active })
      .eq('id', rule.id)
    if (err) setError(err.message)
    else void load()
  }

  const generate = async () => {
    if (!current) return
    setMessage(null)
    const { data, error: err } = await supabase.rpc('generate_recurring', {
      p_ledger_id: current.id,
    })
    if (err) {
      setError(err.message)
      return
    }
    setMessage(`本月已补记 ${Number(data) || 0} 笔固定收支`)
  }

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="固定收支"
        subtitle="每月自动记账"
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

      <section className="card p-4">
        <p className="text-[12px] leading-relaxed text-muted">
          房租、视频会员、工资这类固定收支，设置一次即可。每月到达执行日后，打开小账本会自动补记一笔，重复打开不会重复记录。
        </p>
        {canEdit && (
          <button type="button" onClick={generate} className="btn-ghost mt-3 w-full !py-2.5 text-[13px]">
            <Repeat size={15} />
            立即补记本月
          </button>
        )}
      </section>

      {message && (
        <p className="mt-3 flex items-center gap-1.5 text-[12px] text-primary">
          <Check size={14} />
          {message}
        </p>
      )}
      {error && <p className="mt-3 text-[12.5px] text-expense">{error}</p>}

      {form && (
        <section className="card mt-4 p-5">
          <h2 className="text-[14px] font-semibold">{form.id ? '编辑固定收支' : '新增固定收支'}</h2>

          <div className="mt-3 flex rounded-full bg-[#ecece5] p-1">
            {(['expense', 'income'] as const).map((item) => (
              <button
                key={item}
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    type: item,
                    category: categoriesOf(item)[0].name,
                  })
                }
                className={`flex-1 rounded-full py-2 text-[13px] font-semibold transition ${
                  form.type === item
                    ? item === 'expense'
                      ? 'bg-white text-expense shadow-sm'
                      : 'bg-white text-income shadow-sm'
                    : 'text-muted'
                }`}
              >
                {item === 'expense' ? '支出' : '收入'}
              </button>
            ))}
          </div>

          <div className="mt-4 flex items-baseline gap-2 border-b border-line pb-2">
            <span className="text-[20px] font-semibold text-muted">¥</span>
            <input
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: sanitizeAmount(e.target.value) })}
              inputMode="decimal"
              placeholder="0.00"
              aria-label="金额"
              className="num w-full bg-transparent text-[26px] font-semibold tracking-tight outline-none placeholder:text-[#d7d9d3]"
            />
          </div>

          <p className="label mb-2 mt-4">分类</p>
          <div className="flex flex-wrap gap-2">
            {categoryList.map((item) => (
              <button
                key={item.name}
                type="button"
                onClick={() => setForm({ ...form, category: item.name })}
                className={`chip ${
                  form.category === item.name
                    ? 'bg-ink text-white'
                    : 'border border-line/80 bg-white text-muted'
                }`}
              >
                {item.name}
              </button>
            ))}
          </div>

          <p className="label mb-2 mt-4">每月执行日</p>
          <div className="flex items-center gap-2">
            <input
              value={form.day}
              onChange={(e) => setForm({ ...form, day: e.target.value.replace(/\D/g, '').slice(0, 2) })}
              inputMode="numeric"
              className="field num w-20 text-center"
              aria-label="每月执行日"
            />
            <span className="text-[12.5px] text-muted">号（遇到小月自动取当月最后一天）</span>
          </div>

          <p className="label mb-2 mt-4">备注</p>
          <input
            value={form.note}
            onChange={(e) => setForm({ ...form, note: e.target.value.slice(0, 30) })}
            placeholder="比如：房租 / 视频会员 / 工资"
            className="field"
          />

          <div className="mt-5 flex gap-2">
            <button
              type="button"
              onClick={() => setForm(null)}
              className="btn-ghost flex-1 !py-3"
            >
              取消
            </button>
            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="btn-primary flex-1 !py-3"
            >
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
      ) : rules.length === 0 ? (
        <section className="card mt-4 px-5 py-12 text-center">
          <Repeat size={24} className="mx-auto text-[#c9cdc6]" />
          <p className="mt-3 text-[13px] font-medium">还没有固定收支</p>
          <p className="mt-1 text-[12px] text-muted">
            {canEdit ? '点右上角「新增」添加房租、工资等' : '当前账本由对方维护'}
          </p>
        </section>
      ) : (
        <section className="card mt-4 divide-y divide-line/70 px-4">
          {rules.map((rule) => {
            const category = categoryOf(rule.type, rule.category)
            const Icon = category.icon
            return (
              <div key={rule.id} className="flex items-center gap-3 py-3">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
                  style={{ background: `${category.color}16`, color: category.color }}
                >
                  <Icon size={18} />
                </span>
                <button
                  type="button"
                  disabled={!canEdit}
                  onClick={() => openEdit(rule)}
                  className="min-w-0 flex-1 text-left"
                >
                  <p className="truncate text-[13.5px] font-medium">
                    {rule.note || rule.category}
                    {!rule.active && <span className="ml-1.5 text-[10.5px] text-muted">已暂停</span>}
                  </p>
                  <p className="num mt-0.5 text-[11.5px] text-muted">
                    每月 {rule.day_of_month} 号 · {rule.type === 'expense' ? '支出' : '收入'}
                  </p>
                </button>
                <span
                  className={`num text-[14px] font-semibold ${
                    rule.type === 'expense' ? 'text-ink' : 'text-income'
                  }`}
                >
                  {rule.type === 'expense' ? '-' : '+'}
                  {fmtMoney(rule.amount)}
                </span>
                {canEdit && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => toggle(rule)}
                      aria-label={rule.active ? '暂停' : '启用'}
                      className={`h-6 w-11 rounded-full p-0.5 transition ${
                        rule.active ? 'bg-primary' : 'bg-[#dedfd8]'
                      }`}
                    >
                      <span
                        className={`block h-5 w-5 rounded-full bg-white shadow transition ${
                          rule.active ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(rule)}
                      aria-label="编辑"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-muted active:bg-black/5"
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(rule)}
                      aria-label="删除"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-expense active:bg-black/5"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </section>
      )}

      {!canEdit && (
        <p className="mt-4 text-center text-[11.5px] text-muted">共享账本 · 只读查看</p>
      )}
    </div>
  )
}

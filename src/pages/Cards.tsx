import { useEffect, useState } from 'react'
import { Bell, BellRing, Check, CreditCard as CreditCardIcon, Loader2, Pencil, Plus, Trash2 } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { useLedger } from '../context/LedgerContext'
import {
  notifyPermission,
  notifySupported,
  requestNotifyPermission,
  sendNotification,
} from '../lib/notify'
import { dueLabel, nextDueDate } from '../lib/reminders'
import { supabase } from '../lib/supabase'
import type { CreditCard } from '../lib/types'

interface FormState {
  id?: string
  name: string
  bill_day: string
  due_day: string
  active: boolean
}

function emptyForm(): FormState {
  return { name: '', bill_day: '1', due_day: '20', active: true }
}

export default function Cards() {
  const { session } = useAuth()
  const { current, canEdit } = useLedger()
  const ledgerId = current?.id ?? null
  const [cards, setCards] = useState<CreditCard[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<FormState | null>(null)
  const [saving, setSaving] = useState(false)
  const [permission, setPermission] = useState(notifyPermission())

  const load = async () => {
    if (!ledgerId) { setLoading(false); return }
    setLoading(true)
    const { data, error: err } = await supabase
      .from('credit_cards')
      .select('*')
      .eq('ledger_id', ledgerId)
      .order('created_at')
    if (err) setError(err.message)
    else setCards((data ?? []) as CreditCard[])
    setLoading(false)
  }

  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ledgerId])

  const openNew = () => {
    setError(null)
    setForm(emptyForm())
  }

  const openEdit = (card: CreditCard) => {
    setError(null)
    setForm({
      id: card.id,
      name: card.name,
      bill_day: String(card.bill_day),
      due_day: String(card.due_day),
      active: card.active,
    })
  }

  const save = async () => {
    if (!form || !session || !current) return
    const billDay = Number(form.bill_day)
    const dueDay = Number(form.due_day)
    if (!form.name.trim()) {
      setError('请填写卡片名称')
      return
    }
    if (
      !Number.isInteger(billDay) || billDay < 1 || billDay > 31 ||
      !Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31
    ) {
      setError('日期需在 1 - 31 之间')
      return
    }
    setError(null)
    setSaving(true)

    const payload = {
      ledger_id: current.id,
      name: form.name.trim(),
      bill_day: billDay,
      due_day: dueDay,
      active: form.active,
    }

    const result = form.id
      ? await supabase.from('credit_cards').update(payload).eq('id', form.id)
      : await supabase.from('credit_cards').insert({ ...payload, created_by: session.user.id })

    setSaving(false)
    if (result.error) {
      setError(result.error.message)
      return
    }
    setForm(null)
    void load()
  }

  const remove = async (card: CreditCard) => {
    if (!window.confirm(`删除「${card.name}」这张卡？`)) return
    const { error: err } = await supabase.from('credit_cards').delete().eq('id', card.id)
    if (err) setError(err.message)
    else void load()
  }

  const enableNotify = async () => {
    const result = await requestNotifyPermission()
    setPermission(result)
    if (result === 'granted') {
      sendNotification('还款提醒已开启', '信用卡临近还款日时，打开小账本会收到提醒')
    }
  }

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="信用卡"
        subtitle="还款日提醒"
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
        <div className="flex items-center gap-2">
          <BellRing size={16} className="text-primary" />
          <h2 className="text-[13.5px] font-semibold">浏览器通知</h2>
          <span className="ml-auto text-[11.5px] text-muted">
            {permission === 'granted'
              ? '已开启'
              : permission === 'denied'
                ? '已被拒绝'
                : permission === 'unsupported'
                  ? '设备不支持'
                  : '未开启'}
          </span>
        </div>
        <p className="mt-2 text-[11.5px] leading-relaxed text-muted">
          开启后，卡片在 3 天内到期时，打开小账本会收到一条本地通知；首页也会始终显示还款提醒。
        </p>
        {permission === 'default' && (
          <button type="button" onClick={enableNotify} className="btn-ghost mt-3 w-full !py-2.5 text-[13px]">
            <Bell size={15} />
            开启通知
          </button>
        )}
        {permission === 'denied' && (
          <p className="mt-2 text-[11px] text-expense">
            通知权限已被拒绝，可在浏览器设置中重新允许；也可以直接看首页的还款提醒。
          </p>
        )}
        {!notifySupported() && (
          <p className="mt-2 text-[11px] text-muted">当前浏览器不支持通知，首页提醒仍可正常使用。</p>
        )}
        {permission === 'granted' && (
          <button
            type="button"
            onClick={() => sendNotification('信用卡还款提醒', '这是一条测试通知')}
            className="btn-ghost mt-3 w-full !py-2.5 text-[13px]"
          >
            <Bell size={15} />
            发送测试通知
          </button>
        )}
      </section>

      {error && <p className="mt-3 text-[12.5px] text-expense">{error}</p>}

      {form && (
        <section className="card mt-4 p-5">
          <h2 className="text-[14px] font-semibold">{form.id ? '编辑卡片' : '新增卡片'}</h2>

          <p className="label mb-2 mt-4">卡片名称</p>
          <input
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value.slice(0, 20) })}
            placeholder="比如：招商银行信用卡"
            className="field"
          />

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <p className="label mb-2">账单日</p>
              <input
                value={form.bill_day}
                onChange={(e) =>
                  setForm({ ...form, bill_day: e.target.value.replace(/\D/g, '').slice(0, 2) })
                }
                inputMode="numeric"
                className="field num text-center"
              />
            </div>
            <div>
              <p className="label mb-2">还款日</p>
              <input
                value={form.due_day}
                onChange={(e) =>
                  setForm({ ...form, due_day: e.target.value.replace(/\D/g, '').slice(0, 2) })
                }
                inputMode="numeric"
                className="field num text-center"
              />
            </div>
          </div>
          <p className="mt-2 text-[11px] text-muted">每月第几天，遇到小月自动取当月最后一天。</p>

          <label className="mt-4 flex items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="h-4 w-4 accent-[#0f7a63]"
            />
            启用提醒
          </label>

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
      ) : cards.length === 0 ? (
        <section className="card mt-4 px-5 py-12 text-center">
          <CreditCardIcon size={24} className="mx-auto text-[#c9cdc6]" />
          <p className="mt-3 text-[13px] font-medium">还没有添加信用卡</p>
          <p className="mt-1 text-[12px] text-muted">
            {canEdit ? '点右上角「新增」记录账单日与还款日' : '当前账本由对方维护'}
          </p>
        </section>
      ) : (
        <section className="mt-4 space-y-3">
          {cards.map((card) => {
            const due = nextDueDate(card.due_day)
            const urgent = due.days <= 3
            return (
              <div key={card.id} className="card px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${
                      urgent ? 'bg-expense/10 text-expense' : 'bg-primary/10 text-primary'
                    }`}
                  >
                    <CreditCardIcon size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-medium">
                      {card.name}
                      {!card.active && <span className="ml-1.5 text-[10.5px] text-muted">已停用</span>}
                    </p>
                    <p className="num mt-0.5 text-[11.5px] text-muted">
                      账单日 {card.bill_day} 号 · 还款日 {card.due_day} 号
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`text-[12px] font-semibold ${urgent ? 'text-expense' : 'text-primary'}`}>
                      {dueLabel(due.days)}
                    </p>
                    <p className="num text-[10.5px] text-muted">{due.date}</p>
                  </div>
                </div>
                {canEdit && (
                  <div className="mt-2.5 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(card)}
                      className="flex items-center gap-1 rounded-full border border-line px-3 py-1.5 text-[11.5px] text-muted"
                    >
                      <Pencil size={13} />
                      编辑
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(card)}
                      aria-label="删除"
                      className="ml-auto flex h-7 w-7 items-center justify-center rounded-full text-expense active:bg-black/5"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </section>
      )}

      {permission === 'granted' && cards.length > 0 && (
        <p className="mt-5 flex items-center justify-center gap-1.5 text-[11px] text-muted">
          <Check size={12} className="text-primary" />
          临近还款日时会自动提醒
        </p>
      )}
    </div>
  )
}

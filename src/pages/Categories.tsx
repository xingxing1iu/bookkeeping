import { useEffect, useState } from 'react'
import { Check, Loader2, Plus, Trash2 } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import { useCategories } from '../context/CategoryContext'
import { useLedger } from '../context/LedgerContext'
import { supabase } from '../lib/supabase'
import type { TxType } from '../lib/types'

const COLORS = [
  '#df5a3f',
  '#e0a94e',
  '#8a9a72',
  '#4e8dd8',
  '#8b7bd8',
  '#c77dbb',
  '#6fa8a1',
  '#9aa1a0',
]

const TABS: { key: TxType; label: string }[] = [
  { key: 'expense', label: '支出' },
  { key: 'income', label: '收入' },
]

export default function Categories() {
  const { canEdit, current } = useLedger()
  const { customs, add, remove, loading, refresh } = useCategories()
  const [type, setType] = useState<TxType>('expense')
  const [name, setName] = useState('')
  const [color, setColor] = useState(COLORS[0])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  // 首次打开时把内置分类写入数据库，之后允许自由删除
  useEffect(() => {
    if (!canEdit || !current) return
    supabase
      .rpc('ensure_default_categories', { p_ledger_id: current.id })
      .then(({ error: err }) => {
        if (!err) void refresh()
      })
  }, [canEdit, current?.id, refresh])

  const rows = customs.filter((item) => item.type === type)

  const submit = async () => {
    const value = name.trim().slice(0, 8)
    if (!value) {
      setError('请输入分类名称')
      return
    }
    if (rows.some((item) => item.name === value)) {
      setError('这个分类已经存在')
      return
    }

    setBusy(true)
    setError(null)
    setMessage(null)
    const err = await add(type, value, color)
    setBusy(false)
    if (err) {
      setError(err)
      return
    }
    setName('')
    setMessage(`已添加「${value}」`)
  }

  const del = async (id: string, label: string) => {
    if (label === '其他') return
    const ok = window.confirm(`删除「${label}」？已有记录不会被删除，只是以后分类里不再出现。`)
    if (!ok) return
    setError(null)
    setMessage(null)
    const err = await remove(id)
    if (err) setError(err)
    else setMessage(`已删除「${label}」`)
  }

  return (
    <div className="animate-fade-up">
      <PageHeader title="分类管理" subtitle="新增或删除你的分类" back />

      <div className="mb-4 flex rounded-full bg-white p-1 shadow-card">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => {
              setType(tab.key)
              setError(null)
              setMessage(null)
            }}
            className={`flex-1 rounded-full py-2 text-[13px] font-semibold transition ${
              type === tab.key ? 'bg-primary text-white' : 'text-muted'
            }`}
          >
            {tab.label}分类
          </button>
        ))}
      </div>

      {canEdit ? (
        <section className="card p-5">
          <h2 className="text-[13.5px] font-semibold">新增{type === 'expense' ? '支出' : '收入'}分类</h2>
          <div className="mt-3 flex gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, 8))}
              placeholder={type === 'expense' ? '例如：宠物、健身、订阅' : '例如：稿费、补贴'}
              className="field flex-1 !py-2.5 text-[13px]"
            />
            <button
              type="button"
              onClick={submit}
              disabled={busy}
              className="btn-primary w-auto shrink-0 !px-4 !py-2.5 text-[13px]"
            >
              {busy ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
              添加
            </button>
          </div>

          <div className="mt-3 flex items-center gap-2">
            {COLORS.map((item) => (
              <button
                key={item}
                type="button"
                aria-label={`选择颜色 ${item}`}
                onClick={() => setColor(item)}
                className="h-7 w-7 rounded-full transition"
                style={{
                  background: item,
                  boxShadow: color === item ? `0 0 0 2px #fff, 0 0 0 4px ${item}` : undefined,
                }}
              />
            ))}
          </div>

          {error && <p className="mt-3 text-[12px] text-expense">{error}</p>}
          {message && (
            <p className="mt-3 flex items-center gap-1.5 text-[12px] text-primary">
              <Check size={14} />
              {message}
            </p>
          )}
        </section>
      ) : (
        <section className="card px-5 py-6 text-[12.5px] leading-relaxed text-muted">
          这是家人共享的账本，你只有查看权限，不能修改分类。
        </section>
      )}

      <section className="card mt-4 px-5 py-2">
        <p className="label mb-1 mt-2">
          {type === 'expense' ? '支出' : '收入'}分类（{rows.length}）
        </p>
        {loading ? (
          <div className="flex justify-center py-6 text-muted">
            <Loader2 className="animate-spin" size={18} />
          </div>
        ) : rows.length === 0 ? (
          <p className="py-4 text-[12px] text-muted">还没有分类，先添加一个吧</p>
        ) : (
          <div className="divide-y divide-line/70">
            {rows.map((item) => (
              <div key={item.id} className="flex items-center gap-3 py-3">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: item.color }} />
                <span className="min-w-0 flex-1 truncate text-[13px]">{item.name}</span>
                {item.name === '其他' ? (
                  <span className="text-[10.5px] text-muted">兜底分类</span>
                ) : (
                  canEdit && (
                    <button
                      type="button"
                      onClick={() => del(item.id, item.name)}
                      aria-label="删除分类"
                      className="flex h-8 w-8 items-center justify-center rounded-full text-expense active:bg-black/5"
                    >
                      <Trash2 size={14} />
                    </button>
                  )
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="mt-4 px-2 text-center text-[11px] leading-relaxed text-muted">
        删除分类不会删除已有记录；「其他」用于兜底，不能删除。
        分类按账本共享，家人也能看到。
      </p>
    </div>
  )
}

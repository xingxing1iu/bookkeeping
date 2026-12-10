import { useState } from 'react'
import { Check, Loader2, Plus, Trash2 } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import { useCategories } from '../context/CategoryContext'
import { useLedger } from '../context/LedgerContext'
import { EXPENSE_CATEGORIES } from '../lib/categories'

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

export default function Categories() {
  const { canEdit } = useLedger()
  const { customs, add, remove, loading } = useCategories()
  const [name, setName] = useState('')
  const [color, setColor] = useState(COLORS[0])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const expenseCustoms = customs.filter((item) => item.type === 'expense')

  const submit = async () => {
    const value = name.trim().slice(0, 8)
    if (!value) {
      setError('请输入分类名称')
      return
    }
    if (
      EXPENSE_CATEGORIES.some((item) => item.name === value) ||
      expenseCustoms.some((item) => item.name === value)
    ) {
      setError('这个分类已经存在')
      return
    }

    setBusy(true)
    setError(null)
    setMessage(null)
    const err = await add('expense', value, color)
    setBusy(false)
    if (err) {
      setError(err)
      return
    }
    setName('')
    setMessage(`已添加「${value}」`)
  }

  const del = async (id: string, label: string) => {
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
      <PageHeader title="分类管理" subtitle="自定义支出分类" back />

      {canEdit ? (
        <section className="card p-5">
          <h2 className="text-[13.5px] font-semibold">新增支出分类</h2>
          <div className="mt-3 flex gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value.slice(0, 8))}
              placeholder="例如：宠物、健身、订阅"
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
                className={`h-7 w-7 rounded-full transition ${
                  color === item ? 'ring-2 ring-offset-2 ring-offset-white' : ''
                }`}
                style={{ background: item, boxShadow: color === item ? `0 0 0 2px ${item}` : undefined }}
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
        <p className="label mb-1 mt-2">我的分类</p>
        {loading ? (
          <div className="flex justify-center py-6 text-muted">
            <Loader2 className="animate-spin" size={18} />
          </div>
        ) : expenseCustoms.length === 0 ? (
          <p className="py-4 text-[12px] text-muted">还没有自定义分类</p>
        ) : (
          <div className="divide-y divide-line/70">
            {expenseCustoms.map((item) => (
              <div key={item.id} className="flex items-center gap-3 py-3">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: item.color }} />
                <span className="min-w-0 flex-1 truncate text-[13px]">{item.name}</span>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => del(item.id, item.name)}
                    aria-label="删除分类"
                    className="flex h-8 w-8 items-center justify-center rounded-full text-expense active:bg-black/5"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card mt-4 p-5">
        <h2 className="text-[13.5px] font-semibold">内置分类</h2>
        <p className="mt-1 text-[11px] text-muted">系统自带，无法删除</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {EXPENSE_CATEGORIES.map((item) => (
            <span
              key={item.name}
              className="flex items-center gap-1.5 rounded-full border border-line/80 bg-white px-2.5 py-1 text-[11.5px]"
            >
              <span className="h-2 w-2 rounded-full" style={{ background: item.color }} />
              {item.name}
            </span>
          ))}
        </div>
      </section>
    </div>
  )
}

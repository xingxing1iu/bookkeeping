import { useEffect, useState } from 'react'
import { Loader2, Trash2 } from 'lucide-react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import TransactionForm, { type TxFormValues } from '../components/TransactionForm'
import { useLedger } from '../context/LedgerContext'
import { supabase } from '../lib/supabase'
import type { Transaction } from '../lib/types'

export default function EditTransaction() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { canEdit } = useLedger()
  const [transaction, setTransaction] = useState<Transaction | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    let active = true
    if (!id) return

    supabase
      .from('transactions')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data, error: err }) => {
        if (!active) return
        if (err) setError(err.message)
        else setTransaction(data as Transaction)
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [id])

  const save = async (values: TxFormValues) => {
    if (!id) return
    const { error: err } = await supabase.from('transactions').update(values).eq('id', id)
    if (err) throw new Error(err.message)
    navigate('/', { replace: true })
  }

  const remove = async () => {
    if (!id) return
    if (!window.confirm('确定删除这笔记录吗？删除后无法恢复。')) return
    setDeleting(true)
    const { error: err } = await supabase.from('transactions').delete().eq('id', id)
    if (err) {
      setError(err.message)
      setDeleting(false)
      return
    }
    navigate('/', { replace: true })
  }

  if (!canEdit) return <Navigate to="/" replace />

  if (loading) {
    return (
      <div className="flex h-[70vh] items-center justify-center text-muted">
        <Loader2 className="animate-spin" size={22} />
      </div>
    )
  }

  if (!transaction) {
    return (
      <div>
        <PageHeader title="编辑记录" back />
        <div className="card px-4 py-8 text-center text-[12.5px] text-expense">
          {error ?? '记录不存在或已被删除'}
        </div>
      </div>
    )
  }

  return (
    <div className="animate-fade-up">
      <PageHeader title="编辑记录" back subtitle="修改后保存即可生效" />
      <TransactionForm
        submitLabel="保存修改"
        initial={{
          type: transaction.type,
          amount: transaction.amount,
          category: transaction.category,
          note: transaction.note,
          occurred_at: transaction.occurred_at,
          emotion: transaction.emotion ?? null,
        }}
        onSubmit={save}
      />
      <button
        type="button"
        onClick={remove}
        disabled={deleting}
        className="mb-2 flex w-full items-center justify-center gap-2 rounded-2xl border border-expense/20 bg-expense/[0.04] px-4 py-3 text-[13.5px] font-medium text-expense transition active:scale-[0.985] disabled:opacity-50"
      >
        {deleting ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />}
        删除这笔记录
      </button>
      {error && <p className="mt-3 text-center text-[12.5px] text-expense">{error}</p>}
    </div>
  )
}

import { Navigate, useNavigate } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import TransactionForm, { type TxFormValues } from '../components/TransactionForm'
import { useAuth } from '../context/AuthContext'
import { useLedger } from '../context/LedgerContext'
import { supabase } from '../lib/supabase'

export default function AddTransaction() {
  const navigate = useNavigate()
  const { session } = useAuth()
  const { current, canEdit } = useLedger()

  if (!current || !canEdit) return <Navigate to="/" replace />

  const save = async (values: TxFormValues) => {
    if (!session) throw new Error('登录状态已过期，请重新登录')
    const { error } = await supabase.from('transactions').insert({
      user_id: session.user.id,
      ledger_id: current.id,
      ...values,
    })
    if (error) throw new Error(error.message)
    navigate('/', { replace: true })
  }

  return (
    <div className="animate-fade-up">
      <PageHeader title="记一笔" subtitle="截图识别或手动填写" />
      <TransactionForm submitLabel="保存记录" onSubmit={save} showOcr />
    </div>
  )
}

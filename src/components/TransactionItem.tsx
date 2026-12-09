import { Link } from 'react-router-dom'
import { useLedger } from '../context/LedgerContext'
import { categoryOf } from '../lib/categories'
import { emotionOf } from '../lib/emotions'
import { fmtMoney } from '../lib/money'
import type { Transaction } from '../lib/types'

export default function TransactionItem({ tx }: { tx: Transaction }) {
  const { canEdit } = useLedger()
  const category = categoryOf(tx.type, tx.category)
  const emotion = emotionOf(tx.emotion)
  const Icon = category.icon
  const isExpense = tx.type === 'expense'

  const body = (
    <>
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl"
        style={{ background: `${category.color}16`, color: category.color }}
      >
        <Icon size={18} strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14.5px] font-medium">{tx.category}</p>
        <p className="truncate text-[12px] text-muted">
          {tx.note || (isExpense ? '支出' : '收入')}
          {emotion && (
            <span className="ml-1.5" style={{ color: emotion.color }}>
              · {emotion.label}
            </span>
          )}
        </p>
      </div>
      <span className={`num shrink-0 text-[14.5px] font-semibold ${isExpense ? 'text-ink' : 'text-income'}`}>
        {isExpense ? '-' : '+'}
        {fmtMoney(tx.amount)}
      </span>
    </>
  )

  if (!canEdit) {
    return <div className="flex items-center gap-3 px-1 py-2.5">{body}</div>
  }

  return (
    <Link
      to={`/edit/${tx.id}`}
      className="flex items-center gap-3 rounded-2xl px-1 py-2.5 transition active:bg-black/[0.025]"
    >
      {body}
    </Link>
  )
}

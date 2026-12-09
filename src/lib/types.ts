export type TxType = 'expense' | 'income'

/** 消费情绪标签：开心 / 冲动 / 后悔 / 必要 */
export type Emotion = 'happy' | 'impulse' | 'regret' | 'necessary'

export interface Transaction {
  id: string
  user_id: string
  ledger_id: string
  type: TxType
  amount: number
  category: string
  note: string | null
  occurred_at: string
  emotion?: Emotion | null
  created_at: string
  external_id?: string | null
}

/** category 为空字符串时代表「本月总预算」 */
export interface Budget {
  id: string
  user_id: string
  ledger_id: string
  month: string
  category: string
  amount: number
  created_at: string
}

export interface OcrResult {
  type: TxType
  amount: number
  category: string
  note: string
  occurred_at: string
}

export type LedgerRole = 'owner' | 'viewer'

export interface Ledger {
  id: string
  name: string
  owner_id: string
  created_at: string
}

export interface LedgerWithRole extends Ledger {
  role: LedgerRole
}

export interface LedgerMember {
  user_id: string
  email: string
  role: LedgerRole
  created_at: string
}

/** 固定收支：每月 day_of_month 自动记一笔 */
export interface RecurringRule {
  id: string
  ledger_id: string
  type: TxType
  amount: number
  category: string
  note: string | null
  day_of_month: number
  active: boolean
  created_by: string
  created_at: string
}

/** lend = 谁欠我，borrow = 我欠谁；不计入收支统计 */
export type DebtDirection = 'lend' | 'borrow'

export interface Debt {
  id: string
  ledger_id: string
  direction: DebtDirection
  counterparty: string
  amount: number
  paid_amount: number
  due_date: string | null
  note: string | null
  created_by: string
  created_at: string
}

export interface CreditCard {
  id: string
  ledger_id: string
  name: string
  bill_day: number
  due_day: number
  active: boolean
  created_by: string
  created_at: string
}

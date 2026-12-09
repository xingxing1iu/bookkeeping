export type TxType = 'expense' | 'income'

export interface Transaction {
  id: string
  user_id: string
  type: TxType
  amount: number
  category: string
  note: string | null
  occurred_at: string
  created_at: string
  external_id?: string | null
}

/** category 为空字符串时代表「本月总预算」 */
export interface Budget {
  id: string
  user_id: string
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

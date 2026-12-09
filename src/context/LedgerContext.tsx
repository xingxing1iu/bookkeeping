import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { pad } from '../lib/date'
import { supabase } from '../lib/supabase'
import type { LedgerRole, LedgerWithRole } from '../lib/types'
import { useAuth } from './AuthContext'

const STORAGE_KEY = 'bookkeeping.currentLedger'

interface LedgerValue {
  ledgers: LedgerWithRole[]
  current: LedgerWithRole | null
  role: LedgerRole | null
  canEdit: boolean
  loading: boolean
  error: string | null
  switchLedger: (id: string) => void
  refresh: () => Promise<void>
}

const LedgerContext = createContext<LedgerValue>({
  ledgers: [],
  current: null,
  role: null,
  canEdit: false,
  loading: true,
  error: null,
  switchLedger: () => {},
  refresh: async () => {},
})

interface LedgerRow {
  id: string
  name: string
  owner_id: string
  created_at: string
  role: LedgerRole
}

export function LedgerProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const userId = session?.user.id ?? null
  const [ledgers, setLedgers] = useState<LedgerWithRole[]>([])
  const [currentId, setCurrentId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY)
    } catch {
      return null
    }
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!userId) {
      setLedgers([])
      setLoading(false)
      return
    }

    setLoading(true)
    setError(null)

    // 可访问账本由数据库按关系实时计算，客户端不复制成员行
    const query = () => supabase.rpc('list_my_ledgers')

    let { data, error: err } = await query()

    // 老账号可能还没有账本，兜底创建一个
    if (!err && (data ?? []).length === 0) {
      const { error: ensureError } = await supabase.rpc('ensure_my_ledger')
      if (ensureError) {
        setError(ensureError.message)
        setLoading(false)
        return
      }
      const retry = await query()
      data = retry.data
      err = retry.error
    }

    if (err) {
      setError(err.message)
      setLoading(false)
      return
    }

    const rows = ((data ?? []) as unknown as LedgerRow[])
      .map((row) => ({
        id: row.id,
        name: row.name,
        owner_id: row.owner_id,
        created_at: row.created_at,
        role: row.role,
      }))
      .sort((a, b) => a.created_at.localeCompare(b.created_at))

    setLedgers(rows)
    setLoading(false)
  }, [userId])

  useEffect(() => {
    void load()
  }, [load])

  const current = useMemo(
    () => ledgers.find((item) => item.id === currentId) ?? ledgers[0] ?? null,
    [ledgers, currentId],
  )

  useEffect(() => {
    if (!current) return
    try {
      localStorage.setItem(STORAGE_KEY, current.id)
    } catch {
      // 忽略隐私模式下的写入失败
    }
  }, [current])

  // 打开应用时自动补记当月固定收支（每月每账本只尝试一次）
  useEffect(() => {
    if (!current || current.role !== 'owner') return
    const now = new Date()
    const month = `${now.getFullYear()}-${pad(now.getMonth() + 1)}`
    const key = `bookkeeping.recurring.${current.id}.${month}`
    try {
      if (localStorage.getItem(key)) return
    } catch {
      return
    }
    supabase.rpc('generate_recurring', { p_ledger_id: current.id }).then(({ error: rpcError }) => {
      if (rpcError) return
      try {
        localStorage.setItem(key, '1')
      } catch {
        // 忽略
      }
    })
  }, [current])

  const value: LedgerValue = {
    ledgers,
    current,
    role: current?.role ?? null,
    canEdit: current?.role === 'owner',
    loading,
    error,
    switchLedger: (id: string) => setCurrentId(id),
    refresh: load,
  }

  return <LedgerContext.Provider value={value}>{children}</LedgerContext.Provider>
}

export function useLedger() {
  return useContext(LedgerContext)
}

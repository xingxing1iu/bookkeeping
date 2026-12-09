import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { pad, today } from '../lib/date'
import { supabase } from '../lib/supabase'
import type { Ledger, LedgerRole, LedgerWithRole } from '../lib/types'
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

interface MemberRow {
  role: LedgerRole
  ledger: Ledger | Ledger[] | null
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

    const query = () =>
      supabase
        .from('ledger_members')
        .select('role, ledger:ledgers!inner(id,name,owner_id,created_at)')
        .eq('user_id', userId)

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

    const rows = ((data ?? []) as unknown as MemberRow[])
      .map((row) => {
        const ledger = Array.isArray(row.ledger) ? row.ledger[0] : row.ledger
        if (!ledger) return null
        return { ...ledger, role: row.role }
      })
      .filter((row): row is LedgerWithRole => Boolean(row))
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

  // 自动同步家人账本（每天一次）：把我邀请过的人的主账本并入可切换列表
  useEffect(() => {
    if (loading || !userId) return
    if (!ledgers.some((item) => item.role === 'owner')) return
    const key = `bookkeeping.familySync.${userId}.${today()}`
    try {
      if (localStorage.getItem(key)) return
    } catch {
      return
    }
    supabase.rpc('sync_family_ledgers').then(({ data, error: rpcError }) => {
      if (rpcError) return
      try {
        localStorage.setItem(key, '1')
      } catch {
        // 忽略
      }
      if (Number(data) > 0) void load()
    })
  }, [loading, ledgers, userId, load])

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

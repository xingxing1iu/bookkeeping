import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { useAuth } from './AuthContext'
import { useLedger } from './LedgerContext'
import { setRuntimeCategories } from '../lib/categories'
import { supabase } from '../lib/supabase'
import type { TxType } from '../lib/types'

export interface CustomCategory {
  id: string
  ledger_id: string
  type: TxType
  name: string
  color: string
  created_at: string
}

interface CategoryValue {
  customs: CustomCategory[]
  loading: boolean
  add: (type: TxType, name: string, color: string) => Promise<string | null>
  remove: (id: string) => Promise<string | null>
  refresh: () => Promise<void>
}

const CategoryContext = createContext<CategoryValue>({
  customs: [],
  loading: false,
  add: async () => null,
  remove: async () => null,
  refresh: async () => {},
})

export function CategoryProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const { current } = useLedger()
  const ledgerId = current?.id ?? null
  const [customs, setCustoms] = useState<CustomCategory[]>([])
  const [loading, setLoading] = useState(false)

  const reload = useCallback(async () => {
    if (!ledgerId) {
      setRuntimeCategories([])
      setCustoms([])
      return
    }
    setLoading(true)
    const { data, error } = await supabase
      .from('categories')
      .select('*')
      .eq('ledger_id', ledgerId)
      .order('created_at')
    if (!error) {
      const rows = (data ?? []) as CustomCategory[]
      setRuntimeCategories(rows)
      setCustoms(rows)
    }
    setLoading(false)
  }, [ledgerId])

  useEffect(() => {
    void reload()
  }, [reload])

  const add = async (type: TxType, name: string, color: string) => {
    if (!ledgerId) return '请先登录'
    const { error } = await supabase.from('categories').insert({
      ledger_id: ledgerId,
      type,
      name,
      color,
      created_by: session?.user.id ?? null,
    })
    if (error) {
      if (error.code === '23505') return '这个分类已经存在'
      return error.message
    }
    await reload()
    return null
  }

  const remove = async (id: string) => {
    const { error } = await supabase.from('categories').delete().eq('id', id)
    if (error) return error.message
    await reload()
    return null
  }

  return (
    <CategoryContext.Provider value={{ customs, loading, add, remove, refresh: reload }}>
      {children}
    </CategoryContext.Provider>
  )
}

export function useCategories() {
  return useContext(CategoryContext)
}

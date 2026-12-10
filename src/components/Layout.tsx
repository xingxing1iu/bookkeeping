import { Loader2 } from 'lucide-react'
import { Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useLedger } from '../context/LedgerContext'
import TabBar from './TabBar'

export default function Layout() {
  const { session, loading: authLoading } = useAuth()
  const { loading, error, current } = useLedger()

  if (authLoading || loading) {
    return (
      <div className="app-shell items-center justify-center text-muted">
        <Loader2 className="animate-spin" size={22} />
      </div>
    )
  }

  // 未登录也可以浏览，只是没有数据
  if (session && (error || !current)) {
    return (
      <div className="app-shell justify-center px-6">
        <div className="card px-5 py-6">
          <p className="text-[14px] font-semibold">账本还不可用</p>
          <p className="mt-2 text-[12.5px] leading-relaxed text-muted">
            {error ?? '没有找到账本数据。'}
          </p>
          <p className="mt-3 text-[11.5px] leading-relaxed text-muted">
            如果刚升级到新版本，请先在 Supabase SQL Editor 执行
            supabase/migrate-v2.sql，再刷新页面。
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-primary mt-4 !py-2.5"
          >
            刷新重试
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="app-shell">
      <main className="flex-1 px-5 pb-28 pt-[max(18px,env(safe-area-inset-top))]">
        <Outlet />
      </main>
      <TabBar />
    </div>
  )
}

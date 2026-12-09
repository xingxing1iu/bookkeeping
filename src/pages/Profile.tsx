import { useEffect, useState } from 'react'
import { ChevronRight, LogOut, ScanLine, Database, FileUp, ReceiptText } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import InstallApp from '../components/InstallApp'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { isOcrConfigured } from '../lib/ocr'
import { supabase } from '../lib/supabase'

function StatusDot({ ok }: { ok: boolean }) {
  return (
    <span
      className={`h-1.5 w-1.5 rounded-full ${ok ? 'bg-primary' : 'bg-[#c9cdc6]'}`}
      aria-hidden
    />
  )
}

export default function Profile() {
  const { session, signOut } = useAuth()
  const navigate = useNavigate()
  const [count, setCount] = useState<number | null>(null)
  const [signingOut, setSigningOut] = useState(false)

  useEffect(() => {
    supabase
      .from('transactions')
      .select('*', { count: 'exact', head: true })
      .then(({ count: total }) => setCount(total ?? 0))
  }, [])

  const email = session?.user.email ?? ''
  const joined = session?.user.created_at
    ? new Date(session.user.created_at).toLocaleDateString('zh-CN')
    : '-'

  const logout = async () => {
    setSigningOut(true)
    await signOut()
    navigate('/login', { replace: true })
  }

  return (
    <div className="animate-fade-up">
      <PageHeader title="我的" subtitle="账号与数据" />

      <section className="card flex items-center gap-4 p-5">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-[20px] font-semibold uppercase text-primary">
          {email.charAt(0) || '账'}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[14.5px] font-semibold">{email || '未登录'}</p>
          <p className="mt-1 text-[11.5px] text-muted">加入于 {joined}</p>
        </div>
      </section>

      <section className="card mt-4 divide-y divide-line/70 px-5">
        <div className="flex items-center gap-3 py-4">
          <ReceiptText size={17} className="text-muted" />
          <span className="flex-1 text-[13.5px]">累计记账</span>
          <span className="num text-[13.5px] font-semibold">{count === null ? '—' : `${count} 笔`}</span>
        </div>
        <div className="flex items-center gap-3 py-4">
          <ScanLine size={17} className="text-muted" />
          <span className="flex-1 text-[13.5px]">截图识别</span>
          <StatusDot ok={isOcrConfigured} />
          <span className="text-[12px] text-muted">{isOcrConfigured ? '已配置' : '未配置'}</span>
        </div>
        <button
          type="button"
          onClick={() => navigate('/import')}
          className="flex w-full items-center gap-3 py-4 text-left"
        >
          <FileUp size={17} className="text-muted" />
          <span className="flex-1 text-[13.5px]">导入微信/支付宝账单</span>
          <ChevronRight size={15} className="text-[#c9cdc6]" />
        </button>
        <div className="flex items-center gap-3 py-4">
          <Database size={17} className="text-muted" />
          <span className="flex-1 text-[13.5px]">数据存储</span>
          <span className="text-[12px] text-muted">Supabase</span>
          <ChevronRight size={15} className="text-[#c9cdc6]" />
        </div>
      </section>

      <InstallApp />

      <button
        type="button"
        onClick={logout}
        disabled={signingOut}
        className="btn-ghost mt-4 w-full !py-3 text-expense"
      >
        <LogOut size={16} />
        退出登录
      </button>

      <p className="mt-8 text-center text-[10.5px] leading-relaxed text-muted">
        小账本 v1.0 · 数据仅存储在你自己的 Supabase 项目中
      </p>
    </div>
  )
}

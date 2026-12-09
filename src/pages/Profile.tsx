import { useEffect, useState } from 'react'
import {
  Brain,
  ChevronRight,
  CreditCard,
  Database,
  FileUp,
  HandCoins,
  LogOut,
  Palette,
  Repeat,
  ScanLine,
  ReceiptText,
  Users,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import InstallApp from '../components/InstallApp'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { useLedger } from '../context/LedgerContext'
import { isOcrConfigured } from '../lib/ocr'
import { supabase } from '../lib/supabase'
import { applyTheme, currentTheme, THEMES, type ThemeKey } from '../lib/theme'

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
  const { current, canEdit } = useLedger()
  const navigate = useNavigate()
  const [count, setCount] = useState<number | null>(null)
  const [signingOut, setSigningOut] = useState(false)
  const [theme, setTheme] = useState<ThemeKey>(currentTheme())

  useEffect(() => {
    if (!current) return
    supabase
      .from('transactions')
      .select('*', { count: 'exact', head: true })
      .eq('ledger_id', current.id)
      .then(({ count: total }) => setCount(total ?? 0))
  }, [current])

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

      <section className="card mt-4 px-5 py-4">
        <button
          type="button"
          onClick={() => navigate('/ledger')}
          className="flex w-full items-center gap-3 text-left"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Users size={17} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[13.5px] font-medium">当前账本 · {current?.name ?? '—'}</p>
            <p className="mt-0.5 text-[11.5px] text-muted">
              {canEdit ? '我是创建者，可编辑并邀请家人' : '共享账本 · 只读查看'}
            </p>
          </div>
          <ChevronRight size={15} className="text-[#c9cdc6]" />
        </button>
      </section>

      <section className="card mt-4 p-5">
        <div className="flex items-center gap-2">
          <Palette size={16} className="text-primary" />
          <h2 className="text-[13.5px] font-semibold">换皮肤</h2>
          <span className="ml-auto text-[11px] text-muted">立即生效</span>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2">
          {THEMES.map((item) => {
            const active = theme === item.key
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  applyTheme(item.key)
                  setTheme(item.key)
                }}
                aria-pressed={active}
                className={`flex flex-col items-center gap-1.5 rounded-2xl border px-1 py-2.5 transition ${
                  active ? 'border-primary/50 bg-primary/5' : 'border-line/80'
                }`}
              >
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-black/5"
                  style={{ background: item.paper }}
                >
                  <span className="h-4 w-4 rounded-full" style={{ background: item.primary }} />
                </span>
                <span className={`text-[11px] ${active ? 'font-semibold text-primary' : 'text-muted'}`}>
                  {item.label}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <section className="card mt-4 divide-y divide-line/70 px-5">
        <button
          type="button"
          onClick={() => navigate('/recurring')}
          className="flex w-full items-center gap-3 py-4 text-left"
        >
          <Repeat size={17} className="text-muted" />
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px]">固定收支</p>
            <p className="mt-0.5 text-[11px] text-muted">房租、会员、工资每月自动记账</p>
          </div>
          <ChevronRight size={15} className="text-[#c9cdc6]" />
        </button>
        <button
          type="button"
          onClick={() => navigate('/debts')}
          className="flex w-full items-center gap-3 py-4 text-left"
        >
          <HandCoins size={17} className="text-muted" />
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px]">借还台账</p>
            <p className="mt-0.5 text-[11px] text-muted">谁欠我钱、我欠谁钱，不计入收支</p>
          </div>
          <ChevronRight size={15} className="text-[#c9cdc6]" />
        </button>
        <button
          type="button"
          onClick={() => navigate('/cards')}
          className="flex w-full items-center gap-3 py-4 text-left"
        >
          <CreditCard size={17} className="text-muted" />
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px]">信用卡还款日</p>
            <p className="mt-0.5 text-[11px] text-muted">到期提醒，支持浏览器通知</p>
          </div>
          <ChevronRight size={15} className="text-[#c9cdc6]" />
        </button>
        <button
          type="button"
          onClick={() => navigate('/insights')}
          className="flex w-full items-center gap-3 py-4 text-left"
        >
          <Brain size={17} className="text-muted" />
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px]">消费心理报告</p>
            <p className="mt-0.5 text-[11px] text-muted">情绪标签与冲动消费分析</p>
          </div>
          <ChevronRight size={15} className="text-[#c9cdc6]" />
        </button>
        <div className="flex items-center gap-3 py-4">
          <ReceiptText size={17} className="text-muted" />
          <span className="flex-1 text-[13.5px]">本账本累计记账</span>
          <span className="num text-[13.5px] font-semibold">{count === null ? '—' : `${count} 笔`}</span>
        </div>
        <div className="flex items-center gap-3 py-4">
          <ScanLine size={17} className="text-muted" />
          <span className="flex-1 text-[13.5px]">截图识别</span>
          <StatusDot ok={isOcrConfigured} />
          <span className="text-[12px] text-muted">{isOcrConfigured ? '已配置' : '未配置'}</span>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => navigate('/import')}
            className="flex w-full items-center gap-3 py-4 text-left"
          >
            <FileUp size={17} className="text-muted" />
            <span className="flex-1 text-[13.5px]">导入微信/支付宝账单</span>
            <ChevronRight size={15} className="text-[#c9cdc6]" />
          </button>
        )}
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
        小账本 v1.1 · 数据仅存储在你自己的 Supabase 项目中
      </p>
    </div>
  )
}

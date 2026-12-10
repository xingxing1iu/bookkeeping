import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  Brain,
  Camera,
  ChevronRight,
  CreditCard,
  Database,
  FileUp,
  HandCoins,
  Loader2,
  LogIn,
  LogOut,
  Pencil,
  Repeat,
  ScanLine,
  ReceiptText,
  Tags,
  TrendingUp,
  Users,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import InstallApp from '../components/InstallApp'
import PageHeader from '../components/PageHeader'
import ThemePicker from '../components/ThemePicker'
import { useAuth } from '../context/AuthContext'
import { useLedger } from '../context/LedgerContext'
import { isOcrConfigured } from '../lib/ocr'
import { displayAccount } from '../lib/account'
import { supabase } from '../lib/supabase'

function StatusDot({ ok }: { ok: boolean }) {
  return (
    <span
      className={`h-1.5 w-1.5 rounded-full ${ok ? 'bg-primary' : 'bg-[#c9cdc6]'}`}
      aria-hidden
    />
  )
}

/** 头像上传前压缩到 256px 内，减少流量 */
async function shrinkImage(file: File) {
  const bitmap = await createImageBitmap(file)
  const size = Math.min(256, Math.min(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('无法处理这张图片')
  const scale = size / Math.min(bitmap.width, bitmap.height)
  const width = bitmap.width * scale
  const height = bitmap.height * scale
  ctx.drawImage(bitmap, (size - width) / 2, (size - height) / 2, width, height)
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('图片处理失败'))),
      'image/jpeg',
      0.85,
    )
  })
}

export default function Profile() {
  const { session, signOut } = useAuth()
  const { current, canEdit } = useLedger()
  const navigate = useNavigate()
  const [count, setCount] = useState<number | null>(null)
  const [signingOut, setSigningOut] = useState(false)

  useEffect(() => {
    if (!current) return
    supabase
      .from('transactions')
      .select('*', { count: 'exact', head: true })
      .eq('ledger_id', current.id)
      .then(({ count: total }) => setCount(total ?? 0))
  }, [current])

  const email = displayAccount(session?.user.email)
  const joined = session?.user.created_at
    ? new Date(session.user.created_at).toLocaleDateString('zh-CN')
    : '-'

  const meta = (session?.user.user_metadata ?? {}) as {
    display_name?: string
    avatar_url?: string
  }
  const nickname = (meta.display_name ?? '').trim()
  const avatarUrl = meta.avatar_url ?? ''

  const [editOpen, setEditOpen] = useState(false)
  const [draftName, setDraftName] = useState('')
  const [draftAvatar, setDraftAvatar] = useState('')
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)

  const openEdit = () => {
    setDraftName(nickname || email)
    setDraftAvatar(avatarUrl)
    setEditError(null)
    setEditOpen(true)
  }

  const pickAvatar = async (file?: File | null) => {
    if (!file || !session) return
    setUploading(true)
    setEditError(null)
    try {
      const blob = await shrinkImage(file)
      const path = `${session.user.id}/avatar-${Date.now()}.jpg`
      const { error } = await supabase.storage.from('avatars').upload(path, blob, {
        upsert: true,
        contentType: 'image/jpeg',
      })
      if (error) throw error
      const { data } = supabase.storage.from('avatars').getPublicUrl(path)
      setDraftAvatar(data.publicUrl)
    } catch (err) {
      const message = err instanceof Error ? err.message : ''
      setEditError(
        message.includes('row-level security') || message.includes('Bucket not found')
          ? '头像存储还没配置好：请在 Supabase 执行最新的 migrate-v2.sql（或在 Storage 里创建公开的 avatars 桶）'
          : message || '上传失败，请稍后重试',
      )
    } finally {
      setUploading(false)
    }
  }

  const saveProfile = async () => {
    if (!session) return
    setSaving(true)
    setEditError(null)
    const { error } = await supabase.auth.updateUser({
      data: {
        display_name: draftName.trim().slice(0, 12),
        avatar_url: draftAvatar,
      },
    })
    setSaving(false)
    if (error) {
      setEditError(error.message)
      return
    }
    setEditOpen(false)
  }

  const logout = async () => {
    setSigningOut(true)
    await signOut()
    navigate('/', { replace: true })
  }

  // 未登录：只展示登录入口与外观设置
  if (!session) {
    return (
      <div className="animate-fade-up">
        <PageHeader title="我的" subtitle="登录后开始记账" />

        <section className="card p-6 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <LogIn size={20} />
          </span>
          <p className="mt-3 text-[15px] font-semibold">还没有登录</p>
          <p className="mt-1.5 text-[12px] leading-relaxed text-muted">
            登录或注册后就能记账，数据同步到你的账号，换手机也不会丢。
          </p>
          <button type="button" onClick={() => navigate('/login')} className="btn-primary mt-5">
            登录 / 注册
          </button>
        </section>

        <ThemePicker />
        <InstallApp />

        <p className="mt-8 text-center text-[10.5px] leading-relaxed text-muted">小账本 v1.1</p>
      </div>
    )
  }

  return (
    <div className="animate-fade-up">
      <PageHeader title="我的" subtitle="账号与数据" />

      <section className="card flex items-center gap-4 p-5">
        <button type="button" onClick={openEdit} className="relative shrink-0">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt="头像"
              className="h-14 w-14 rounded-2xl object-cover"
            />
          ) : (
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-[20px] font-semibold uppercase text-primary">
              {(nickname || email).charAt(0) || '账'}
            </span>
          )}
          <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-muted shadow-card">
            <Pencil size={11} />
          </span>
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14.5px] font-semibold">{nickname || email || '未登录'}</p>
          <p className="mt-0.5 truncate text-[11.5px] text-muted">{email}</p>
          <p className="mt-0.5 text-[11px] text-muted">加入于 {joined}</p>
        </div>
        <button
          type="button"
          onClick={openEdit}
          className="shrink-0 rounded-full border border-line px-3 py-1 text-[11.5px] text-muted active:bg-black/5"
        >
          编辑
        </button>
      </section>

      {editOpen &&
        createPortal(
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/35 px-6 py-8 backdrop-blur-[2px]"
          onClick={() => setEditOpen(false)}
        >
          <div
            className="my-auto w-full max-w-[360px] rounded-3xl bg-paper p-5 shadow-[0_20px_60px_rgba(0,0,0,0.25)]"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 className="text-[15px] font-semibold">编辑资料</h2>

            <div className="mt-4 flex items-center gap-4">
              {draftAvatar ? (
                <img
                  src={draftAvatar}
                  alt="头像预览"
                  className="h-16 w-16 rounded-2xl object-cover"
                />
              ) : (
                <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-[22px] font-semibold uppercase text-primary">
                  {(draftName || email).charAt(0) || '账'}
                </span>
              )}
              <div>
                <label className="btn-ghost inline-flex cursor-pointer items-center gap-1.5 !py-2 text-[12px]">
                  {uploading ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Camera size={14} />
                  )}
                  {uploading ? '上传中…' : '更换头像'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void pickAvatar(e.target.files?.[0])}
                  />
                </label>
                {draftAvatar && (
                  <button
                    type="button"
                    onClick={() => setDraftAvatar('')}
                    className="mt-1.5 block text-[11px] text-muted underline underline-offset-2"
                  >
                    恢复默认头像
                  </button>
                )}
              </div>
            </div>

            <div className="mt-4">
              <label htmlFor="nickname" className="label mb-1.5 block">
                昵称
              </label>
              <input
                id="nickname"
                value={draftName}
                onChange={(e) => setDraftName(e.target.value.slice(0, 12))}
                placeholder="给自己起个名字"
                className="field"
              />
            </div>

            {editError && <p className="mt-3 text-[12px] leading-relaxed text-expense">{editError}</p>}

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="btn-ghost flex-1 !py-2.5 text-[13px]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={saveProfile}
                disabled={saving || uploading}
                className="btn-primary !mt-0 flex-1 !py-2.5 text-[13px]"
              >
                {saving && <Loader2 size={15} className="animate-spin" />}
                保存
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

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

      <ThemePicker />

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
          onClick={() => navigate('/categories')}
          className="flex w-full items-center gap-3 py-4 text-left"
        >
          <Tags size={17} className="text-muted" />
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px]">分类管理</p>
            <p className="mt-0.5 text-[11px] text-muted">新增自己的支出分类</p>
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
          onClick={() => navigate('/year')}
          className="flex w-full items-center gap-3 py-4 text-left"
        >
          <TrendingUp size={17} className="text-muted" />
          <div className="min-w-0 flex-1">
            <p className="text-[13.5px]">年度统计</p>
            <p className="mt-0.5 text-[11px] text-muted">全年收支、月度趋势与分类占比</p>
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

import { useState, type FormEvent } from 'react'
import { Eye, EyeOff, Loader2, NotebookPen } from 'lucide-react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { hasSeenWelcome } from '../lib/onboarding'
import { supabase } from '../lib/supabase'

function translateAuthError(message: string) {
  if (message.includes('Invalid login credentials')) return '邮箱或密码不正确'
  if (message.includes('Email not confirmed')) return '邮箱尚未验证，请先查收确认邮件'
  if (message.includes('User already registered')) return '该邮箱已注册，请直接登录'
  if (message.includes('Password should be at least')) return '密码至少需要 6 位'
  if (message.includes('Unable to validate email')) return '邮箱格式不正确'
  if (message.includes('For security purposes')) return '操作过于频繁，请稍后再试'
  return message
}

export default function Auth() {
  const { session, loading } = useAuth()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  if (!loading && session) return <Navigate to="/" replace />
  // 首次进入先看介绍，避免旧的 #/login 地址直接落在登录页
  if (!loading && !hasSeenWelcome()) return <Navigate to="/welcome" replace />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !password) {
      setError('请填写邮箱和密码')
      return
    }
    if (mode === 'register' && password.length < 6) {
      setError('密码至少需要 6 位')
      return
    }
    setBusy(true)
    setError(null)
    setNotice(null)

    if (mode === 'login') {
      const { error: err } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (err) setError(translateAuthError(err.message))
    } else {
      const { data, error: err } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      })
      if (err) {
        setError(translateAuthError(err.message))
      } else if (!data.session) {
        setNotice('注册成功，请到邮箱点击确认链接后再登录')
        setMode('login')
        setPassword('')
      }
    }
    setBusy(false)
  }

  return (
    <div className="app-shell justify-center px-7 pb-12 pt-[max(64px,env(safe-area-inset-top))]">
      <div className="mb-10 animate-fade-up">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-white shadow-[0_10px_24px_rgba(15,122,99,0.28)]">
          <NotebookPen size={26} />
        </div>
        <h1 className="mt-5 text-[30px] font-semibold tracking-tight">小账本</h1>
        <p className="mt-1.5 text-[13.5px] text-muted">记录每一笔，心里更有数</p>
      </div>

      <div className="animate-fade-up rounded-3xl border border-line/80 bg-white p-5 shadow-card">
        <div className="mb-5 flex rounded-full bg-[#f0f0ea] p-1">
          {(['login', 'register'] as const).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => {
                setMode(item)
                setError(null)
                setNotice(null)
              }}
              className={`flex-1 rounded-full py-2 text-[13px] font-semibold transition ${
                mode === item ? 'bg-white text-ink shadow-sm' : 'text-muted'
              }`}
            >
              {item === 'login' ? '登录' : '注册'}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="space-y-3">
          <div>
            <label htmlFor="email" className="label mb-1.5 block">
              邮箱
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="field"
            />
          </div>

          <div>
            <label htmlFor="password" className="label mb-1.5 block">
              密码
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === 'register' ? '至少 6 位' : '输入密码'}
                className="field pr-11"
              />
              <button
                type="button"
                aria-label={showPassword ? '隐藏密码' : '显示密码'}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-muted"
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          {error && <p className="text-[12.5px] text-expense">{error}</p>}
          {notice && <p className="text-[12.5px] text-primary">{notice}</p>}

          <button type="submit" disabled={busy} className="btn-primary !mt-5">
            {busy && <Loader2 size={17} className="animate-spin" />}
            {mode === 'login' ? '登录' : '创建账号'}
          </button>
        </form>
      </div>

      <p className="mt-6 text-center text-[11.5px] leading-relaxed text-muted">
        数据保存在你自己的 Supabase 项目中
        <br />
        仅你本人可见
      </p>

      <div className="mt-3 text-center">
        <Link
          to="/welcome"
          className="text-[11.5px] text-muted underline decoration-line underline-offset-4"
        >
          查看功能介绍
        </Link>
      </div>
    </div>
  )
}

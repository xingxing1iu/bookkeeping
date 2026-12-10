import {
  ArrowRight,
  Brain,
  CreditCard,
  Loader2,
  NotebookPen,
  Repeat,
  Users,
} from 'lucide-react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { markWelcomeSeen } from '../lib/onboarding'

const FEATURES = [
  {
    icon: Repeat,
    title: '固定收支自动记',
    desc: '房租、会员、工资到日子自动入账',
  },
  {
    icon: Users,
    title: '和家人一起看',
    desc: '邀请家人，互相只读查看账本',
  },
  {
    icon: Brain,
    title: '消费心理报告',
    desc: '看看钱都花在什么情绪上',
  },
  {
    icon: CreditCard,
    title: '信用卡还款提醒',
    desc: '账单日、还款日不错过',
  },
]

export default function Welcome() {
  const { session, loading } = useAuth()
  const navigate = useNavigate()

  if (!loading && session) return <Navigate to="/" replace />

  const start = () => {
    markWelcomeSeen()
    navigate('/login', { replace: true })
  }

  if (loading) {
    return (
      <div className="app-shell items-center justify-center text-muted">
        <Loader2 className="animate-spin" size={22} />
      </div>
    )
  }

  return (
    <div className="app-shell justify-center px-7 pb-10 pt-[max(56px,env(safe-area-inset-top))]">
      <div className="animate-fade-up">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-white shadow-[0_10px_24px_rgba(15,122,99,0.28)]">
          <NotebookPen size={26} />
        </div>
        <h1 className="mt-6 text-[30px] font-semibold tracking-tight">小账本</h1>
        <p className="mt-2 text-[13.5px] leading-relaxed text-muted">
          不光记下花了多少，
          <br />
          也记下花得开不开心。
        </p>
      </div>

      <div className="mt-8 space-y-2.5">
        {FEATURES.map((feature) => {
          const Icon = feature.icon
          return (
            <div
              key={feature.title}
              className="card home-card flex items-center gap-3 px-4 py-3.5"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon size={17} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] font-medium">{feature.title}</p>
                <p className="mt-0.5 truncate text-[11.5px] text-muted">{feature.desc}</p>
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-8 space-y-2.5">
        <button type="button" onClick={start} className="btn-primary">
          开始使用
          <ArrowRight size={17} />
        </button>
        <button type="button" onClick={start} className="btn-ghost">
          我已有账号，直接登录
        </button>
      </div>

      <p className="mt-6 text-center text-[11px] leading-relaxed text-muted">
        数据保存在你自己的 Supabase 项目中，仅你本人可见
      </p>
    </div>
  )
}

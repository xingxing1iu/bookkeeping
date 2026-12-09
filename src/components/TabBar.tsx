import { Home, PiggyBank, Plus, ReceiptText, User } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useLedger } from '../context/LedgerContext'

const items = [
  { to: '/', label: '首页', icon: Home, end: true },
  { to: '/transactions', label: '明细', icon: ReceiptText, end: false },
  { to: '/new', label: '记一笔', icon: Plus, center: true, end: false },
  { to: '/budget', label: '预算', icon: PiggyBank, end: false },
  { to: '/profile', label: '我的', icon: User, end: false },
]

export default function TabBar() {
  const { canEdit } = useLedger()
  // 只读账本不显示「记一笔」入口
  const visible = canEdit ? items : items.filter((item) => item.to !== '/new')

  return (
    <nav className="fixed bottom-0 left-1/2 z-30 w-full max-w-[480px] -translate-x-1/2 border-t border-line/80 bg-paper/90 backdrop-blur-xl">
      <div
        className={`grid px-1.5 pb-[max(8px,env(safe-area-inset-bottom))] pt-2 ${
          canEdit ? 'grid-cols-5' : 'grid-cols-4'
        }`}
      >
        {visible.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `flex flex-col items-center gap-1 ${
                  item.center ? '' : isActive ? 'text-primary' : 'text-muted'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {item.center ? (
                    <span className="-mt-6 flex h-12 w-12 items-center justify-center rounded-full bg-primary text-white shadow-[0_8px_20px_rgba(15,122,99,0.35)] transition active:scale-95">
                      <Icon size={24} strokeWidth={2.4} />
                    </span>
                  ) : (
                    <Icon size={21} strokeWidth={isActive ? 2.3 : 1.9} />
                  )}
                  <span className={`text-[10.5px] ${item.center ? 'font-semibold text-primary' : ''}`}>
                    {item.label}
                  </span>
                </>
              )}
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}

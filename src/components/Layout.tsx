import { Outlet } from 'react-router-dom'
import TabBar from './TabBar'

export default function Layout() {
  return (
    <div className="app-shell">
      <main className="flex-1 px-5 pb-28 pt-[max(18px,env(safe-area-inset-top))]">
        <Outlet />
      </main>
      <TabBar />
    </div>
  )
}

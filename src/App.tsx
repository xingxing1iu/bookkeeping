import type { ReactNode } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { AuthProvider, useAuth } from './context/AuthContext'
import { CategoryProvider } from './context/CategoryContext'
import { LedgerProvider } from './context/LedgerContext'
import { MonthProvider } from './context/MonthContext'
import { isSupabaseConfigured } from './lib/supabase'
import AddTransaction from './pages/AddTransaction'
import Auth from './pages/Auth'
import BudgetPage from './pages/Budget'
import Categories from './pages/Categories'
import Cards from './pages/Cards'
import Dashboard from './pages/Dashboard'
import Debts from './pages/Debts'
import EditTransaction from './pages/EditTransaction'
import ImportBills from './pages/ImportBills'
import Insights from './pages/Insights'
import LedgerPage from './pages/Ledger'
import Profile from './pages/Profile'
import Recurring from './pages/Recurring'
import Setup from './pages/Setup'
import Transactions from './pages/Transactions'
import YearStats from './pages/YearStats'

/** 需要登录才能进入的页面：未登录时跳到登录页 */
function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth()

  if (loading) {
    return (
      <div className="app-shell items-center justify-center text-[12.5px] text-muted">加载中…</div>
    )
  }

  if (!session) return <Navigate to="/login" replace />

  return <>{children}</>
}

export default function App() {
  if (!isSupabaseConfigured) return <Setup />

  return (
    <HashRouter>
      <AuthProvider>
        <LedgerProvider>
          <CategoryProvider>
            <MonthProvider>
            <Routes>
            <Route path="/login" element={<Auth />} />
            <Route element={<Layout />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/transactions" element={<Transactions />} />
              <Route
                path="/new"
                element={
                  <RequireAuth>
                    <AddTransaction />
                  </RequireAuth>
                }
              />
              <Route
                path="/edit/:id"
                element={
                  <RequireAuth>
                    <EditTransaction />
                  </RequireAuth>
                }
              />
              <Route path="/budget" element={<BudgetPage />} />
              <Route
                path="/import"
                element={
                  <RequireAuth>
                    <ImportBills />
                  </RequireAuth>
                }
              />
              <Route path="/recurring" element={<Recurring />} />
              <Route path="/debts" element={<Debts />} />
              <Route path="/cards" element={<Cards />} />
              <Route path="/insights" element={<Insights />} />
              <Route path="/year" element={<YearStats />} />
              <Route path="/ledger" element={<LedgerPage />} />
              <Route
                path="/categories"
                element={
                  <RequireAuth>
                    <Categories />
                  </RequireAuth>
                }
              />
              <Route path="/profile" element={<Profile />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            </MonthProvider>
          </CategoryProvider>
        </LedgerProvider>
      </AuthProvider>
    </HashRouter>
  )
}

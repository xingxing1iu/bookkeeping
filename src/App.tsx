import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { AuthProvider, useAuth } from './context/AuthContext'
import { LedgerProvider } from './context/LedgerContext'
import { isSupabaseConfigured } from './lib/supabase'
import { hasSeenWelcome } from './lib/onboarding'
import AddTransaction from './pages/AddTransaction'
import Auth from './pages/Auth'
import BudgetPage from './pages/Budget'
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
import Welcome from './pages/Welcome'

function ProtectedLayout() {
  const { session, loading } = useAuth()

  if (loading) {
    return (
      <div className="app-shell items-center justify-center text-[12.5px] text-muted">加载中…</div>
    )
  }

  if (!session) return <Navigate to={hasSeenWelcome() ? '/login' : '/welcome'} replace />

  return <Layout />
}

export default function App() {
  if (!isSupabaseConfigured) return <Setup />

  return (
    <HashRouter>
      <AuthProvider>
        <LedgerProvider>
          <Routes>
            <Route path="/welcome" element={<Welcome />} />
          <Route path="/login" element={<Auth />} />
            <Route element={<ProtectedLayout />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/transactions" element={<Transactions />} />
              <Route path="/new" element={<AddTransaction />} />
              <Route path="/edit/:id" element={<EditTransaction />} />
              <Route path="/budget" element={<BudgetPage />} />
              <Route path="/import" element={<ImportBills />} />
              <Route path="/recurring" element={<Recurring />} />
              <Route path="/debts" element={<Debts />} />
              <Route path="/cards" element={<Cards />} />
              <Route path="/insights" element={<Insights />} />
              <Route path="/ledger" element={<LedgerPage />} />
              <Route path="/profile" element={<Profile />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </LedgerProvider>
      </AuthProvider>
    </HashRouter>
  )
}

import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { AuthProvider, useAuth } from './context/AuthContext'
import { isSupabaseConfigured } from './lib/supabase'
import AddTransaction from './pages/AddTransaction'
import Auth from './pages/Auth'
import BudgetPage from './pages/Budget'
import Dashboard from './pages/Dashboard'
import EditTransaction from './pages/EditTransaction'
import ImportBills from './pages/ImportBills'
import Profile from './pages/Profile'
import Setup from './pages/Setup'
import Transactions from './pages/Transactions'

function ProtectedLayout() {
  const { session, loading } = useAuth()

  if (loading) {
    return (
      <div className="app-shell items-center justify-center text-[12.5px] text-muted">加载中…</div>
    )
  }

  if (!session) return <Navigate to="/login" replace />

  return <Layout />
}

export default function App() {
  if (!isSupabaseConfigured) return <Setup />

  return (
    <HashRouter>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Auth />} />
          <Route element={<ProtectedLayout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/transactions" element={<Transactions />} />
            <Route path="/new" element={<AddTransaction />} />
            <Route path="/edit/:id" element={<EditTransaction />} />
            <Route path="/budget" element={<BudgetPage />} />
            <Route path="/import" element={<ImportBills />} />
            <Route path="/profile" element={<Profile />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </HashRouter>
  )
}

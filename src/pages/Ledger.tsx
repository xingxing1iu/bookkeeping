import { useEffect, useState } from 'react'
import { Check, Loader2, Plus, RefreshCw, ShieldCheck, Users } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import { useLedger } from '../context/LedgerContext'
import { supabase } from '../lib/supabase'
import type { LedgerMember } from '../lib/types'

export default function LedgerPage() {
  const { ledgers, current, canEdit, switchLedger, refresh } = useLedger()
  const [members, setMembers] = useState<LedgerMember[]>([])
  const [membersLoading, setMembersLoading] = useState(true)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviting, setInviting] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [newName, setNewName] = useState('')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  const loadMembers = async () => {
    if (!current) return
    setMembersLoading(true)
    const { data, error: err } = await supabase.rpc('list_ledger_members', {
      p_ledger_id: current.id,
    })
    if (err) setError(err.message)
    else setMembers((data ?? []) as LedgerMember[])
    setMembersLoading(false)
  }

  useEffect(() => {
    void loadMembers()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id])

  const invite = async () => {
    if (!current || !inviteEmail.trim()) return
    setInviting(true)
    setError(null)
    setMessage(null)
    const { error: err } = await supabase.rpc('invite_to_ledger', {
      p_ledger_id: current.id,
      p_email: inviteEmail.trim(),
    })
    setInviting(false)
    if (err) {
      setError(err.message)
      return
    }
    setInviteEmail('')
    await refresh()
    void loadMembers()
    setMessage('已互相关联：对方可只读查看你的账本，你也能在下方切换到对方的账本')
  }

  const syncFamily = async () => {
    setSyncing(true)
    setError(null)
    setMessage(null)
    const { data, error: err } = await supabase.rpc('sync_family_ledgers')
    if (err) {
      setSyncing(false)
      setError(
        err.code === 'PGRST202' || /find the function/i.test(err.message)
          ? '数据库还没有更新，请先在 Supabase SQL Editor 重新执行 supabase/migrate-v2.sql'
          : err.message,
      )
      return
    }
    await refresh()
    setSyncing(false)
    const added = Number(data) || 0
    setMessage(
      added > 0
        ? `已关联 ${added} 个家人账本，可在下方「切换账本」查看`
        : '没有新的家人账本；请确认对方已注册并至少登录过一次小账本',
    )
  }

  const create = async () => {
    setCreating(true)
    setError(null)
    setMessage(null)
    const { data, error: err } = await supabase.rpc('create_ledger', {
      p_name: newName.trim() || '新账本',
    })
    if (err) {
      setError(err.message)
      setCreating(false)
      return
    }
    setNewName('')
    await refresh()
    if (typeof data === 'string') switchLedger(data)
    setCreating(false)
    setMessage('账本已创建并切换')
  }

  if (!current) return null

  return (
    <div className="animate-fade-up">
      <PageHeader title="账本与家人" subtitle="共同记账，互相只读" back />

      <section className="card p-5">
        <div className="flex items-center gap-2">
          <Users size={16} className="text-primary" />
          <h2 className="text-[14px] font-semibold">{current.name}</h2>
          <span className={`chip ml-auto ${canEdit ? 'bg-primary/10 text-primary' : 'bg-[#f0f0ea] text-muted'}`}>
            {canEdit ? '创建者' : '只读成员'}
          </span>
        </div>

        <div className="mt-3 divide-y divide-line/70">
          {membersLoading ? (
            <div className="flex justify-center py-6 text-muted">
              <Loader2 className="animate-spin" size={18} />
            </div>
          ) : (
            members.map((member) => (
              <div key={member.user_id} className="flex items-center gap-3 py-2.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f2f2ec] text-[11px] font-semibold uppercase text-muted">
                  {member.email.charAt(0)}
                </span>
                <p className="min-w-0 flex-1 truncate text-[12.5px]">{member.email}</p>
                <span className="text-[11px] text-muted">
                  {member.role === 'owner' ? '创建者（可编辑）' : '只读'}
                </span>
              </div>
            ))
          )}
        </div>

        {canEdit && (
          <div className="mt-4 border-t border-line/70 pt-4">
            <p className="label mb-2">邀请家人（需先注册小账本）</p>
            <div className="flex gap-2">
              <input
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                type="email"
                placeholder="对方的注册邮箱"
                className="field flex-1 !py-2.5 text-[13px]"
              />
              <button
                type="button"
                onClick={invite}
                disabled={inviting || !inviteEmail.trim()}
                className="btn-primary w-auto shrink-0 !px-4 !py-2.5 text-[13px]"
              >
                {inviting ? <Loader2 size={15} className="animate-spin" /> : null}
                邀请
              </button>
            </div>
            <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
              <ShieldCheck size={13} className="mt-0.5 shrink-0" />
              双方互相只读：对方能查看你的账本，你也能在下方「切换账本」查看对方的主账本，都不能修改数据。
            </p>
            <button
              type="button"
              onClick={syncFamily}
              disabled={syncing}
              className="btn-ghost mt-3 w-full !py-2.5 text-[13px]"
            >
              {syncing ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />}
              同步家人账本
            </button>
          </div>
        )}

        {message && (
          <p className="mt-3 flex items-center gap-1.5 text-[12px] text-primary">
            <Check size={14} />
            {message}
          </p>
        )}
        {error && <p className="mt-3 text-[12px] text-expense">{error}</p>}
      </section>

      <section className="card mt-4 px-5 py-4">
        <h2 className="text-[13.5px] font-semibold">切换账本</h2>
        <div className="mt-2 divide-y divide-line/70">
          {ledgers.map((ledger) => {
            const active = ledger.id === current.id
            return (
              <button
                key={ledger.id}
                type="button"
                onClick={() => {
                  switchLedger(ledger.id)
                  setMessage(`已切换到「${ledger.name}」`)
                  setError(null)
                }}
                className="flex w-full items-center gap-3 py-3 text-left"
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    active ? 'bg-primary/10 text-primary' : 'bg-[#f2f2ec] text-muted'
                  }`}
                >
                  <Users size={16} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-medium">{ledger.name}</p>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {ledger.role === 'owner' ? '我是创建者' : '只读查看'}
                  </p>
                </div>
                {active ? (
                  <span className="flex items-center gap-1 text-[11.5px] font-medium text-primary">
                    <Check size={13} /> 当前
                  </span>
                ) : (
                  <span className="text-[11.5px] text-muted">切换</span>
                )}
              </button>
            )
          })}
        </div>
      </section>

      <section className="card mt-4 p-5">
        <h2 className="text-[13.5px] font-semibold">新建账本</h2>
        <p className="mt-1 text-[11.5px] text-muted">
          比如为孩子、父母单独记一本账，你的账号始终是创建者。
        </p>
        <div className="mt-3 flex gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value.slice(0, 20))}
            placeholder="账本名称"
            className="field flex-1 !py-2.5 text-[13px]"
          />
          <button
            type="button"
            onClick={create}
            disabled={creating}
            className="btn-primary w-auto shrink-0 !px-4 !py-2.5 text-[13px]"
          >
            {creating ? <Loader2 size={15} className="animate-spin" /> : <Plus size={15} />}
            创建
          </button>
        </div>
      </section>
    </div>
  )
}

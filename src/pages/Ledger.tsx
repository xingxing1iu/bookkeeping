import { useEffect, useState } from 'react'
import { Check, Loader2, Pencil, Plus, ShieldCheck, Trash2, Users } from 'lucide-react'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { useLedger } from '../context/LedgerContext'
import { normalizeAccount } from '../lib/account'
import { supabase } from '../lib/supabase'
import type { LedgerMember, LedgerWithRole } from '../lib/types'

export default function LedgerPage() {
  const { session } = useAuth()
  const { ledgers, current, canEdit, switchLedger, refresh } = useLedger()
  const [members, setMembers] = useState<LedgerMember[]>([])
  const [membersLoading, setMembersLoading] = useState(true)
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviting, setInviting] = useState(false)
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
      p_email: normalizeAccount(inviteEmail),
    })
    setInviting(false)
    if (err) {
      setError(err.message)
      return
    }
    setInviteEmail('')
    await refresh()
    void loadMembers()
    setMessage('已关联：对方可只读查看你的账本，你也可以在下方切换到对方的主账本')
  }

  const rename = async (ledger: LedgerWithRole) => {
    const tip =
      ledger.role === 'owner'
        ? '重命名账本（对方也会看到）'
        : '给这个共享账本起一个自己看的名字'
    const input = window.prompt(tip, ledger.name)
    if (input === null) return
    const name = input.trim().slice(0, 20)
    if (!name) return

    setError(null)
    setMessage(null)

    if (ledger.role === 'owner') {
      const { error: err } = await supabase.from('ledgers').update({ name }).eq('id', ledger.id)
      if (err) {
        setError(err.message)
        return
      }
    } else {
      if (!session) return
      const { error: err } = await supabase.from('ledger_aliases').upsert(
        { user_id: session.user.id, ledger_id: ledger.id, alias: name },
        { onConflict: 'user_id,ledger_id' },
      )
      if (err) {
        setError(err.message)
        return
      }
    }

    await refresh()
    setMessage('名称已更新')
  }

  const removeLedger = async (ledger: LedgerWithRole) => {
    const ok = window.confirm(
      `删除「${ledger.name}」？账本里的收支、预算、固定收支、借还、信用卡记录都会永久删除，无法恢复。`,
    )
    if (!ok) return

    setError(null)
    setMessage(null)
    const { error: err } = await supabase.from('ledgers').delete().eq('id', ledger.id)
    if (err) {
      setError(err.message)
      return
    }
    await refresh()
    setMessage(`已删除「${ledger.name}」`)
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
          <h2 className="min-w-0 flex-1 truncate text-[14px] font-semibold">{current.name}</h2>
          <span className={`chip ${canEdit ? 'bg-primary/10 text-primary' : 'bg-[#f0f0ea] text-muted'}`}>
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
                placeholder="对方的手机号或注册邮箱"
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
              互相只读：对方能查看你的账本，你也能在下方「切换账本」查看对方的主账本，都不能修改数据。
              只保存一条关联关系，不会复制数据。
            </p>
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
        <p className="mt-1 text-[11px] text-muted">点账本名切换；右侧可重命名，自己创建的账本可删除。</p>
        <div className="mt-2 divide-y divide-line/70">
          {ledgers.map((ledger) => {
            const active = ledger.id === current.id
            return (
              <div key={ledger.id} className="flex items-center gap-1 py-2">
                <button
                  type="button"
                  onClick={() => {
                    switchLedger(ledger.id)
                    setMessage(`已切换到「${ledger.name}」`)
                    setError(null)
                  }}
                  className="flex min-w-0 flex-1 items-center gap-3 rounded-xl py-1.5 text-left"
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
                      {active && <span className="ml-1.5 text-primary">· 当前</span>}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => rename(ledger)}
                  aria-label="重命名"
                  title="重命名"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-muted active:bg-black/5"
                >
                  <Pencil size={14} />
                </button>
                {ledger.role === 'owner' && (
                  <button
                    type="button"
                    onClick={() => removeLedger(ledger)}
                    aria-label="删除账本"
                    title="删除账本"
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-expense active:bg-black/5"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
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

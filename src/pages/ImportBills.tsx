import { useMemo, useRef, useState, type ChangeEvent } from 'react'
import { AlertCircle, CheckCircle2, FileUp, Loader2 } from 'lucide-react'
import { Navigate, useNavigate } from 'react-router-dom'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../context/AuthContext'
import { useLedger } from '../context/LedgerContext'
import { parseBillFile, type ParseResult } from '../lib/billImport'
import { fmtMoney } from '../lib/money'
import { supabase } from '../lib/supabase'

export default function ImportBills() {
  const { session } = useAuth()
  const { current, canEdit } = useLedger()
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const [result, setResult] = useState<ParseResult | null>(null)
  const [fileName, setFileName] = useState('')
  const [parsing, setParsing] = useState(false)
  const [importing, setImporting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [imported, setImported] = useState<number | null>(null)
  const [parsedTotal, setParsedTotal] = useState(0)
  const [verified, setVerified] = useState<{ total: number; latestMonth: string | null } | null>(null)

  const totals = useMemo(() => {
    let expense = 0
    let income = 0
    for (const item of result?.items ?? []) {
      if (item.type === 'expense') expense += item.amount
      else income += item.amount
    }
    return { expense, income }
  }, [result])

  if (!current || !canEdit) return <Navigate to="/" replace />

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setFileName(file.name)
    setParsing(true)
    setError(null)
    setResult(null)
    setImported(null)
    setVerified(null)
    setProgress(0)

    try {
      const parsed = await parseBillFile(file)
      setResult(parsed)
      setParsedTotal(parsed.items.length)
    } catch (err) {
      setError(err instanceof Error ? err.message : '账单解析失败')
    } finally {
      setParsing(false)
    }
  }

  const importAll = async () => {
    if (!result || !session || !current) return
    setImporting(true)
    setError(null)
    setImported(null)
    setVerified(null)

    try {
      const rows = result.items.map((item) => ({
        user_id: session.user.id,
        ledger_id: current.id,
        type: item.type,
        amount: item.amount,
        category: item.category,
        note: item.note || null,
        occurred_at: item.occurred_at,
        external_id: item.external_id,
      }))

      // 以数据库实际写入的行数为准：忽略重复后返回的才是真正新增的记录
      let inserted = 0
      for (let i = 0; i < rows.length; i += 200) {
        const { data: written, error: err } = await supabase
          .from('transactions')
          .upsert(rows.slice(i, i + 200), {
            onConflict: 'user_id,external_id',
            ignoreDuplicates: true,
          })
          .select('id')
        if (err) throw err
        inserted += (written ?? []).length
        setProgress(Math.min(100, Math.round(((i + 200) / rows.length) * 100)))
      }

      // 回查当前账本，确认数据真的入库
      const { count, error: countError } = await supabase
        .from('transactions')
        .select('*', { count: 'exact', head: true })
        .eq('ledger_id', current.id)
      if (countError) throw countError

      const { data: latest, error: latestError } = await supabase
        .from('transactions')
        .select('occurred_at')
        .eq('ledger_id', current.id)
        .order('occurred_at', { ascending: false })
        .limit(1)
      if (latestError) throw latestError

      setImported(inserted)
      setVerified({
        total: count ?? 0,
        latestMonth: latest?.[0]?.occurred_at?.slice(0, 7) ?? null,
      })
      setResult(null)
      setProgress(100)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      const detail = [
        (err as { code?: string }).code,
        (err as { details?: string }).details,
        (err as { hint?: string }).hint,
      ]
        .filter(Boolean)
        .join(' · ')
      setError(
        message.includes('external_id')
          ? '数据库缺少去重字段，请先在 Supabase SQL Editor 执行 supabase/migrate-v2.sql'
          : `导入失败：${message}${detail ? `（${detail}）` : ''}`,
      )
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className="animate-fade-up">
      <PageHeader title="导入账单" subtitle="微信 / 支付宝" back />

      <section className="card p-5">
        <div className="flex items-center gap-2">
          <FileUp size={17} className="text-primary" />
          <h2 className="text-[14px] font-semibold">选择账单文件</h2>
        </div>
        <p className="mt-2 text-[12px] leading-relaxed text-muted">
          支持微信、支付宝导出的 CSV 或 ZIP 文件；ZIP 带解压密码时请先解压出 CSV。文件只在浏览器内解析，再写入你自己的 Supabase 项目。
        </p>
        <input
          ref={inputRef}
          type="file"
          accept=".csv,.zip"
          onChange={onFile}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={parsing || importing}
          className="btn-primary mt-4 w-full !py-3"
        >
          {parsing ? <Loader2 size={16} className="animate-spin" /> : <FileUp size={16} />}
          {parsing ? '正在解析…' : '选择文件'}
        </button>
        {fileName && <p className="mt-2 truncate text-center text-[11.5px] text-muted">{fileName}</p>}
      </section>

      {error && (
        <div className="card mt-4 flex items-start gap-2 border border-expense/20 px-4 py-3 text-[12px] leading-relaxed text-expense">
          <AlertCircle size={15} className="mt-0.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {imported !== null && (
        <section className="card mt-4 px-5 py-6 text-center">
          {imported > 0 ? (
            <CheckCircle2 size={26} className="mx-auto text-primary" />
          ) : (
            <AlertCircle size={26} className="mx-auto text-[#c9a227]" />
          )}
          <p className="mt-3 text-[14px] font-semibold">
            {imported > 0 ? `本次新增 ${imported} 笔` : '没有新增记录'}
          </p>
          <p className="mt-1 text-[12px] text-muted">
            {imported > 0
              ? `账单共解析 ${parsedTotal} 笔，重复的 ${parsedTotal - imported} 笔已自动跳过`
              : `${parsedTotal} 笔在之前已经导入过，相同交易单号不会重复写入`}
          </p>
          {verified && (
            <p className="num mt-2 text-[11.5px] text-muted">
              本账本现有 {verified.total} 笔记录
              {verified.latestMonth
                ? `，最近一笔在 ${verified.latestMonth.replace('-', ' 年 ')} 月`
                : ''}
            </p>
          )}
          <div className="mt-4 flex gap-2">
            <button type="button" onClick={() => inputRef.current?.click()} className="btn-ghost flex-1 !py-2.5">
              继续导入
            </button>
            <button
              type="button"
              onClick={() => {
                const month = verified?.latestMonth
                navigate(month ? `/transactions?month=${month}-01` : '/transactions')
              }}
              className="btn-primary flex-1 !py-2.5"
            >
              查看明细
            </button>
          </div>
        </section>
      )}

      {result && (
        <>
          <section className="card mt-4 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold">
                {result.source === 'wechat' ? '微信支付账单' : '支付宝账单'}
              </h2>
              <span className="chip bg-primary/10 text-primary">{result.items.length} 笔</span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#faf9f6] px-3 py-3">
                <p className="text-[11px] text-muted">支出合计</p>
                <p className="num mt-1 text-[15px] font-semibold text-expense">{fmtMoney(totals.expense)}</p>
              </div>
              <div className="rounded-xl bg-[#faf9f6] px-3 py-3">
                <p className="text-[11px] text-muted">收入合计</p>
                <p className="num mt-1 text-[15px] font-semibold text-primary">{fmtMoney(totals.income)}</p>
              </div>
            </div>
            {result.skipped > 0 && (
              <p className="mt-3 text-[11.5px] text-muted">
                已跳过 {result.skipped} 条不计收支、已关闭或无法识别的记录
              </p>
            )}
          </section>

          <section className="card mt-4 px-4 py-2">
            <div className="flex items-center justify-between border-b border-line/70 py-2.5">
              <h2 className="text-[13px] font-semibold">预览</h2>
              <span className="text-[11.5px] text-muted">
                显示前 {Math.min(30, result.items.length)} 笔
              </span>
            </div>
            <div className="divide-y divide-line/70">
              {result.items.slice(0, 30).map((item, index) => (
                <div key={`${item.external_id ?? index}`} className="flex items-center gap-3 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12.5px]">{item.note || item.category}</p>
                    <p className="mt-0.5 text-[10.5px] text-muted">
                      {item.occurred_at} · {item.category}
                    </p>
                  </div>
                  <span
                    className={`num text-[12.5px] font-medium ${
                      item.type === 'expense' ? 'text-ink' : 'text-primary'
                    }`}
                  >
                    {item.type === 'expense' ? '-' : '+'}
                    {fmtMoney(item.amount)}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <button
            type="button"
            onClick={importAll}
            disabled={importing}
            className="btn-primary mt-4 w-full !py-3"
          >
            {importing ? <Loader2 size={16} className="animate-spin" /> : <FileUp size={16} />}
            {importing ? `正在导入 ${progress}%` : `导入 ${result.items.length} 笔`}
          </button>
        </>
      )}

      <details className="card mt-4 px-5 py-4">
        <summary className="cursor-pointer text-[13px] font-medium">如何导出账单</summary>
        <div className="mt-3 space-y-3 text-[12px] leading-relaxed text-muted">
          <p>
            <strong className="text-ink">微信：</strong>
            我 → 服务 → 钱包 → 账单 → 常见问题 → 下载账单 → 用于个人对账，按提示用解压密码解开后上传 CSV。
          </p>
          <p>
            <strong className="text-ink">支付宝：</strong>
            我的 → 账单 → 右上角 ··· → 开具交易流水证明 → 用于个人对账，填写邮箱后下载；有解压密码时先解压出 CSV。
          </p>
          <p>重复导入同一份账单不会产生重复记录，会按交易单号自动跳过。</p>
          <p className="text-[11px]">
            如果导入提示缺少 external_id 字段，请在 Supabase SQL Editor 执行：alter table
            public.transactions add column if not exists external_id text; create unique index if
            not exists transactions_user_external_idx on public.transactions (user_id, external_id);
          </p>
        </div>
      </details>
    </div>
  )
}

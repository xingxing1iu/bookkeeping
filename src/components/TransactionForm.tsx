import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Check, ImagePlus, Loader2, ScanLine } from 'lucide-react'
import { useCategories } from '../context/CategoryContext'
import { categoriesOf } from '../lib/categories'
import { today } from '../lib/date'
import { EMOTIONS } from '../lib/emotions'
import { compressImage, isOcrConfigured, ocrMode, recognizeScreenshot } from '../lib/ocr'
import { sanitizeAmount } from '../lib/money'
import { supabase } from '../lib/supabase'
import type { Emotion, TxType } from '../lib/types'

export interface TxFormValues {
  type: TxType
  amount: number
  category: string
  note: string
  occurred_at: string
  emotion: Emotion | null
}

interface Props {
  initial?: {
    type?: TxType
    amount?: number | string
    category?: string
    note?: string | null
    occurred_at?: string
    emotion?: Emotion | null
  }
  submitLabel: string
  onSubmit: (values: TxFormValues) => Promise<void>
  showOcr?: boolean
}

export default function TransactionForm({ initial, submitLabel, onSubmit, showOcr }: Props) {
  // 订阅自定义分类，账本切换或新增分类后自动刷新可选项
  useCategories()
  const initialType = initial?.type ?? 'expense'
  const [type, setType] = useState<TxType>(initialType)
  const [amount, setAmount] = useState(initial?.amount ? String(initial.amount) : '')
  const [category, setCategory] = useState(
    initial?.category ?? categoriesOf(initialType)[0].name,
  )
  const [note, setNote] = useState(initial?.note ?? '')
  const [occurredAt, setOccurredAt] = useState(initial?.occurred_at ?? today())
  const [emotion, setEmotion] = useState<Emotion | null>(initial?.emotion ?? null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const [ocrBusy, setOcrBusy] = useState(false)
  const [ocrError, setOcrError] = useState<string | null>(null)
  const [ocrFilled, setOcrFilled] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const categories = categoriesOf(type)

  useEffect(() => {
    if (!categories.some((c) => c.name === category)) {
      setCategory(categories[0].name)
    }
  }, [type, category, categories])

  const switchType = (next: TxType) => {
    if (next === type) return
    setType(next)
    setCategory(categoriesOf(next)[0].name)
    setEmotion(null)
  }

  const handleImage = async (file: File) => {
    setOcrError(null)
    setOcrFilled(false)
    setOcrBusy(true)
    try {
      const dataUrl = await compressImage(file)
      setPreview(dataUrl)
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!session) throw new Error('登录状态已过期，请重新登录')
      const result = await recognizeScreenshot(dataUrl, session.access_token)
      setType(result.type)
      setCategory(result.category)
      setAmount(String(result.amount))
      setNote(result.note)
      setOccurredAt(result.occurred_at)
      setOcrFilled(true)
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : '识别失败，请重试')
    } finally {
      setOcrBusy(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const value = Number(amount)
    if (!Number.isFinite(value) || value <= 0) {
      setError('请输入有效的金额')
      return
    }
    if (!category) {
      setError('请选择一个分类')
      return
    }
    setError(null)
    setBusy(true)
    try {
      await onSubmit({
        type,
        amount: Math.round(value * 100) / 100,
        category,
        note: note.trim(),
        occurred_at: occurredAt,
        emotion: type === 'expense' ? emotion : null,
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : '保存失败，请重试')
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="pb-4">
      {showOcr && (
        <div className="mb-4">
          <label
            className={`flex items-center gap-3 rounded-2xl border border-dashed px-4 py-3 transition ${
              isOcrConfigured
                ? 'border-primary/30 bg-primary/[0.04] active:bg-primary/[0.07]'
                : 'border-line bg-white'
            }`}
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              {ocrBusy ? <Loader2 size={19} className="animate-spin" /> : <ScanLine size={19} />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold">截图识别</p>
              <p className="text-[11.5px] text-muted">
                {isOcrConfigured
                  ? ocrBusy
                    ? '正在识别，首次使用需加载中文模型…'
                    : ocrMode === 'remote'
                      ? '上传微信 / 支付宝账单截图，自动填写'
                      : '本地离线识别，截图不会上传'
                  : '识别服务未配置'}
              </p>
            </div>
            {ocrFilled ? (
              <Check size={18} className="text-primary" />
            ) : (
              <ImagePlus size={18} className="text-muted" />
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              disabled={ocrBusy || !isOcrConfigured}
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void handleImage(file)
              }}
            />
          </label>

          {ocrFilled && (
            <p className="mt-2 flex items-center gap-2 text-[11.5px] text-primary">
              <Check size={13} /> 已自动填入，请核对后保存
            </p>
          )}
          {ocrError && <p className="mt-2 text-[11.5px] text-expense">{ocrError}</p>}
          {preview && (
            <img
              src={preview}
              alt="账单截图预览"
              className="mt-2 h-14 w-14 rounded-xl border border-line object-cover"
            />
          )}
        </div>
      )}

      <div className="mb-4 flex rounded-full bg-[#ecece5] p-1">
        {(['expense', 'income'] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => switchType(item)}
            className={`flex-1 rounded-full py-2 text-[13.5px] font-semibold transition ${
              type === item
                ? item === 'expense'
                  ? 'bg-white text-expense shadow-sm'
                  : 'bg-white text-income shadow-sm'
                : 'text-muted'
            }`}
          >
            {item === 'expense' ? '支出' : '收入'}
          </button>
        ))}
      </div>

      <div className="card px-5 py-4">
        <div className="flex items-baseline gap-2">
          <span className="text-[24px] font-semibold text-muted">¥</span>
          <input
            value={amount}
            onChange={(e) => setAmount(sanitizeAmount(e.target.value))}
            inputMode="decimal"
            placeholder="0.00"
            aria-label="金额"
            className="num w-full bg-transparent text-[34px] font-semibold tracking-tight outline-none placeholder:text-[#d7d9d3]"
          />
        </div>
      </div>

      <p className="label mb-2 mt-5">分类</p>
      <div className="card px-3 py-4">
        <div className="grid grid-cols-5 gap-y-4">
          {categories.map((item) => {
            const Icon = item.icon
            const selected = item.name === category
            return (
              <button
                key={item.name}
                type="button"
                onClick={() => setCategory(item.name)}
                className="flex flex-col items-center gap-1.5"
              >
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-full transition"
                  style={
                    selected
                      ? { background: item.color, color: '#fff', boxShadow: `0 6px 14px ${item.color}44` }
                      : { background: '#f2f2ec', color: '#8b9190' }
                  }
                >
                  <Icon size={19} strokeWidth={2} />
                </span>
                <span
                  className={`text-[11px] ${selected ? 'font-semibold text-ink' : 'text-muted'}`}
                >
                  {item.name}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {type === 'expense' && (
        <>
          <p className="label mb-2 mt-5">这笔钱花得怎么样（选填）</p>
          <div className="grid grid-cols-4 gap-2">
            {EMOTIONS.map((item) => {
              const active = emotion === item.key
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setEmotion(active ? null : item.key)}
                  aria-pressed={active}
                  className={`rounded-2xl border px-1 py-2.5 text-center transition ${
                    active ? 'border-transparent' : 'border-line/80 bg-white'
                  }`}
                  style={
                    active
                      ? { background: `${item.color}14`, borderColor: item.color, color: item.color }
                      : undefined
                  }
                >
                  <span className="block text-[13px] font-semibold">{item.label}</span>
                  <span className={`mt-0.5 block text-[10px] ${active ? 'opacity-80' : 'text-muted'}`}>
                    {item.hint}
                  </span>
                </button>
              )
            })}
          </div>
          <p className="mt-1.5 text-[11px] text-muted">月底会根据标签生成消费心理报告</p>
        </>
      )}

      <p className="label mb-2 mt-5">日期</p>
      <input
        type="date"
        value={occurredAt}
        onChange={(e) => setOccurredAt(e.target.value)}
        className="field num"
      />

      <p className="label mb-2 mt-5">备注</p>
      <input
        value={note}
        onChange={(e) => setNote(e.target.value.slice(0, 40))}
        placeholder="选填，比如：午餐"
        className="field"
      />

      {error && <p className="mt-3 text-[12.5px] text-expense">{error}</p>}

      <button type="submit" disabled={busy || ocrBusy} className="btn-primary mt-6">
        {busy && <Loader2 size={17} className="animate-spin" />}
        {submitLabel}
      </button>
    </form>
  )
}

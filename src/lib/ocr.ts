import { createWorker } from 'tesseract.js'
import type { OcrResult, TxType } from './types'
import { CATEGORY_NAMES } from './categories'
import { today } from './date'

const endpoint = import.meta.env.VITE_OCR_ENDPOINT?.trim() ?? ''

/** 未配置云端 Worker 时使用本地离线识别 */
export const ocrMode: 'remote' | 'local' = endpoint ? 'remote' : 'local'
export const isOcrConfigured = true

/** 压缩图片，避免大图直传，移动端更快（保留足够清晰度给 OCR） */
export async function compressImage(file: File, maxSize = 1600, quality = 0.9): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('当前浏览器不支持图片处理')
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', quality)
}

// ============================ 本地识别 ============================

type TessWorker = Awaited<ReturnType<typeof createWorker>>
let workerPromise: Promise<TessWorker> | null = null

function getWorker(): Promise<TessWorker> {
  if (!workerPromise) {
    const langPath = new URL('tessdata', document.baseURI).href
    workerPromise = createWorker('chi_sim', undefined, {
      langPath,
      gzip: false,
    }).catch((err) => {
      workerPromise = null
      throw err
    })
  }
  return workerPromise
}

const pad = (value: number) => String(value).padStart(2, '0')
const toKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

function normalize(text: string) {
  return text
    .replace(/[０-９]/g, (char) => String.fromCharCode(char.charCodeAt(0) - 65248))
    .replace(/[．。]/g, '.')
    .replace(/，/g, ',')
    .replace(/￥/g, '¥')
}

const MONEY = /¥\s*(\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?)|(\d{1,3}(?:,\d{3})*\.\d{1,2})/

function moneyOf(line: string): number | null {
  const match = line.match(MONEY)
  if (!match) return null
  const value = Number((match[1] ?? match[2]).replace(/,/g, ''))
  return Number.isFinite(value) && value > 0 ? value : null
}

function pickAmount(text: string): number {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)

  // 1. 优先取「实付 / 合计 / 付款金额」等关键行里的金额
  const keyword = /(实付|合计|总计|付款金额|支付金额|订单金额|金额|到账|收入|收款)/
  for (const line of lines) {
    if (!keyword.test(line)) continue
    const value = moneyOf(line)
    if (value) return value
  }

  // 2. 独立成行的金额，取最大（通常是页面上的主金额）
  const candidates: number[] = []
  for (const line of lines) {
    if (!/^[-+]?\s*¥?\s*\d[\d,]*(?:\.\d{1,2})?$/.test(line)) continue
    const value = moneyOf(line)
    if (value) candidates.push(value)
  }
  if (candidates.length > 0) return Math.max(...candidates)

  // 3. 兜底：全文中的两位小数金额
  const all = [...text.matchAll(/\d{1,3}(?:,\d{3})*\.\d{2}/g)]
    .map((match) => Number(match[0].replace(/,/g, '')))
    .filter((value) => value > 0)
  return all.length > 0 ? Math.max(...all) : 0
}

function pickType(text: string): TxType {
  const income = /(收款|已收款|收入|退款|到账|入账|工资|转入)/
  const expense = /(付款|已付款|支付成功|消费|支出|扣款|转出|转账给)/
  if (/\+\s*¥?\s*\d/.test(text) && !expense.test(text)) return 'income'
  if (income.test(text) && !expense.test(text)) return 'income'
  return 'expense'
}

function pickDate(text: string): string {
  const full = text.match(/(20\d{2})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})/)
  if (full) {
    const year = Number(full[1])
    const month = Number(full[2])
    const day = Number(full[3])
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${year}-${pad(month)}-${pad(day)}`
    }
  }
  if (/昨天/.test(text)) {
    const date = new Date()
    date.setDate(date.getDate() - 1)
    return toKey(date)
  }
  return today()
}

const NOTE_BANNED =
  /(微信|支付宝|账单|支付|付款|收款|交易|订单|时间|详情|余额|银行卡|零钱|查看|更多|说明|服务|客服|商户|商品|金额|成功|完成|首页|返回|数字人民币)/

function pickNote(text: string): string {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, '').trim())
    .filter(Boolean)

  const candidates = lines
    .filter((line) => /[\u4e00-\u9fa5]{2,}/.test(line) && !NOTE_BANNED.test(line) && !/^\d+$/.test(line))
    .map((line) => line.replace(/[^\u4e00-\u9fa5A-Za-z0-9·&\-]/g, ''))
    .filter((line) => line.length >= 2 && line.length <= 20)

  if (candidates.length === 0) return ''
  const short = candidates.find((line) => line.length <= 12)
  return (short ?? candidates[0]).slice(0, 20)
}

const EXPENSE_HINTS: [string, RegExp][] = [
  ['餐饮', /(餐|饭|外卖|咖啡|奶茶|美食|火锅|烧烤|麦当劳|肯德基|星巴克|必胜客|饿了么|美团)/],
  ['交通', /(打车|滴滴|地铁|公交|高铁|火车|机票|加油|停车|出租车|单车|哈啰|青桔)/],
  ['购物', /(淘宝|天猫|京东|拼多多|超市|便利店|商场|购物|苏宁|唯品会|名创)/],
  ['居住', /(房租|租金|物业|水费|电费|燃气|装修)/],
  ['娱乐', /(电影|游戏|视频|会员|音乐|KTV|演出|门票|爱奇艺|优酷|哔哩|B站|腾讯视频)/],
  ['医疗', /(医院|药店|药房|诊所|挂号|体检|口腔|牙科)/],
  ['教育', /(学费|课程|培训|书店|考试|教育)/],
  ['通讯', /(话费|流量|宽带费|中国移动|中国联通|中国电信)/],
  ['人情', /(红包|转账|礼金|随礼|份子)/],
]

const INCOME_HINTS: [string, RegExp][] = [
  ['工资', /(工资|薪资|薪水|代发)/],
  ['奖金', /(奖金|绩效|提成)/],
  ['理财', /(基金|利息|收益|分红|理财)/],
  ['兼职', /(兼职|稿费|外快|劳务)/],
  ['红包', /(红包|礼金)/],
]

function pickCategory(type: TxType, text: string): string {
  const hints = type === 'income' ? INCOME_HINTS : EXPENSE_HINTS
  for (const [name, pattern] of hints) {
    if (pattern.test(text) && CATEGORY_NAMES[type].includes(name)) return name
  }
  return '其他'
}

/** 把 OCR 文本解析成一条收支记录 */
export function parseBillText(raw: string): OcrResult {
  const text = normalize(raw)
  const amount = pickAmount(text)
  if (!amount) throw new Error('没有识别出金额，请换一张更清晰的截图或手动填写')

  const type = pickType(text)
  const note = pickNote(text)
  const category = pickCategory(type, `${note}\n${text}`)

  return {
    type,
    amount: Math.round(amount * 100) / 100,
    category,
    note,
    occurred_at: pickDate(text),
  }
}

async function recognizeLocally(dataUrl: string): Promise<OcrResult> {
  const worker = await getWorker()
  const { data } = await worker.recognize(dataUrl)
  return parseBillText(data.text ?? '')
}

// ============================ 云端识别（可选） ============================

async function recognizeRemote(dataUrl: string, accessToken: string): Promise<OcrResult> {
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ image: dataUrl }),
  })

  const payload = await res.json().catch(() => null)
  if (!res.ok || !payload?.ok) {
    throw new Error(payload?.error || '识别失败，请稍后重试')
  }

  const data = payload.data as Partial<OcrResult>
  const type = data.type === 'income' ? 'income' : 'expense'
  const amount = Number(data.amount)
  if (!amount || amount <= 0 || Number.isNaN(amount)) {
    throw new Error('没有识别出有效金额，请手动填写')
  }
  const allowed = CATEGORY_NAMES[type]
  return {
    type,
    amount: Math.round(amount * 100) / 100,
    category: allowed.includes(data.category ?? '') ? (data.category as string) : '其他',
    note: (data.note ?? '').slice(0, 40),
    occurred_at: /^\d{4}-\d{2}-\d{2}$/.test(data.occurred_at ?? '') ? (data.occurred_at as string) : today(),
  }
}

export async function recognizeScreenshot(dataUrl: string, accessToken: string): Promise<OcrResult> {
  if (ocrMode === 'remote') return recognizeRemote(dataUrl, accessToken)
  return recognizeLocally(dataUrl)
}

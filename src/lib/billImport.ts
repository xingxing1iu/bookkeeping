import JSZip from 'jszip'
import type { TxType } from './types'

export type BillSource = 'wechat' | 'alipay'

export interface ParsedBill {
  type: TxType
  amount: number
  category: string
  note: string
  occurred_at: string
  external_id: string | null
}

export interface ParseResult {
  source: BillSource
  items: ParsedBill[]
  skipped: number
}

const EXPENSE_RULES: Array<[string, string[]]> = [
  ['餐饮', ['餐', '饭', '食', '美团', '饿了么', '咖啡', '奶茶', '茶饮', '肯德基', '麦当劳', '星巴克', '外卖']],
  ['交通', ['地铁', '公交', '打车', '滴滴', '高德', '高铁', '火车', '机票', '航空', '加油', '停车', '单车', '出租车']],
  ['购物', ['淘宝', '天猫', '京东', '拼多多', '超市', '便利店', '商场', '商城', '唯品会', '购物']],
  ['居住', ['房租', '物业', '水费', '电费', '燃气', '宽带', '租金']],
  ['娱乐', ['电影', '游戏', '视频', '音乐', '会员', 'ktv', '健身', '演出', '票务']],
  ['医疗', ['医院', '药', '诊所', '体检', '挂号']],
  ['教育', ['学费', '培训', '课程', '书店', '图书']],
  ['人情', ['红包', '转账', '礼金', '随礼']],
  ['通讯', ['话费', '流量', '移动', '联通', '电信']],
]

const INCOME_RULES: Array<[string, string[]]> = [
  ['工资', ['工资', '薪资', '薪酬']],
  ['奖金', ['奖金', '奖励', '绩效']],
  ['理财', ['利息', '基金', '理财', '收益', '分红']],
  ['兼职', ['兼职', '稿费', '劳务']],
  ['红包', ['红包', '转账', '礼金']],
]

function guessCategory(type: TxType, text: string) {
  const rules = type === 'expense' ? EXPENSE_RULES : INCOME_RULES
  const lower = text.toLowerCase()
  for (const [category, keywords] of rules) {
    if (keywords.some((keyword) => lower.includes(keyword.toLowerCase()))) return category
  }
  return '其他'
}

function decode(buffer: ArrayBuffer) {
  const utf8 = new TextDecoder('utf-8').decode(buffer)
  if (!utf8.includes('\uFFFD')) return utf8.replace(/^\uFEFF/, '')
  try {
    return new TextDecoder('gbk').decode(buffer).replace(/^\uFEFF/, '')
  } catch {
    return utf8.replace(/^\uFEFF/, '')
  }
}

async function readText(file: File) {
  const buffer = await file.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  const isZip = /\.zip$/i.test(file.name) || (bytes[0] === 0x50 && bytes[1] === 0x4b)
  if (!isZip) return decode(buffer)

  let zip: JSZip
  try {
    zip = await JSZip.loadAsync(buffer)
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    throw new Error(
      /encrypt/i.test(message)
        ? '账单压缩包带解压密码，请先解压出 CSV 文件后再上传'
        : '无法读取压缩包，请解压后上传其中的 CSV 文件',
    )
  }
  const csv = Object.values(zip.files).find((entry) => !entry.dir && /\.csv$/i.test(entry.name))
  if (!csv) throw new Error('压缩包里没有找到 CSV 账单文件')
  return decode(await csv.async('arraybuffer'))
}

function parseCsv(text: string) {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i]
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i += 1
        } else {
          quoted = false
        }
      } else {
        field += char
      }
      continue
    }

    if (char === '"') quoted = true
    else if (char === ',') {
      row.push(field)
      field = ''
    } else if (char === '\n') {
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else if (char !== '\r') {
      field += char
    }
  }

  if (field || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

function findHeader(rows: string[][]) {
  for (let i = 0; i < Math.min(rows.length, 40); i += 1) {
    const headers = rows[i].map((cell) => cell.trim())
    const hasTime = headers.includes('交易时间') || headers.includes('交易创建时间')
    const hasDirection = headers.includes('收/支') || headers.includes('收支')
    if (hasTime && hasDirection) return { index: i, headers }
  }
  return null
}

function formatDate(raw: string) {
  const matched = raw.match(/(\d{4})[-/年](\d{1,2})[-/月](\d{1,2})/)
  if (!matched) return null
  const [, year, month, day] = matched
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
}

export async function parseBillFile(file: File): Promise<ParseResult> {
  const text = await readText(file)
  const rows = parseCsv(text)
  const header = findHeader(rows)
  if (!header) {
    throw new Error('无法识别账单格式，请上传微信或支付宝导出的 CSV / ZIP 文件')
  }

  const { headers, index } = header
  const source: BillSource =
    headers.includes('交易单号') || headers.includes('商户单号') || /微信支付/.test(text.slice(0, 800))
      ? 'wechat'
      : 'alipay'

  const pick = (row: string[], names: string[]) => {
    for (const name of names) {
      const column = headers.indexOf(name)
      if (column >= 0) return (row[column] ?? '').trim()
    }
    return ''
  }

  const items: ParsedBill[] = []
  let skipped = 0

  for (let i = index + 1; i < rows.length; i += 1) {
    const row = rows[i]
    if (!row.some((cell) => cell.trim())) continue

    const direction = pick(row, ['收/支', '收支'])
    if (direction.includes('不计')) {
      skipped += 1
      continue
    }

    const type: TxType | null = direction.includes('收入')
      ? 'income'
      : direction.includes('支出')
        ? 'expense'
        : null
    if (!type) {
      skipped += 1
      continue
    }

    const status = pick(row, ['当前状态', '交易状态'])
    if (/关闭|失败|已撤销/.test(status)) {
      skipped += 1
      continue
    }

    const amount = Number(pick(row, ['金额(元)', '金额（元）', '金额']).replace(/[¥￥,\s]/g, ''))
    if (!Number.isFinite(amount) || amount <= 0) {
      skipped += 1
      continue
    }

    const occurredAt = formatDate(pick(row, ['交易时间', '交易创建时间']))
    if (!occurredAt) {
      skipped += 1
      continue
    }

    const merchant = pick(row, ['交易对方', '对方'])
    const product = pick(row, ['商品', '商品名称', '商品说明'])
    const note = [merchant, product].filter(Boolean).join(' · ').slice(0, 80)
    const externalId = pick(row, ['交易单号', '交易订单号', '交易号']) || null

    items.push({
      type,
      amount,
      category: guessCategory(type, `${merchant} ${product} ${pick(row, ['交易分类', '类型'])}`),
      note,
      occurred_at: occurredAt,
      external_id: externalId,
    })
  }

  if (items.length === 0) {
    throw new Error('账单里没有可导入的收支记录')
  }

  return { source, items, skipped }
}

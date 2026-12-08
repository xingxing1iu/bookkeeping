interface Env {
  OPENAI_API_KEY: string
  OPENAI_BASE_URL?: string
  OPENAI_MODEL?: string
  SUPABASE_URL: string
  SUPABASE_ANON_KEY: string
  ALLOWED_ORIGIN?: string
}

const CATEGORIES = {
  expense: ['餐饮', '交通', '购物', '居住', '娱乐', '医疗', '教育', '人情', '通讯', '其他'],
  income: ['工资', '奖金', '理财', '兼职', '红包', '其他'],
}

const SYSTEM_PROMPT = `你是一个记账助手，需要从用户提供的账单截图中提取一条收支记录。
只返回一个 JSON 对象，不要包含任何解释或 Markdown 代码块，格式如下：
{"type":"expense","amount":12.5,"category":"餐饮","note":"午餐","occurred_at":"2025-01-01"}

规则：
1. type 只能是 "expense"（支出）或 "income"（收入）。
2. amount 是数字，取账单实际支付/收入的金额，不含货币符号和千分位。
3. category 支出只能是：${CATEGORIES.expense.join('、')}；收入只能是：${CATEGORIES.income.join('、')}。无法判断时用"其他"。
4. note 是商家名称或简短说明，不超过 20 个汉字；没有就留空字符串。
5. occurred_at 是交易日期，格式 YYYY-MM-DD；截图里没有日期就用今天。
6. 如果截图里有多个商品，请汇总为一笔总金额。
7. 如果截图不是账单或无法识别金额，返回 {"error":"无法识别"}。`

function corsHeaders(env: Env): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  }
}

function json(body: unknown, status: number, env: Env): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders(env),
    },
  })
}

/** 从模型返回内容中提取 JSON 对象 */
function extractJson(text: string): Record<string, unknown> | null {
  const cleaned = text.replace(/```json/gi, '').replace(/```/g, '').trim()
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start === -1 || end === -1 || end <= start) return null
  try {
    return JSON.parse(cleaned.slice(start, end + 1))
  } catch {
    return null
  }
}

function contentToText(content: unknown): string {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part
        if (part && typeof part === 'object' && 'text' in part) {
          return String((part as { text: unknown }).text ?? '')
        }
        return ''
      })
      .join('')
  }
  return ''
}

function normalizeDate(value: unknown): string {
  const today = new Date().toISOString().slice(0, 10)
  if (typeof value !== 'string') return today
  const match = value.match(/(\d{4})[-/年.](\d{1,2})[-/月.](\d{1,2})/)
  if (!match) return today
  const [, y, m, d] = match
  return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders(env) })
    }
    if (request.method !== 'POST') {
      return json({ ok: false, error: '只支持 POST 请求' }, 405, env)
    }

    const authHeader = request.headers.get('Authorization') ?? ''
    if (!authHeader.startsWith('Bearer ')) {
      return json({ ok: false, error: '请先登录' }, 401, env)
    }

    // 校验 Supabase 登录态，避免接口被匿名滥用
    const token = authHeader.slice(7)
    const verify = await fetch(`${env.SUPABASE_URL}/auth/v1/user`, {
      headers: {
        apikey: env.SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token}`,
      },
    })
    if (!verify.ok) {
      return json({ ok: false, error: '登录状态无效，请重新登录' }, 401, env)
    }

    let image = ''
    try {
      const body = (await request.json()) as { image?: string }
      image = body.image ?? ''
    } catch {
      return json({ ok: false, error: '请求格式不正确' }, 400, env)
    }

    if (!image.startsWith('data:image/')) {
      return json({ ok: false, error: '请上传图片' }, 400, env)
    }
    if (image.length > 8_000_000) {
      return json({ ok: false, error: '图片过大，请压缩后重试' }, 413, env)
    }

    const baseUrl = (env.OPENAI_BASE_URL || 'https://generativelanguage.googleapis.com/v1beta/openai').replace(/\/+$/, '')

    let upstream: Response
    try {
      upstream = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: env.OPENAI_MODEL || 'gemini-2.5-flash',
          temperature: 0,
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            {
              role: 'user',
              content: [
                { type: 'text', text: '请识别这张账单截图并返回 JSON。' },
                { type: 'image_url', image_url: { url: image } },
              ],
            },
          ],
        }),
      })
    } catch (err) {
      return json({ ok: false, error: '无法连接识别服务' }, 502, env)
    }

    if (!upstream.ok) {
      const detail = await upstream.text().catch(() => '')
      return json(
        { ok: false, error: `识别服务返回错误（${upstream.status}）`, detail: detail.slice(0, 300) },
        502,
        env,
      )
    }

    const payload = (await upstream.json()) as {
      choices?: { message?: { content?: unknown } }[]
    }
    const text = contentToText(payload.choices?.[0]?.message?.content)
    const parsed = extractJson(text)

    if (!parsed || parsed.error) {
      return json({ ok: false, error: '没能识别出金额，请换一张更清晰的截图' }, 422, env)
    }

    const type = parsed.type === 'income' ? 'income' : 'expense'
    const rawAmount = String(parsed.amount ?? '').replace(/[^\d.]/g, '')
    const amount = Number(rawAmount)
    if (!Number.isFinite(amount) || amount <= 0) {
      return json({ ok: false, error: '没有识别出有效金额，请手动填写' }, 422, env)
    }

    const allowed = CATEGORIES[type]
    const category =
      typeof parsed.category === 'string' && allowed.includes(parsed.category)
        ? parsed.category
        : '其他'

    return json(
      {
        ok: true,
        data: {
          type,
          amount: Math.round(amount * 100) / 100,
          category,
          note: typeof parsed.note === 'string' ? parsed.note.slice(0, 40) : '',
          occurred_at: normalizeDate(parsed.occurred_at),
        },
      },
      200,
      env,
    )
  },
}

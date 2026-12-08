import type { OcrResult } from './types'
import { CATEGORY_NAMES } from './categories'
import { today } from './date'

const endpoint = import.meta.env.VITE_OCR_ENDPOINT?.trim() ?? ''

export const isOcrConfigured = Boolean(endpoint)

/** 压缩图片，避免大图直传，移动端更快 */
export async function compressImage(file: File, maxSize = 1280, quality = 0.82): Promise<string> {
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

export async function recognizeScreenshot(dataUrl: string, accessToken: string): Promise<OcrResult> {
  if (!endpoint) throw new Error('尚未配置截图识别服务')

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

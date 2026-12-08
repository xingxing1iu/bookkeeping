export function fmtAmount(value: number | string) {
  const n = Number(value) || 0
  return n.toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export function fmtMoney(value: number | string) {
  return `¥${fmtAmount(value)}`
}

/** 金额输入只保留数字和一个小数点，最多两位小数 */
export function sanitizeAmount(input: string) {
  let v = input.replace(/[^\d.]/g, '')
  const firstDot = v.indexOf('.')
  if (firstDot !== -1) {
    v = v.slice(0, firstDot + 1) + v.slice(firstDot + 1).replace(/\./g, '')
    const [int, dec] = v.split('.')
    v = `${int}.${(dec ?? '').slice(0, 2)}`
  }
  return v
}

export function percent(part: number, total: number) {
  if (total <= 0) return 0
  return Math.min(100, Math.round((part / total) * 100))
}

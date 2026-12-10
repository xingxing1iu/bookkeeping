export const PHONE_EMAIL_SUFFIX = '@phone.xiaozhangben.app'

/** 手机号登录用「手机号@固定域名」代替邮箱，用户无感知 */
export function phoneToEmail(phone: string) {
  return `${phone.trim()}${PHONE_EMAIL_SUFFIX}`
}

export function isPhone(value: string) {
  return /^1\d{10}$/.test(value.trim())
}

/** 邀请时既支持邮箱也支持手机号 */
export function normalizeAccount(value: string) {
  const trimmed = value.trim()
  return isPhone(trimmed) ? phoneToEmail(trimmed) : trimmed
}

/** 展示账号时把内部邮箱还原成手机号 */
export function displayAccount(email?: string | null) {
  if (!email) return ''
  return email.endsWith(PHONE_EMAIL_SUFFIX)
    ? email.slice(0, -PHONE_EMAIL_SUFFIX.length)
    : email
}

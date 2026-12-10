const KEY = 'bookkeeping.welcomed'

/** 是否已经看过首次进入的欢迎页 */
export function hasSeenWelcome() {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    // 隐私模式下读不到本地存储时，直接去登录，避免反复出现欢迎页
    return true
  }
}

export function markWelcomeSeen() {
  try {
    localStorage.setItem(KEY, '1')
  } catch {
    // 忽略
  }
}

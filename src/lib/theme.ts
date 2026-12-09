export type ThemeKey = 'forest' | 'ocean' | 'sand' | 'blossom'

export interface ThemeMeta {
  key: ThemeKey
  label: string
  primary: string
  paper: string
  hero: string
}

export const THEMES: ThemeMeta[] = [
  { key: 'forest', label: '墨绿', primary: '#0f7a63', paper: '#f6f6f2', hero: '#16211e' },
  { key: 'ocean', label: '海盐蓝', primary: '#1a6caa', paper: '#f3f7fa', hero: '#12283a' },
  { key: 'sand', label: '暖沙', primary: '#b06a3a', paper: '#f9f5ee', hero: '#2a2119' },
  { key: 'blossom', label: '樱粉', primary: '#be4e70', paper: '#fbf5f7', hero: '#2a1a22' },
]

const STORAGE_KEY = 'bookkeeping.theme'

function isThemeKey(value: string | null): value is ThemeKey {
  return Boolean(value) && THEMES.some((theme) => theme.key === value)
}

export function applyTheme(key: ThemeKey) {
  const root = document.documentElement
  if (key === 'forest') delete root.dataset.theme
  else root.dataset.theme = key

  try {
    localStorage.setItem(STORAGE_KEY, key)
  } catch {
    // 忽略隐私模式下的写入失败
  }
}

export function currentTheme(): ThemeKey {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (isThemeKey(saved)) return saved
  } catch {
    // 忽略
  }
  return 'forest'
}

export function initTheme() {
  applyTheme(currentTheme())
}

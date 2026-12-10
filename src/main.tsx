import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import { initTheme } from './lib/theme'
import './lib/install'
import './index.css'

initTheme()

function render() {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  )
}

// 邮箱确认链接会把 token 放在 URL hash 中，先让 Supabase 处理完再挂载路由
if (isSupabaseConfigured) {
  supabase.auth.getSession().finally(render)
} else {
  render()
}

const RELOAD_KEY = 'bookkeeping.lastAutoReload'

/** 线上 index.html 指向了新的 JS 文件时，说明有新版本，自动刷新一次 */
async function checkForUpdate() {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}index.html?_=${Date.now()}`, {
      cache: 'no-store',
    })
    if (!response.ok) return
    const html = await response.text()
    const latest = html.match(/assets\/index-[^"']+\.js/)?.[0]
    const current = Array.from(document.scripts).find((script) =>
      script.src.includes('/assets/index-'),
    )
    if (!latest || !current || current.src.includes(latest)) return

    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0)
    if (Date.now() - last < 60_000) return
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()))
    window.location.reload()
  } catch {
    // 网络异常时下次再试
  }
}

// 注册 Service Worker 并自动检查更新
if (import.meta.env.PROD) {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('./sw.js')
        .then((registration) => {
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') registration.update().catch(() => {})
          })
        })
        .catch(() => {})
    })
  }

  // 每分钟检查一次；从后台切回前台时也立即检查
  window.setInterval(checkForUpdate, 60_000)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void checkForUpdate()
  })
}

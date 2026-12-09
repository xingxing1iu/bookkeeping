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

// 注册 Service Worker，使应用可安装到桌面并支持离线打开
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {})
  })
}

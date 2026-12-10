import { NotebookPen } from 'lucide-react'

const envRows = [
  ['VITE_SUPABASE_URL', 'Supabase 项目 URL'],
  ['VITE_SUPABASE_ANON_KEY', 'Supabase anon public key'],
  ['VITE_OCR_ENDPOINT', 'Cloudflare Worker 地址（截图识别）'],
]

export default function Setup() {
  return (
    <div className="app-shell px-6 pb-12 pt-[max(48px,env(safe-area-inset-top))]">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-white shadow-[0_10px_24px_rgb(var(--primary)/0.28)]">
        <NotebookPen size={26} />
      </div>
      <h1 className="mt-5 text-[26px] font-semibold tracking-tight">还差一步就能用了</h1>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">
        还没有配置 Supabase，请按下面的步骤完成配置后重新构建。
      </p>

      <div className="card mt-6 space-y-5 p-5">
        <div>
          <p className="text-[13.5px] font-semibold">1. 创建 Supabase 项目</p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            在 supabase.com 新建项目，进入 SQL Editor 执行项目里的
            <code className="mx-1 rounded bg-[#f2f2ec] px-1.5 py-0.5 text-[11px]">supabase/schema.sql</code>
            建表并开启行级权限。
          </p>
        </div>
        <div>
          <p className="text-[13.5px] font-semibold">2. 配置环境变量</p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            复制 <code className="rounded bg-[#f2f2ec] px-1.5 py-0.5 text-[11px]">.env.example</code> 为
            <code className="mx-1 rounded bg-[#f2f2ec] px-1.5 py-0.5 text-[11px]">.env</code>，填入以下内容：
          </p>
          <div className="mt-2 space-y-1.5 rounded-xl bg-[#f7f7f2] p-3">
            {envRows.map(([key, label]) => (
              <div key={key}>
                <p className="text-[11px] font-medium">{key}</p>
                <p className="text-[10.5px] text-muted">{label}</p>
              </div>
            ))}
          </div>
        </div>
        <div>
          <p className="text-[13.5px] font-semibold">3. 重新启动</p>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            修改环境变量后需要重启开发服务或重新执行构建，页面会自动刷新。
          </p>
        </div>
      </div>
    </div>
  )
}

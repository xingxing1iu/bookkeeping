import { useState } from 'react'
import { Palette } from 'lucide-react'
import { applyTheme, currentTheme, THEMES, type ThemeKey } from '../lib/theme'

export default function ThemePicker() {
  const [theme, setTheme] = useState<ThemeKey>(currentTheme())

  return (
    <section className="card mt-4 p-5">
      <div className="flex items-center gap-2">
        <Palette size={16} className="text-primary" />
        <h2 className="text-[13.5px] font-semibold">换皮肤</h2>
        <span className="ml-auto text-[11px] text-muted">立即生效</span>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {THEMES.map((item) => {
          const active = theme === item.key
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => {
                applyTheme(item.key)
                setTheme(item.key)
              }}
              aria-pressed={active}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border px-1 py-2.5 transition ${
                active ? 'border-primary/50 bg-primary/5' : 'border-line/80'
              }`}
            >
              <span
                className="flex h-9 w-9 items-center justify-center rounded-full border border-black/5"
                style={{ background: item.paper }}
              >
                <span className="h-4 w-4 rounded-full" style={{ background: item.primary }} />
              </span>
              <span className={`text-[11px] ${active ? 'font-semibold text-primary' : 'text-muted'}`}>
                {item.label}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}

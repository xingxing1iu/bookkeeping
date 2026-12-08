import { fmtMoney } from '../lib/money'

export interface ChartSlice {
  name: string
  value: number
  color: string
}

interface DonutProps {
  slices: ChartSlice[]
  total: number
  caption?: string
}

export function DonutChart({ slices, total, caption }: DonutProps) {
  const size = 132
  const stroke = 15
  const radius = (size - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const visible = slices.filter((s) => s.value > 0)

  let offset = 0

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#f0f0ea"
          strokeWidth={stroke}
        />
        {visible.map((slice) => {
          const length = total > 0 ? (slice.value / total) * circumference : 0
          const dash = `${Math.max(length - 2.5, 0)} ${circumference - Math.max(length - 2.5, 0)}`
          const circle = (
            <circle
              key={slice.name}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke={slice.color}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={dash}
              strokeDashoffset={-offset}
            />
          )
          offset += length
          return circle
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="text-[10.5px] text-muted">{caption ?? '本月支出'}</span>
        <span className="num mt-0.5 text-[16px] font-semibold">{fmtMoney(total)}</span>
      </div>
    </div>
  )
}

interface ProgressProps {
  value: number
  max: number
  color?: string
  height?: number
}

export function ProgressBar({ value, max, color = '#0f7a63', height = 8 }: ProgressProps) {
  const ratio = max > 0 ? Math.min(1, value / max) : 0
  return (
    <div className="w-full overflow-hidden rounded-full bg-[#f0f0ea]" style={{ height }}>
      <div
        className="h-full rounded-full transition-[width] duration-500"
        style={{ width: `${ratio * 100}%`, background: color }}
      />
    </div>
  )
}

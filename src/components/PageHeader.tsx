import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'

interface Props {
  title: string
  subtitle?: string
  right?: ReactNode
  back?: boolean
}

export default function PageHeader({ title, subtitle, right, back }: Props) {
  const navigate = useNavigate()

  return (
    <header className="mb-5 flex items-start justify-between gap-3">
      <div className="flex items-start gap-2">
        {back && (
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="返回"
            className="-ml-1.5 mt-0.5 flex h-9 w-9 items-center justify-center rounded-full text-ink transition active:bg-black/5"
          >
            <ArrowLeft size={21} />
          </button>
        )}
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-0.5 text-[12.5px] text-muted">{subtitle}</p>}
        </div>
      </div>
      {right}
    </header>
  )
}

import { useEffect, useState } from 'react'
import { Check, Download, Share } from 'lucide-react'
import {
  clearDeferredPrompt,
  getDeferredPrompt,
  subscribeInstallChange,
  type BeforeInstallPromptEvent,
} from '../lib/install'

function isStandalone() {
  const media = window.matchMedia('(display-mode: standalone)')
  const iosStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  return media.matches || iosStandalone
}

export default function InstallApp() {
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(getDeferredPrompt)
  const [installed, setInstalled] = useState(isStandalone)

  useEffect(() => {
    const sync = () => {
      setPromptEvent(getDeferredPrompt())
      setInstalled(isStandalone())
    }
    sync()

    const unsubscribe = subscribeInstallChange(sync)
    const media = window.matchMedia('(display-mode: standalone)')
    media.addEventListener('change', sync)

    return () => {
      unsubscribe()
      media.removeEventListener('change', sync)
    }
  }, [])

  const install = async () => {
    if (!promptEvent) return
    await promptEvent.prompt()
    const choice = await promptEvent.userChoice
    if (choice.outcome === 'accepted') setInstalled(true)
    clearDeferredPrompt()
  }

  const isIOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent)

  return (
    <section className="card mt-4 p-5">
      <div className="flex items-center gap-2">
        <Download size={16} className="text-primary" />
        <h2 className="text-[14px] font-semibold">安装到桌面</h2>
      </div>

      {installed ? (
        <p className="mt-2 flex items-center gap-1.5 text-[12.5px] text-primary">
          <Check size={14} /> 已添加到桌面，打开后可全屏使用
        </p>
      ) : promptEvent ? (
        <>
          <p className="mt-2 text-[12px] leading-relaxed text-muted">
            添加到手机桌面，像 App 一样全屏打开，并支持离线查看。
          </p>
          <button type="button" onClick={install} className="btn-primary mt-3 !py-2.5">
            添加到桌面
          </button>
        </>
      ) : isIOS ? (
        <p className="mt-2 flex items-start gap-1.5 text-[12px] leading-relaxed text-muted">
          <Share size={14} className="mt-0.5 shrink-0" />
          在 Safari 中点击底部「分享」，选择「添加到主屏幕」即可。
        </p>
      ) : (
        <p className="mt-2 text-[12px] leading-relaxed text-muted">
          打开浏览器菜单，选择「添加到主屏幕」或「安装应用」即可。
        </p>
      )}
    </section>
  )
}

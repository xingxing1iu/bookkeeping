/** 浏览器通知封装：不支持时安全降级 */

export function notifySupported() {
  return typeof window !== 'undefined' && 'Notification' in window
}

export function notifyPermission(): NotificationPermission | 'unsupported' {
  if (!notifySupported()) return 'unsupported'
  return Notification.permission
}

export async function requestNotifyPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!notifySupported()) return 'unsupported'
  if (Notification.permission !== 'default') return Notification.permission
  return Notification.requestPermission()
}

export function sendNotification(title: string, body: string, tag?: string) {
  if (!notifySupported() || Notification.permission !== 'granted') return
  try {
    new Notification(title, { body, tag, icon: './icons/icon-192.png' })
  } catch {
    // 部分浏览器（如 iOS 未添加到主屏幕）会抛错，忽略即可
  }
}

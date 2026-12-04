import { toast } from 'sonner'

type NoticeType = 'success' | 'error' | 'info' | 'warning'

function show(type: NoticeType, message: string, id?: string) {
  return toast[type](message, {
    id: id ?? `${type}:${message}`,
    duration: type === 'error' ? 6000 : type === 'warning' ? 5000 : 3000,
  })
}

export const notify = {
  success: (message: string, id?: string) => show('success', message, id),
  error: (message: string, id?: string) => show('error', message, id),
  info: (message: string, id?: string) => show('info', message, id),
  warning: (message: string, id?: string) => show('warning', message, id),
}

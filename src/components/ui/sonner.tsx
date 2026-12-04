import type { CSSProperties } from 'react'
import { Toaster as Sonner } from 'sonner'
import { CheckCircle2, CircleAlert, Info, TriangleAlert } from 'lucide-react'

export function Toaster() {
  return (
    <Sonner
      position="top-center"
      offset="calc(5rem + env(safe-area-inset-top, 0px))"
      mobileOffset={{ top: 'calc(5rem + env(safe-area-inset-top, 0px))', left: 16, right: 16 }}
      visibleToasts={2}
      duration={3000}
      closeButton
      containerAriaLabel="Thông báo"
      style={
        {
          zIndex: 99990,
          '--normal-bg': 'hsl(var(--background))',
          '--normal-bg-hover': 'hsl(var(--muted))',
          '--normal-text': 'hsl(var(--foreground))',
          '--normal-border': 'hsl(var(--border))',
          '--normal-border-hover': 'hsl(var(--input))',
          '--width': '380px',
        } as CSSProperties
      }
      icons={{
        success: <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />,
        error: <CircleAlert className="h-5 w-5 text-destructive" />,
        info: <Info className="h-5 w-5 text-primary" />,
        warning: <TriangleAlert className="h-5 w-5 text-amber-600 dark:text-amber-400" />,
      }}
      toastOptions={{
        className: 'font-sans',
        style: { borderRadius: 12, fontSize: 13, lineHeight: 1.5, paddingRight: 44 },
        classNames: {
          closeButton: '!left-auto !right-3 !top-1/2 !-translate-y-1/2',
        },
        closeButtonAriaLabel: 'Đóng thông báo',
      }}
    />
  )
}

import { useRef } from 'react'
import { useLocation, useNavigate, useNavigationType } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { NavbarSearchAutocomplete } from '@/features/events/components/NavbarSearchAutocomplete'
import { useMobileSearchMode } from './MobileSearchMode'

const isSearchRoute = (path: string) => {
  const pathname = path.split('?')[0].replace(/\/+$/, '') || '/'
  return ['/events', '/events/search', '/search'].includes(pathname)
}

export function MobileEventSearchHeader() {
  const location = useLocation()
  const navigate = useNavigate()
  const navigationType = useNavigationType()
  const { editing, setEditing } = useMobileSearchMode()
  const focus = useRef(navigationType !== 'POP' && Boolean(location.state?.focusSearch))
  const entryIdx = useRef(
    typeof window.history.state?.idx === 'number' ? window.history.state.idx : 0
  )
  return (
    <header
      aria-label="Tìm kiếm sự kiện và fanpage"
      className="sticky top-0 z-50 shrink-0 border-b border-border bg-background pt-[env(safe-area-inset-top)] md:hidden"
    >
      <div className="flex h-14 min-w-0 items-center gap-1 px-2">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-11 w-11 shrink-0"
          aria-label={editing ? 'Đóng tìm kiếm' : 'Quay lại trang trước'}
          onClick={() => {
            if (editing) {
              setEditing(false)
              return
            }
            const currentIdx =
              typeof window.history.state?.idx === 'number' ? window.history.state.idx : 0
            const state = (location.state ?? {}) as { from?: unknown; fromIdx?: unknown }
            const from =
              typeof state.from === 'string' && state.from && !isSearchRoute(state.from)
                ? state.from
                : null
            const fromIdx = typeof state.fromIdx === 'number' ? state.fromIdx : null

            if (fromIdx !== null && currentIdx > fromIdx) {
              navigate(-(currentIdx - fromIdx))
              return
            }
            if (from) {
              navigate(from, { replace: true })
              return
            }
            if (entryIdx.current > 0 && currentIdx >= entryIdx.current) {
              navigate(-(currentIdx - entryIdx.current + 1))
              return
            }
            navigate('/', { replace: true })
          }}
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <NavbarSearchAutocomplete
          mobile
          autoFocus={focus.current}
          editing={editing}
          onEditingChange={setEditing}
        />
      </div>
    </header>
  )
}

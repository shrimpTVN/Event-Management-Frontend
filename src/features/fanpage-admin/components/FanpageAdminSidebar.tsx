import React from 'react'
import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { useAuthStore, isStaffUser, getAccountHomePath } from '@/features/auth'
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  FilePenLine,
  Settings,
  ArrowLeft,
} from 'lucide-react'
import type { FanpageSummary, AdminNavTab } from '../types/fanpageAdmin.types'

interface FanpageAdminSidebarProps {
  currentFanpage?: FanpageSummary
  availableFanpages?: FanpageSummary[]
  onSelectFanpage?: (fanpage: FanpageSummary) => void
  activeTab?: AdminNavTab | null
  onSelectTab?: (tab: AdminNavTab) => void
  mobile?: boolean
}

export const FanpageAdminSidebar: React.FC<FanpageAdminSidebarProps> = ({
  activeTab = null,
  onSelectTab,
  mobile = false,
}) => {
  const user = useAuthStore((state) => state.user)
  const navItems: { id: AdminNavTab; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
    { id: 'events', label: 'Sự kiện', icon: CalendarDays },
    { id: 'members', label: 'Thành viên', icon: Users },
    { id: 'profile', label: 'Thông tin fanpage', icon: FilePenLine },
    { id: 'settings', label: 'Cài đặt', icon: Settings },
  ]

  if (mobile) {
    return (
      <div className="flex w-full flex-col gap-3 select-none text-left">
        <div className="space-y-2">
          <h3 className="px-1 text-sm font-medium text-[#9CA3AF]">Quản lý fanpage</h3>

          <nav className="flex flex-col gap-1">
            {navItems.map((item) => {
              const Icon = item.icon
              const isActive = activeTab === item.id
              return (
                <Button
                  variant="ghost"
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab && onSelectTab(item.id)}
                  className={`w-full min-h-11 h-auto px-3 py-2.5 rounded-lg flex items-center justify-start gap-3 text-sm font-medium transition-all cursor-pointer ${
                    isActive
                      ? 'bg-brand-subtle text-brand-subtle-foreground hover:bg-brand-subtle hover:text-brand-subtle-foreground font-semibold'
                      : 'text-foreground/85 hover:text-foreground hover:bg-muted/70'
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 shrink-0 ${isActive ? 'text-brand-subtle-foreground' : 'text-muted-foreground'}`}
                  />
                  <span>{item.label}</span>
                </Button>
              )
            })}
          </nav>
        </div>

        <Link
          to={getAccountHomePath(user)}
          className="w-full min-h-11 px-3 py-2.5 rounded-lg flex items-center justify-start gap-3 text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted/70 transition-all group"
        >
          <ArrowLeft className="h-5 w-5 shrink-0 text-muted-foreground group-hover:-translate-x-0.5 transition-transform" />
          <span>{isStaffUser(user) ? 'Về danh sách fanpage' : 'Về trang chủ sinh viên'}</span>
        </Link>
      </div>
    )
  }

  return (
    <aside className="w-[248px] h-full flex flex-col p-4 bg-white dark:bg-card border-r border-[#E5E7EB] dark:border-border select-none shrink-0 text-left">
      <div className="space-y-2">
        <p className="px-2 text-[11px] font-bold tracking-wider text-muted-foreground uppercase">
          Quản lý fanpage
        </p>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = activeTab === item.id
            return (
              <Button
                variant="ghost"
                key={item.id}
                type="button"
                onClick={() => onSelectTab && onSelectTab(item.id)}
                className={`w-full h-10 px-3 rounded-lg flex items-center justify-start gap-3 text-xs font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-brand-subtle text-brand-subtle-foreground hover:bg-brand-subtle hover:text-brand-subtle-foreground font-semibold'
                    : 'text-[#4B5563] dark:text-muted-foreground hover:text-foreground hover:bg-[#F3F4F6] dark:hover:bg-muted'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${isActive ? 'text-brand-subtle-foreground' : 'text-muted-foreground'}`}
                />
                <span>{item.label}</span>
              </Button>
            )
          })}
        </nav>
      </div>

      {/* Nút quay về trang chủ sinh viên */}
      <div className="mt-auto pt-3 border-t border-[#E5E7EB] dark:border-border">
        <Link
          to={getAccountHomePath(user)}
          className="w-full h-10 px-3 rounded-lg flex items-center justify-start gap-3 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-[#F3F4F6] dark:hover:bg-muted transition-all group"
        >
          <ArrowLeft className="h-4 w-4 shrink-0 text-muted-foreground group-hover:-translate-x-0.5 transition-transform" />
          <span>{isStaffUser(user) ? 'Về danh sách fanpage' : 'Về trang chủ sinh viên'}</span>
        </Link>
      </div>
    </aside>
  )
}

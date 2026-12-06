import { Building2 as FanpageIcon } from 'lucide-react'
import { Tooltip } from '@/components/ui/tooltip'
import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Plus, Menu, X, MessageSquare, Bell } from 'lucide-react'
import logoSvg from '@/assets/logo.svg'
import { useAuthStore } from '@/features/auth'
import { authService } from '@/features/auth/services/authService'
import { useFanpageUnreadNotificationCount } from '@/features/notifications'
import { useNotificationStream } from '@/features/notifications/hooks/useNotifications'
import { AccountNavigationPopup } from '@/shared/components/layout/AccountNavigationPopup'
import { FanpageNotificationDropdown } from './FanpageNotificationDropdown'
import { Button } from '@/components/ui/button'
import type { FanpageSummary } from '../types/fanpageAdmin.types'
import { optimizeAvatarUrl } from '@/shared/utils/avatarUrl'

interface FanpageAdminTopNavProps {
  onToggleSidebar?: () => void
  isSidebarOpen?: boolean
  currentFanpageId?: string
  currentFanpageRole?: string
  currentFanpageName?: string
  currentFanpageAvatarUrl?: string
  availableFanpages?: FanpageSummary[]
  onSelectFanpage?: (fanpage: FanpageSummary) => void
  onLogoClick?: () => void
  onCreateEventClick?: () => void
  onPersonalProfileClick?: () => void
}

export const FanpageAdminTopNav: React.FC<FanpageAdminTopNavProps> = ({
  onToggleSidebar,
  isSidebarOpen,
  currentFanpageId,
  currentFanpageRole,
  currentFanpageName,
  currentFanpageAvatarUrl,
  availableFanpages,
  onSelectFanpage,
  onLogoClick,
  onCreateEventClick,
  onPersonalProfileClick,
}) => {
  const { user, clearAuth } = useAuthStore()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [showAccountPopup, setShowAccountPopup] = useState(false)
  const [showNotifications, setShowNotifications] = useState(false)

  const isCurrentUserAdmin =
    currentFanpageRole === 'Quản trị viên' || currentFanpageRole === 'ADMIN'
  const homePath = isCurrentUserAdmin ? '/fanpage/admin' : '/fanpage/workspace'

  // Kết nối SSE realtime và số lượng thông báo chưa đọc của Fanpage
  useNotificationStream()
  const { data: unreadNotificationsCount = 0 } = useFanpageUnreadNotificationCount(
    currentFanpageId,
    isCurrentUserAdmin
  )

  const handleLogout = async () => {
    try {
      await authService.logout()
    } catch {
      // Proceed local cleanup even if backend request fails
    } finally {
      // Xóa toàn bộ TanStack query cache khi đăng xuất
      queryClient.clear()
      clearAuth()
      setShowAccountPopup(false)
      navigate('/login', { replace: true })
    }
  }

  return (
    <header className="sticky top-0 z-50 w-full border-b border-[#E5E7EB] dark:border-border bg-white/95 dark:bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-white/80 dark:supports-[backdrop-filter]:bg-card/80">
      <div className="w-full flex h-16 items-center justify-between gap-2 px-2 sm:px-6 lg:px-8">
        {/* 1. Left: Mobile Sidebar Toggle & CTU Brand Logo */}
        <div className="flex min-w-0 flex-1 items-center gap-1 sm:gap-3">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onToggleSidebar}
            className="lg:hidden flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer"
            aria-label="Toggle menu"
          >
            {isSidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>

          <Tooltip content="Về trang chủ fanpage">
            <Link
              to={homePath}
              aria-label="CTU Event - HTQL Sự Kiện"
              onClick={(e) => {
                if (onLogoClick) {
                  e.preventDefault()
                  onLogoClick()
                }
              }}
              className="flex items-center shrink-0 group transition-transform hover:opacity-95 cursor-pointer"
            >
              <img
                src={logoSvg}
                alt="CTU Event - HTQL Sự Kiện"
                className="h-8 sm:h-10 w-auto object-contain"
              />
            </Link>
          </Tooltip>
        </div>

        {/* 2. Right: Create Event Action, Messages, Notifications, & User Avatar */}
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {/* Quick Create Event CTA Button */}
          <button
            type="button"
            onClick={
              onCreateEventClick
                ? onCreateEventClick
                : () => navigate(`${homePath}?tab=create-event`)
            }
            aria-label="Tạo sự kiện"
            className="inline-flex items-center justify-center gap-1.5 w-11 md:w-auto md:px-3.5 h-11 md:h-9 rounded-lg bg-[#1B4B8A] hover:bg-[#1E40AF] text-white text-xs font-semibold transition-all shadow-xs cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span className="hidden md:inline">Tạo sự kiện</span>
          </button>

          {/* Messages */}
          <Tooltip content="Tin nhắn & Hỗ trợ">
            <button
              type="button"
              className="hidden sm:flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
              aria-label="Tin nhắn & Hỗ trợ"
            >
              <MessageSquare className="h-5 w-5" />
            </button>
          </Tooltip>

          {/* Notifications Bell (chỉ dành cho Quản trị viên của Fanpage) */}
          {isCurrentUserAdmin && (
            <div className="relative">
              <Tooltip content="Thông báo Fanpage">
                <button
                  type="button"
                  onClick={() => {
                    setShowNotifications((prev) => !prev)
                    setShowAccountPopup(false)
                  }}
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer"
                  aria-label={`Thông báo ${unreadNotificationsCount > 0 ? `(${unreadNotificationsCount} chưa đọc)` : ''}`}
                >
                  <div className="relative flex items-center justify-center">
                    <Bell className="h-5 w-5" />
                    {unreadNotificationsCount > 0 && (
                      <span className="absolute -top-1.5 -right-2 min-w-[15px] h-[15px] px-1 rounded-full bg-red-500 text-white font-bold text-[9px] leading-none flex items-center justify-center ring-2 ring-card shadow-xs animate-in zoom-in-50">
                        {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                      </span>
                    )}
                  </div>
                </button>
              </Tooltip>

              {/* Fanpage Notification Dropdown */}
              {currentFanpageId && (
                <FanpageNotificationDropdown
                  isOpen={showNotifications}
                  onClose={() => setShowNotifications(false)}
                  fanpageId={currentFanpageId}
                  fanpageName={currentFanpageName}
                />
              )}
            </div>
          )}

          {/* Admin Avatar only with small fanpage badge at corner - hidden on phones (< md) where it lives in drawer */}
          <div className="relative hidden md:block">
            {user ? (
              <div>
                <button
                  type="button"
                  onClick={() => {
                    setShowAccountPopup(!showAccountPopup)
                    setShowNotifications(false)
                  }}
                  className="relative flex items-center focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 rounded-full cursor-pointer"
                  aria-label="Tài khoản cá nhân"
                >
                  {user.avatarUrl ? (
                    <img
                      src={optimizeAvatarUrl(user.avatarUrl, 160)}
                      alt={user.name || 'Quản trị viên'}
                      className="h-9 w-9 rounded-full object-cover ring-1 ring-border"
                    />
                  ) : (
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1B4B8A] font-bold text-sm text-white shadow-sm">
                      {user.name ? user.name.charAt(0).toUpperCase() : 'Q'}
                    </div>
                  )}

                  {/* Logo fanpage nhỏ ở góc dưới avatar */}
                  {currentFanpageAvatarUrl ? (
                    <img
                      src={optimizeAvatarUrl(currentFanpageAvatarUrl, 80)}
                      alt={currentFanpageName || 'Fanpage'}
                      className="absolute -bottom-1 -right-1 w-[18px] h-[18px] min-w-[18px] max-w-[18px] min-h-[18px] max-h-[18px] rounded-full object-cover border-2 border-white dark:border-card shadow-xs"
                    />
                  ) : currentFanpageName ? (
                    <div className="absolute -bottom-1 -right-1 w-[18px] h-[18px] min-w-[18px] max-w-[18px] min-h-[18px] max-h-[18px] rounded-full bg-slate-700 text-white text-[8px] font-bold flex items-center justify-center border-2 border-white dark:border-card shadow-xs">
                      <FanpageIcon className="h-2.5 w-2.5" aria-hidden="true" />
                    </div>
                  ) : null}
                </button>

                {/* Account Navigation Popup */}
                <AccountNavigationPopup
                  isOpen={showAccountPopup}
                  onClose={() => setShowAccountPopup(false)}
                  user={user}
                  onLogout={handleLogout}
                  currentFanpageId={currentFanpageId}
                  currentFanpageRole={currentFanpageRole}
                  currentFanpageName={currentFanpageName}
                  currentFanpageAvatarUrl={currentFanpageAvatarUrl}
                  availableFanpages={availableFanpages}
                  onSelectFanpage={onSelectFanpage}
                  onProfileClick={() => {
                    setShowAccountPopup(false)
                    if (onPersonalProfileClick) {
                      onPersonalProfileClick()
                    } else {
                      navigate(`${homePath}?tab=personal-profile`)
                    }
                  }}
                />
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  )
}

import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import * as Dialog from '@radix-ui/react-dialog'
import { LogOut, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAuthStore } from '@/features/auth'
import { authService } from '@/features/auth/services/authService'
import { useMediaQuery } from '@/shared/hooks/useMediaQuery'
import { useScrollActivity } from '@/shared/hooks/useScrollActivity'
import { MobileAccountMenu } from '@/shared/components/layout/MobileAccountMenu'
import '@/shared/components/layout/studentMobileMenu.css'
import type { FanpageSummary, AdminNavTab } from '../types/fanpageAdmin.types'
import { FanpageAdminTopNav } from './FanpageAdminTopNav'
import { FanpageAdminSidebar } from './FanpageAdminSidebar'

interface FanpageAdminLayoutProps {
  currentFanpage: FanpageSummary
  availableFanpages: FanpageSummary[]
  onSelectFanpage: (fanpage: FanpageSummary) => void
  activeTab?: AdminNavTab | null
  onSelectTab?: (tab: AdminNavTab) => void
  onLogoClick?: () => void
  onCreateEventClick?: () => void
  onPersonalProfileClick?: () => void
  rightSidebar?: React.ReactNode
  children: React.ReactNode
}

export const FanpageAdminLayout: React.FC<FanpageAdminLayoutProps> = ({
  currentFanpage,
  availableFanpages,
  onSelectFanpage,
  activeTab = null,
  onSelectTab,
  onLogoClick,
  onCreateEventClick,
  onPersonalProfileClick,
  rightSidebar,
  children,
}) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const isPhone = useMediaQuery('(max-width: 767px)')
  const onScroll = useScrollActivity(isPhone)
  const { user, clearAuth } = useAuthStore()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const handleLogout = async () => {
    try {
      await authService.logout()
    } catch {
      // Proceed local cleanup even if backend request fails
    } finally {
      queryClient.clear()
      clearAuth()
      setIsSidebarOpen(false)
      navigate('/login', { replace: true })
    }
  }

  return (
    <div className="min-h-screen bg-[#F0F2F5] dark:bg-background flex flex-col">
      {/* 1. Sticky Top Navigation Bar */}
      <FanpageAdminTopNav
        onToggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
        isSidebarOpen={isSidebarOpen}
        currentFanpageId={currentFanpage?.id}
        currentFanpageRole={currentFanpage?.role}
        currentFanpageName={currentFanpage?.name}
        currentFanpageAvatarUrl={currentFanpage?.avatarUrl}
        availableFanpages={availableFanpages}
        onSelectFanpage={onSelectFanpage}
        onLogoClick={onLogoClick}
        onCreateEventClick={onCreateEventClick}
        onPersonalProfileClick={onPersonalProfileClick}
      />

      {/* 2. Admin Workspace (Sidebar + Main Content + Right Sidebar) */}
      <div className="flex-1 flex w-full relative">
        {/* Desktop Fixed/Sticky Left Sidebar - Attached right below TopNav (h-16 = 64px) with no gap */}
        <div className="hidden lg:block sticky top-16 h-[calc(100vh-4rem)] shrink-0 z-30">
          <FanpageAdminSidebar
            currentFanpage={currentFanpage}
            availableFanpages={availableFanpages}
            onSelectFanpage={onSelectFanpage}
            activeTab={activeTab}
            onSelectTab={onSelectTab}
          />
        </div>

        {/* Mobile / Tablet Drawer Sidebar (matching StudentNavigationDrawer) */}
        <Dialog.Root open={isSidebarOpen} onOpenChange={setIsSidebarOpen}>
          <Dialog.Portal>
            <Dialog.Overlay className="fixed inset-0 z-[70] bg-black/50 lg:hidden" />
            <Dialog.Content className="student-mobile-drawer fixed inset-y-0 left-0 z-[71] flex h-dvh w-[min(20rem,calc(100vw-3rem))] flex-col gap-4 overflow-hidden border-r border-border bg-background p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] shadow-xl lg:hidden">
              <div className="flex shrink-0 items-center justify-between gap-3">
                <Dialog.Title className="font-k2d text-lg font-semibold">Menu</Dialog.Title>
                <Dialog.Close asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-11 w-11"
                    aria-label="Đóng menu fanpage"
                  >
                    <X className="h-5 w-5" />
                  </Button>
                </Dialog.Close>
              </div>
              <Dialog.Description className="sr-only">
                Tài khoản, chuyển đổi fanpage và điều hướng quản lý fanpage.
              </Dialog.Description>
              <div
                className="mobile-menu-scrollbar min-h-0 flex flex-1 flex-col gap-4 overflow-y-auto overscroll-contain"
                onScroll={onScroll}
                role="region"
                aria-label="Nội dung menu fanpage"
                onClick={(event) => {
                  if ((event.target as HTMLElement).closest('a[href]')) setIsSidebarOpen(false)
                }}
              >
                {isPhone && user && (
                  <MobileAccountMenu
                    user={user}
                    currentFanpageId={currentFanpage?.id}
                    currentFanpageRole={currentFanpage?.role}
                    currentFanpageName={currentFanpage?.name}
                    currentFanpageAvatarUrl={currentFanpage?.avatarUrl}
                    availableFanpages={availableFanpages}
                    onSelectFanpage={(fp) => {
                      onSelectFanpage(fp)
                      setIsSidebarOpen(false)
                    }}
                    onProfileClick={() => {
                      setIsSidebarOpen(false)
                      if (onPersonalProfileClick) {
                        onPersonalProfileClick()
                      } else {
                        const isAdminRole =
                          currentFanpage?.role === 'Quản trị viên' ||
                          currentFanpage?.role === 'ADMIN'
                        navigate(
                          `${isAdminRole ? '/fanpage/admin' : '/fanpage/workspace'}?tab=personal-profile`
                        )
                      }
                    }}
                    onCloseMenu={() => setIsSidebarOpen(false)}
                  />
                )}
                <FanpageAdminSidebar
                  mobile
                  currentFanpage={currentFanpage}
                  availableFanpages={availableFanpages}
                  onSelectFanpage={(fp) => {
                    onSelectFanpage(fp)
                    setIsSidebarOpen(false)
                  }}
                  activeTab={activeTab}
                  onSelectTab={(tab) => {
                    onSelectTab?.(tab)
                    setIsSidebarOpen(false)
                  }}
                />
              </div>
              {isPhone && user && (
                <div className="shrink-0 border-t border-border pt-2">
                  <Button
                    variant="ghost"
                    className="h-11 w-full justify-start gap-3 text-sm text-muted-foreground"
                    onClick={handleLogout}
                  >
                    <LogOut className="h-5 w-5" />
                    Đăng xuất
                  </Button>
                </div>
              )}
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>

        {/* Center Main Content Area */}
        <main className="flex-1 w-full min-w-0 p-4 sm:p-5 lg:py-5 lg:px-6 flex justify-center">
          <div className={`w-full ${activeTab === null ? 'max-w-5xl' : 'w-full'}`}>
            {children}
          </div>
        </main>

        {/* Right Sidebar Area (Card thành viên fanpage + Trạng thái hoạt động) */}
        {rightSidebar && (
          <aside className="hidden xl:block w-[280px] min-w-[280px] max-w-[280px] shrink-0 sticky top-16 h-[calc(100vh-4rem)] overflow-y-auto py-5 pr-5 pl-0 sidebar-scrollbar">
            {rightSidebar}
          </aside>
        )}
      </div>
    </div>
  )
}

import React from 'react'
import { Link } from 'react-router-dom'
import logoImg from '@/assets/logo.svg'
import { ParticleBackground } from '@/components/common/ParticleBackground'

interface AuthLayoutWrapperProps {
  children: React.ReactNode
  title: string
  subtitle?: string
  cardMaxWidth?: string
  contentMaxWidth?: string
  centerText?: boolean
  reserveLogoSpace?: boolean
  beforeCard?: React.ReactNode
}

export const AuthLayoutWrapper: React.FC<AuthLayoutWrapperProps> = ({
  children,
  title,
  subtitle,
  cardMaxWidth = 'max-w-[480px]',
  contentMaxWidth = '',
  centerText = false,
  reserveLogoSpace = false,
  beforeCard,
}) => {
  return (
    <div
      className={`auth-layout notranslate relative flex min-h-dvh w-full items-center justify-center overflow-x-clip bg-[#F8FAFC] px-4 pb-4 pt-20 dark:bg-background sm:px-6 ${reserveLogoSpace ? 'sm:pb-8 sm:pt-24' : 'sm:py-3 sm:[@media(max-height:620px)]:py-2'}`}
      translate="no"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      >
        <div className="absolute -top-[15%] -left-[10%] h-[550px] w-[550px] rounded-full bg-gradient-to-br from-blue-500/15 via-sky-300/12 to-transparent blur-3xl" />
        <div className="absolute -bottom-[15%] -right-[10%] h-[600px] w-[600px] rounded-full bg-gradient-to-tl from-blue-600/15 via-cyan-400/12 to-transparent blur-3xl" />
        <div className="absolute top-1/4 -right-[10%] h-[420px] w-[420px] rounded-full bg-gradient-to-l from-sky-400/10 via-blue-200/10 to-transparent blur-3xl" />
        <div className="absolute -bottom-[10%] left-1/4 h-[480px] w-[480px] rounded-full bg-gradient-to-tr from-cyan-400/10 via-sky-100/10 to-transparent blur-3xl" />
      </div>
      <ParticleBackground />

      {/* Keep the original logo placement outside the centered form. */}
      <div className="absolute left-6 top-4 z-20 sm:left-10 sm:top-8">
        <Link
          to="/"
          className="inline-flex min-h-11 items-center rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
        >
          <img
            src={logoImg}
            alt="CTU Event - Hệ thống quản lý sự kiện"
            className="h-10 w-auto object-contain sm:h-12"
          />
        </Link>
      </div>

      {/* Compact card, scrollable with the document when the keyboard opens. */}
      <div className={`relative z-10 flex w-full flex-col gap-2 ${cardMaxWidth}`}>
        {beforeCard}
        <div className="w-full rounded-xl border border-border bg-white/95 p-5 shadow-sm backdrop-blur-md dark:bg-card/95 sm:p-6 sm:shadow-md [@media(max-height:700px)]:p-4">
          <div className={`mx-auto w-full ${contentMaxWidth}`}>
            {/* Card Header (Left-aligned as in Figma wireframe) */}
            <div
              className={`mb-4 [@media(max-height:700px)]:mb-3 ${centerText ? 'text-center' : 'text-left'}`}
            >
              <h1 className="font-k2d font-bold text-xl sm:text-2xl text-[#0B1626] dark:text-foreground tracking-tight">
                {title}
              </h1>
              {subtitle && (
                <p className="font-sans text-sm text-[#4B5563] dark:text-muted-foreground mt-1 leading-relaxed">
                  {subtitle}
                </p>
              )}
            </div>

            {/* Form Content */}
            {children}
          </div>
        </div>
      </div>
    </div>
  )
}

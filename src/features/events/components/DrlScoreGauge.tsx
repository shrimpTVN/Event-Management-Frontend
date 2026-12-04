import React, { useEffect, useId, useState } from 'react'

interface DrlScoreGaugeProps {
  score: number
  maxScore?: number
  classification?: string
  size?: number
}

type GaugeTone = 'excellent' | 'good' | 'fair' | 'average' | 'low'

interface GaugePalette {
  tone: GaugeTone
  start: string
  end: string
}

function resolveGaugePalette(classification: string, ratio: number): GaugePalette {
  const normalized = classification
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

  if (normalized.includes('xuat sac') || (normalized === '' && ratio >= 0.9)) {
    return { tone: 'excellent', start: '#10B981', end: '#059669' }
  }
  if (normalized === 'tot' || normalized.includes('tot')) {
    return { tone: 'good', start: '#008CCC', end: '#1F5CA9' }
  }
  if (normalized.includes('kha')) {
    return { tone: 'fair', start: '#0EA5E9', end: '#2563EB' }
  }
  if (normalized.includes('trung binh')) {
    return { tone: 'average', start: '#F59E0B', end: '#D97706' }
  }
  if (normalized.includes('yeu') || normalized.includes('kem')) {
    return { tone: 'low', start: '#F43F5E', end: '#DC2626' }
  }

  if (ratio >= 0.9) return { tone: 'excellent', start: '#10B981', end: '#059669' }
  if (ratio >= 0.8) return { tone: 'good', start: '#008CCC', end: '#1F5CA9' }
  if (ratio >= 0.65) return { tone: 'fair', start: '#0EA5E9', end: '#2563EB' }
  if (ratio >= 0.5) return { tone: 'average', start: '#F59E0B', end: '#D97706' }
  return { tone: 'low', start: '#F43F5E', end: '#DC2626' }
}

/**
 * DrlScoreGauge — Đồng hồ vòng tròn đo điểm rèn luyện với bảng màu theo xếp loại.
 * Sử dụng SVG thuần tối ưu GPU (zero-overhead, không tốn 3.7MB của ECharts),
 * hiệu ứng quét xoay mượt mà với cubic-bezier 1.2s, bo tròn đầu mút.
 */
export const DrlScoreGauge: React.FC<DrlScoreGaugeProps> = ({
  score,
  maxScore = 100,
  classification = 'Yếu',
  size = 112,
}) => {
  const [mounted, setMounted] = useState(false)
  const gradientId = useId()

  // Bán kính và chu vi đường tròn SVG (đường kính 96px trên canvas 112px, độ dày viền 10px)
  const radius = 46
  const circumference = 2 * Math.PI * radius
  const clampedScore = Math.min(Math.max(score, 0), maxScore)
  const ratio = maxScore > 0 ? clampedScore / maxScore : 0
  const targetOffset = circumference - ratio * circumference
  const palette = resolveGaugePalette(classification, ratio)

  // Kích hoạt animation quét tròn mượt mà khi component mount hoặc điểm số thay đổi
  useEffect(() => {
    const timer = requestAnimationFrame(() => {
      setMounted(true)
    })
    return () => cancelAnimationFrame(timer)
  }, [score])

  const scoreTextClass = size <= 96 ? 'text-[20px]' : 'text-[22px]'

  return (
    <div
      data-tone={palette.tone}
      className="relative flex items-center justify-center shrink-0 group cursor-default"
      style={{ width: size, height: size }}
      title={`Điểm rèn luyện: ${score}/${maxScore} (${Math.round(ratio * 100)}%) - Xếp loại: ${classification}`}
    >
      <svg
        className="w-full h-full -rotate-90 transform"
        viewBox="0 0 112 112"
      >
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={palette.start} />
            <stop offset="100%" stopColor={palette.end} />
          </linearGradient>
        </defs>

        {/* Vòng ray nền xám */}
        <circle
          cx="56"
          cy="56"
          r={radius}
          className="stroke-[#D9D9D9] dark:stroke-slate-700"
          strokeWidth="10"
          fill="none"
        />

        {/* Vòng tiến trình bo tròn mượt mà */}
        <circle
          cx="56"
          cy="56"
          r={radius}
          stroke={`url(#${gradientId})`}
          strokeWidth="10"
          strokeLinecap="round"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={mounted ? targetOffset : circumference}
          style={{
            transition: 'stroke-dashoffset 1.2s cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        />
      </svg>

      {/* Điểm số chính giữa giữ nguyên typography chuẩn K2D */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none select-none">
        <span className={`font-k2d font-semibold ${scoreTextClass} text-black dark:text-foreground leading-none`}>
          {score}
        </span>
        <span className="text-[11px] font-medium text-[#6B7280] dark:text-muted-foreground mt-0.5">
          /{maxScore}
        </span>
      </div>
    </div>
  )
}

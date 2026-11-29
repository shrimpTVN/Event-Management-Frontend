import React, { useEffect, useRef } from 'react'
import { init, use } from 'echarts/core'
import { BarChart, PieChart, LineChart } from 'echarts/charts'
import {
  AriaComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  TitleComponent,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { ECharts, EChartsOption } from 'echarts'

use([
  BarChart,
  LineChart,
  PieChart,
  AriaComponent,
  TitleComponent,
  GridComponent,
  LegendComponent,
  TooltipComponent,
  CanvasRenderer,
])

interface EChartsReactProps {
  option: EChartsOption
  style?: React.CSSProperties
  className?: string
  loading?: boolean
  animateOnView?: boolean
}

export const EChartsReact: React.FC<EChartsReactProps> = ({
  option,
  style = { height: '320px', width: '100%' },
  className = '',
  loading = false,
  animateOnView = false,
}) => {
  const chartRef = useRef<HTMLDivElement | null>(null)
  const chartInstance = useRef<ECharts | null>(null)
  const hasEnteredViewRef = useRef(false)
  const lastSizeRef = useRef<{ width: number; height: number } | null>(null)

  useEffect(() => {
    if (!chartRef.current) return

    const element = chartRef.current
    if (!chartInstance.current) {
      chartInstance.current = init(element)
      lastSizeRef.current = { width: element.clientWidth, height: element.clientHeight }
    }

    const chart = chartInstance.current
    let mounted = true
    let visible =
      !animateOnView || hasEnteredViewRef.current || typeof IntersectionObserver === 'undefined'
    let fontsReady = !document.fonts || document.fonts.status === 'loaded'
    let drawn = false

    const syncSize = () => {
      if (chart.isDisposed()) return
      const nextWidth = element.clientWidth
      const nextHeight = element.clientHeight
      const prev = lastSizeRef.current
      if (!prev) {
        lastSizeRef.current = { width: nextWidth, height: nextHeight }
        return
      }
      // The initial ResizeObserver notification must not finish the entrance animation.
      if (nextWidth === prev.width && nextHeight === prev.height) return
      lastSizeRef.current = { width: nextWidth, height: nextHeight }
      chart.resize()
    }

    const draw = () => {
      if (!mounted || loading || !visible || !fontsReady || drawn || chart.isDisposed()) return
      drawn = true
      syncSize()
      chart.hideLoading()
      chart.setOption(
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
          ? { ...option, animation: false }
          : option,
        true
      )
    }

    if (loading) {
      chart.showLoading({
        text: 'Đang tải dữ liệu...',
        color: '#1B4B8A',
        textColor: '#6B7280',
        maskColor: 'rgba(255, 255, 255, 0.6)',
      })
    } else {
      chart.hideLoading()
      draw()
    }

    // Wait for the font before drawing, so a second paint cannot interrupt the animation.
    void document.fonts?.ready.then(() => {
      fontsReady = true
      draw()
    })

    const intersectionObserver =
      !visible && animateOnView && typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              if (!entries.some((entry) => entry.isIntersecting)) return
              hasEnteredViewRef.current = true
              visible = true
              draw()
              intersectionObserver?.disconnect()
            },
            { threshold: 0 }
          )
        : null
    intersectionObserver?.observe(element)

    const resizeObserver = new ResizeObserver(() => {
      syncSize()
    })

    resizeObserver.observe(element)
    window.addEventListener('resize', syncSize)

    return () => {
      mounted = false
      intersectionObserver?.disconnect()
      resizeObserver.disconnect()
      window.removeEventListener('resize', syncSize)
    }
  }, [option, loading, animateOnView, style?.height, style?.width])

  useEffect(() => {
    return () => {
      hasEnteredViewRef.current = false
      lastSizeRef.current = null
      if (chartInstance.current) {
        chartInstance.current.dispose()
        chartInstance.current = null
      }
    }
  }, [])

  return <div ref={chartRef} style={style} className={className} />
}

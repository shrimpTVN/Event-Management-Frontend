import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { DrlScoreGauge } from '../DrlScoreGauge'

afterEach(cleanup)

describe('DrlScoreGauge (ECharts Gauge Ring)', () => {
  it('renders score and maxScore properly', () => {
    const { container } = render(<DrlScoreGauge score={75} maxScore={100} classification="Khá" />)

    expect(screen.getByText('75')).toBeInTheDocument()
    expect(screen.getByText('/100')).toBeInTheDocument()
    expect(container.querySelector('[data-tone="fair"]')).toBeInTheDocument()
  })

  it('handles low score (Yếu)', () => {
    const { container } = render(<DrlScoreGauge score={25} maxScore={100} classification="Yếu" />)

    expect(screen.getByText('25')).toBeInTheDocument()
    expect(screen.getByText('/100')).toBeInTheDocument()
    expect(container.querySelector('[data-tone="low"]')).toBeInTheDocument()
  })

  it('handles high score (Xuất sắc)', () => {
    const { container } = render(
      <DrlScoreGauge score={95} maxScore={100} classification="Xuất sắc" />
    )

    expect(screen.getByText('95')).toBeInTheDocument()
    expect(screen.getByText('/100')).toBeInTheDocument()
    expect(container.querySelector('[data-tone="excellent"]')).toBeInTheDocument()
  })

  it('applies good and average tones for Tốt and Trung bình', () => {
    const { container, rerender } = render(
      <DrlScoreGauge score={82} maxScore={100} classification="Tốt" />
    )
    expect(container.querySelector('[data-tone="good"]')).toBeInTheDocument()

    rerender(<DrlScoreGauge score={55} maxScore={100} classification="Trung bình" />)
    expect(container.querySelector('[data-tone="average"]')).toBeInTheDocument()
  })
})

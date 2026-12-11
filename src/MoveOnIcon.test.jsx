import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import MoveOnIcon from './MoveOnIcon.jsx'

describe('MoveOnIcon minimal icon system', () => {
  it('renders every icon with the same stroke-only SVG contract', () => {
    const { container } = render(<MoveOnIcon name="search" />)
    const icon = container.querySelector('svg')
    expect(icon).toHaveClass('mo-icon')
    expect(icon).toHaveAttribute('data-icon', 'search')
    expect(icon).toHaveAttribute('viewBox', '0 0 24 24')
    expect(icon).toHaveAttribute('fill', 'none')
    expect(icon).toHaveAttribute('stroke', 'currentColor')
    expect(icon).toHaveAttribute('stroke-width', '1.6')
    expect(icon).toHaveAttribute('stroke-linecap', 'round')
    expect(icon).toHaveAttribute('stroke-linejoin', 'round')
    expect(icon).toHaveAttribute('aria-hidden', 'true')
    expect(icon).toHaveAttribute('focusable', 'false')
  })

  it('uses simple unboxed play and pause glyphs', () => {
    const { container, rerender } = render(<MoveOnIcon name="play" />)
    expect(container.querySelector('svg[data-icon="play"] rect')).not.toBeInTheDocument()
    expect(container.querySelector('svg[data-icon="play"] path')).toBeInTheDocument()
    rerender(<MoveOnIcon name="pause" />)
    expect(container.querySelector('svg[data-icon="pause"] rect, svg[data-icon="pause"] circle')).not.toBeInTheDocument()
    expect(container.querySelector('svg[data-icon="pause"] path')).toBeInTheDocument()
  })
})

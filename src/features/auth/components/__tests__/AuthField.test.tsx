import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Mail } from 'lucide-react'
import { AuthField } from '../AuthField'

afterEach(cleanup)

describe('AuthField autofill synchronization', () => {
  it('reads a value restored by the forwarded form ref', () => {
    render(
      <AuthField
        id="email"
        label="Email"
        icon={Mail}
        ref={(input) => {
          if (input) input.value = 'demo@example.com'
        }}
      />
    )
    expect(screen.getByLabelText('Email')).toHaveAttribute('data-has-value', 'true')
  })

  it('updates after input and clear while preserving form handlers', () => {
    const onChange = vi.fn()
    const onInput = vi.fn()
    const onBlur = vi.fn()
    render(
      <AuthField
        id="email"
        label="Email"
        icon={Mail}
        onChange={onChange}
        onInput={onInput}
        onBlur={onBlur}
      />
    )
    const input = screen.getByLabelText('Email')
    fireEvent.input(input, { target: { value: 'demo@example.com' } })
    expect(input).toHaveAttribute('data-has-value', 'true')
    expect(onInput).toHaveBeenCalledOnce()
    expect(onChange).toHaveBeenCalledOnce()
    fireEvent.change(input, { target: { value: '' } })
    fireEvent.blur(input)
    expect(input).toHaveAttribute('data-has-value', 'false')
    expect(onBlur).toHaveBeenCalledOnce()
  })

  it('rereads a silent autofill when its CSS animation starts', () => {
    render(<AuthField id="email" label="Email" icon={Mail} />)
    const input = screen.getByLabelText('Email') as HTMLInputElement
    input.value = 'demo@example.com'
    // JSDOM lacks AnimationEvent, so React subscribes to the WebKit event name.
    const animation = new Event('webkitAnimationStart', { bubbles: true })
    Object.defineProperty(animation, 'animationName', { value: 'auth-field-autofill' })
    fireEvent(input, animation)
    expect(input).toHaveAttribute('data-has-value', 'true')
    expect(input).toHaveValue('demo@example.com')
  })
})

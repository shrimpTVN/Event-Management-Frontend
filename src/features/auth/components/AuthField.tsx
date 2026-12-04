import { forwardRef, useCallback, useState } from 'react'
import { Eye, EyeOff, type LucideIcon } from 'lucide-react'
import { Input, type InputProps } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { cn } from '@/shared/utils/cn'
import './AuthField.css'

type AuthFieldProps = Omit<InputProps, 'placeholder'> & {
  id: string
  label: string
  icon: LucideIcon
  error?: string
  hint?: string
}

export const AuthField = forwardRef<HTMLInputElement, AuthFieldProps>(
  ({ id, label, icon: Icon, error, hint, type, className, ...props }, ref) => {
    const [visible, setVisible] = useState(false)
    const [hasValue, setHasValue] = useState(false)
    const setInputRef = useCallback(
      (input: HTMLInputElement | null) => {
        // Let React Hook Form restore its value before reading the actual DOM value.
        if (typeof ref === 'function') ref(input)
        else if (ref) ref.current = input
        if (input) setHasValue(input.value.length > 0)
      },
      [ref]
    )
    const password = type === 'password'
    return (
      <div className="flex min-w-0 flex-col gap-1 text-left">
        <div className="relative mt-1.5">
          <Icon
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            {...props}
            ref={setInputRef}
            id={id}
            placeholder=" "
            data-has-value={hasValue}
            onInput={(event) => {
              setHasValue(event.currentTarget.value.length > 0)
              props.onInput?.(event)
            }}
            onChange={(event) => {
              setHasValue(event.currentTarget.value.length > 0)
              props.onChange?.(event)
            }}
            onFocus={(event) => {
              setHasValue(event.currentTarget.value.length > 0)
              props.onFocus?.(event)
            }}
            onBlur={(event) => {
              setHasValue(event.currentTarget.value.length > 0)
              props.onBlur?.(event)
            }}
            onAnimationStart={(event) => {
              if (event.animationName === 'auth-field-autofill') {
                setHasValue(event.currentTarget.value.length > 0)
              }
              props.onAnimationStart?.(event)
            }}
            type={password && visible ? 'text' : type}
            aria-invalid={Boolean(error)}
            aria-describedby={error || hint ? `${id}-description` : undefined}
            className={cn(
              'auth-field__input peer h-12 scroll-mt-6 bg-background pl-10 text-base focus:border-[#1B4B8A] dark:focus:border-primary sm:text-sm',
              password && 'pr-12',
              error &&
                'border-destructive focus:border-destructive focus:ring-destructive/20 dark:border-destructive dark:focus:border-destructive',
              className
            )}
          />
          <Label
            htmlFor={id}
            className={cn(
              'auth-field__label absolute left-9 top-0 z-10 -translate-y-1/2 cursor-text bg-background px-1 text-xs font-normal leading-none text-[#5B6675] transition-all duration-150 peer-focus:text-[#1B4B8A] peer-disabled:cursor-not-allowed motion-reduce:transition-none dark:text-muted-foreground dark:peer-focus:text-primary',
              error &&
                'text-destructive peer-focus:text-destructive dark:text-destructive dark:peer-focus:text-destructive'
            )}
          >
            {label}
          </Label>
          {password && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={props.disabled}
              aria-label={`${visible ? 'Ẩn' : 'Hiện'} ${label.toLocaleLowerCase('vi')}`}
              aria-pressed={visible}
              aria-controls={id}
              className="absolute right-0.5 top-1/2 h-11 w-11 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              onClick={() => setVisible(!visible)}
            >
              {visible ? (
                <EyeOff aria-hidden="true" className="h-4 w-4" />
              ) : (
                <Eye aria-hidden="true" className="h-4 w-4" />
              )}
            </Button>
          )}
        </div>
        {(error || hint) && (
          <p
            id={`${id}-description`}
            role={error ? 'alert' : undefined}
            className={cn(
              'text-xs leading-relaxed',
              error ? 'text-destructive' : 'text-muted-foreground'
            )}
          >
            {error || hint}
          </p>
        )}
      </div>
    )
  }
)
AuthField.displayName = 'AuthField'

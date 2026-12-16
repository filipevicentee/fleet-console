import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { CircleCheck } from 'lucide-react'
import Spinner from './Spinner'

type ButtonVariant = 'normal' | 'outlined' | 'red' | 'red-outlined'
type ButtonSize = 'normal' | 'sm'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: ButtonSize
  isLoading?: boolean
  isDone?: boolean
  doneText?: string
  icon?: ReactNode
  fullWidth?: boolean
}

const sizeStyles: Record<ButtonSize, string> = {
  normal: 'px-6 py-2',
  sm: 'px-3 py-1.5 text-sm',
}

const variantStyles: Record<ButtonVariant, string> = {
  normal: 'bg-accent text-white hover:bg-accent-hover',
  outlined: 'border border-border bg-bg text-text-3 hover:bg-hover hover:text-text-1',
  red: 'bg-destructive text-white hover:bg-destructive-hover active:bg-destructive-pressed',
  'red-outlined': 'border border-destructive/30 bg-destructive/10 text-destructive hover:bg-destructive/20',
}

export function Button({
  variant = 'normal',
  size = 'normal',
  isLoading = false,
  isDone = false,
  doneText = 'Saved',
  icon,
  fullWidth = false,
  className = '',
  disabled,
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  const width = fullWidth ? 'w-full' : size === 'normal' ? 'w-fit min-w-[120px]' : 'w-fit'
  const iconSize = size === 'sm' ? 'size-4' : 'size-5'

  return (
    <button
      type={type}
      disabled={disabled || isLoading || isDone}
      className={`relative flex shrink-0 cursor-pointer items-center justify-center rounded-lg transition disabled:cursor-not-allowed disabled:opacity-50 ${sizeStyles[size]} ${width} ${variantStyles[variant]} ${className}`}
      {...props}
    >
      <span className={`flex items-center justify-center gap-2.5 ${isLoading || isDone ? 'invisible' : 'visible'}`}>
        {icon && <span className={`flex shrink-0 items-center justify-center ${iconSize} [&>svg]:size-full`}>{icon}</span>}
        <span>{children}</span>
      </span>

      {isLoading && (
        <span className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center">
          <Spinner size={size === 'sm' ? 18 : 24} color={variant === 'normal' || variant === 'red' ? 'white' : 'currentColor'} />
        </span>
      )}

      {isDone && !isLoading && (
        <span className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-2 whitespace-nowrap">
          {doneText} <CircleCheck className={iconSize} />
        </span>
      )}
    </button>
  )
}

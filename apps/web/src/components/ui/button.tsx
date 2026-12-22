import type { ComponentProps } from 'react'

type ButtonVariant = 'primary' | 'outline' | 'ghost'
type ButtonSize = 'default' | 'action' | 'icon'

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-primary-foreground shadow-small-card hover:bg-primary-hover font-semibold',
  outline: 'bg-surface text-foreground border border-border-strong hover:bg-accent font-medium',
  ghost: 'bg-transparent text-foreground hover:bg-accent font-medium',
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  default: 'min-h-9 px-3 pointer-coarse:min-h-11',
  action: 'min-h-10 px-5 pointer-coarse:min-h-12',
  icon: 'size-9 pointer-coarse:size-11',
}

interface ButtonProps extends ComponentProps<'button'> {
  variant?: ButtonVariant
  size?: ButtonSize
}

export function Button({
  variant = 'outline',
  size = 'default',
  className = '',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    />
  )
}

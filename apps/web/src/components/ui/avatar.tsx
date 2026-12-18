import { avatarDataUriOf } from '../../lib/avatar.ts'

interface AvatarProps {
  seed: string
  size?: 'small' | 'medium'
  dimmed?: boolean
  className?: string
}

const SIZE_CLASSES = { small: 'size-8', medium: 'size-11' } as const

// Decorative: the name always sits next to it, so a screen reader gets nothing extra from the face.
export function Avatar({ seed, size = 'small', dimmed = false, className = '' }: AvatarProps) {
  return (
    <img
      src={avatarDataUriOf(seed)}
      alt=""
      width={size === 'small' ? 32 : 44}
      height={size === 'small' ? 32 : 44}
      draggable={false}
      className={`${SIZE_CLASSES[size]} shrink-0 rounded-full transition-[filter] duration-300 ${dimmed ? 'grayscale' : ''} ${className}`}
    />
  )
}

import { avatarDataUriOf } from '../../lib/avatar.ts'

interface AvatarProps {
  seed: string
  size?: AvatarSize
  dimmed?: boolean
  className?: string
}

const AVATAR_SIZES = {
  small: { pixels: 32, className: 'size-8' },
  medium: { pixels: 44, className: 'size-11' },
  large: { pixels: 56, className: 'size-14' },
} as const

type AvatarSize = keyof typeof AVATAR_SIZES

// Decorative: the name always sits next to it, so a screen reader gets nothing extra from the face.
export function Avatar({ seed, size = 'small', dimmed = false, className = '' }: AvatarProps) {
  const { pixels, className: sizeClassName } = AVATAR_SIZES[size]

  return (
    <img
      src={avatarDataUriOf(seed)}
      alt=""
      width={pixels}
      height={pixels}
      draggable={false}
      className={`${sizeClassName} shrink-0 rounded-full transition-[filter] duration-300 ${dimmed ? 'grayscale' : ''} ${className}`}
    />
  )
}

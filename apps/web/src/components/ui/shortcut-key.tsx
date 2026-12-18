// The key is shown only where there is a keyboard to press it.
export function ShortcutKey({ children }: { children: string }) {
  return (
    <span
      aria-hidden="true"
      className="hidden rounded-sm border border-current px-1.5 font-mono text-xs font-normal opacity-80 [@media(pointer:fine)]:inline"
    >
      {children}
    </span>
  )
}

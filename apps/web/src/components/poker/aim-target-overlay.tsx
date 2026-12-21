interface AimTargetOverlayProps {
  label: string
  disabled?: boolean
  onAim: () => void
}

// Covers its (relatively positioned) parent while aiming, so the whole seat or table is the target.
export function AimTargetOverlay({ label, disabled = false, onAim }: AimTargetOverlayProps) {
  return (
    <button
      type="button"
      data-aim-target
      disabled={disabled}
      aria-label={label}
      title={label}
      onClick={onAim}
      className="pointer-events-auto absolute inset-0 z-30 cursor-crosshair rounded-[inherit] bg-primary/5 outline-2 outline-offset-2 outline-primary/60 outline-dashed hover:bg-primary/15 focus-visible:outline-solid disabled:cursor-not-allowed disabled:bg-background/60 disabled:outline-border"
    />
  )
}

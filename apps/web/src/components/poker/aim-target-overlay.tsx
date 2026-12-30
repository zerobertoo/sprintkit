interface AimTargetOverlayProps {
  label: string
  onAim: () => void
  // The parent draws the outline and clips the target to its own shape.
  shaped?: boolean
}

// Covers its (relatively positioned) parent while aiming, so the whole seat or table is the target.
export function AimTargetOverlay({ label, onAim, shaped = false }: AimTargetOverlayProps) {
  const look = shaped
    ? 'peer [clip-path:var(--felt-shape)] outline-none'
    : 'rounded-[inherit] bg-primary/5 outline-2 outline-offset-2 outline-primary/60 outline-dashed hover:bg-primary/15 focus-visible:outline-solid'
  return (
    <button
      type="button"
      data-aim-target
      aria-label={label}
      title={label}
      onClick={onAim}
      className={`pointer-events-auto absolute inset-0 z-30 cursor-crosshair ${look}`}
    />
  )
}

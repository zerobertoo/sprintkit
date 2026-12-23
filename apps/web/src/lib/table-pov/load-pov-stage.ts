// One place for the import, so asking for it early and rendering it fetch the same chunk.
export const loadPovStage = () => import('../../components/poker/table-pov/pov-stage.tsx')

/** Starts the download when someone reaches for the 3D button; a failure is left for the render. */
export function preloadPovStage() {
  loadPovStage().catch(() => {})
}

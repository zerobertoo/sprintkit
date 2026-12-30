export const loadPovStage = () => import('../../components/poker/table-pov/pov-stage.tsx')

// A failed preload is ignored: the render reports it.
export function preloadPovStage() {
  loadPovStage().catch(() => {})
}

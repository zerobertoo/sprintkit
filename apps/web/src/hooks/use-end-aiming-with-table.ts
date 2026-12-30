import { useEffect } from 'react'
import { useAimingStore } from '../stores/aiming-store.ts'

export function useEndAimingWithTable(throwsEnabled: boolean) {
  const dispatch = useAimingStore((state) => state.dispatch)
  useEffect(() => {
    if (!throwsEnabled) dispatch({ type: 'cancel' })
  }, [throwsEnabled, dispatch])
  // The store outlives the room: leaving while aiming must not leave targets over the next table.
  useEffect(() => () => dispatch({ type: 'cancel' }), [dispatch])
}

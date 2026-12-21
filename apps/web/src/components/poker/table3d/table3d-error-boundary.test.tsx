import { beforeEach, describe, expect, it } from 'vitest'
import { EFFECT_KIND, useEffectsStore } from '../../../stores/effects-store.ts'
import { Table3dErrorBoundary } from './table3d-error-boundary.tsx'

describe('Table3dErrorBoundary', () => {
  beforeEach(() => useEffectsStore.setState(useEffectsStore.getInitialState()))

  it('renders its children until something throws, then nothing', () => {
    const boundary = new Table3dErrorBoundary({ children: 'canvas' })
    expect(boundary.render()).toBe('canvas')
    boundary.state = Table3dErrorBoundary.getDerivedStateFromError()
    expect(boundary.render()).toBeNull()
  })

  it('sends the room back to the 2D table', () => {
    new Table3dErrorBoundary({ children: null }).componentDidCatch()
    expect(useEffectsStore.getState().trippedEffects[EFFECT_KIND.table3dFailure]).toBe(true)
  })
})

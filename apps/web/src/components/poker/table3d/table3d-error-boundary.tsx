import { Component, type ReactNode } from 'react'
import { EFFECT_KIND, useEffectsStore } from '../../../stores/effects-store.ts'

// Without it a renderer that cannot be created, or a chunk gone after a deploy, unmounts the whole app.
export class Table3dErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override componentDidCatch() {
    useEffectsStore.getState().trip(EFFECT_KIND.table3dFailure)
  }

  override render() {
    return this.state.failed ? null : this.props.children
  }
}

import { create } from 'zustand'
import { isCalmMotion, resolveMotionLevel } from '../lib/motion/motion-level.ts'
import { useMotionStore } from './motion-store.ts'

function motionIsCalm(): boolean {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  return isCalmMotion(resolveMotionLevel(useMotionStore.getState().choice, reduced))
}

interface ThemeStore {
  dark: boolean
  toggle: () => void
}

export const useThemeStore = create<ThemeStore>((set, get) => ({
  dark: document.documentElement.dataset.theme === 'dark',
  toggle() {
    const dark = !get().dark
    // set before the theme, so this very change already crosses over
    document.documentElement.toggleAttribute('data-theme-fade', !motionIsCalm())
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', dark ? '#1e1813' : '#f7f1e7')
    try {
      localStorage.setItem('sprintkit:theme', dark ? 'dark' : 'light')
    } catch {
      // The choice only lasts for this visit when storage is unavailable.
    }
    set({ dark })
  },
}))

import { create } from 'zustand'

interface ThemeStore {
  dark: boolean
  toggle: () => void
}

export const useThemeStore = create<ThemeStore>((set, get) => ({
  dark: document.documentElement.dataset.theme === 'dark',
  toggle() {
    const dark = !get().dark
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

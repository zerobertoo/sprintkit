// Runs before first paint so the page never flashes the wrong theme.
let isDark = false
try {
  const stored = localStorage.getItem('sprintkit:theme')
  isDark = stored ? stored === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
} catch {
  isDark = false
}
document.documentElement.dataset.theme = isDark ? 'dark' : 'light'
// The address bar of mobile browsers follows the page background.
document
  .querySelector('meta[name="theme-color"]')
  ?.setAttribute('content', isDark ? '#1e1813' : '#f7f1e7')

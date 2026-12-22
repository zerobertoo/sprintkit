export function createLazyMeasure<T>(measure: () => T) {
  let stale = true
  let value: T
  return {
    read(): T {
      if (stale) value = measure()
      stale = false
      return value
    },
    invalidate() {
      stale = true
    },
  }
}

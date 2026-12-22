interface Disposable {
  dispose: () => void
}

const caches = new Set<Map<string, Disposable>>()

export function createGpuCache<T extends Disposable>() {
  const resources = new Map<string, T>()
  caches.add(resources)
  return {
    peek: (key: string) => resources.get(key),
    get(key: string, build: () => T): T {
      let resource = resources.get(key)
      if (!resource) {
        resource = build()
        resources.set(key, resource)
      }
      return resource
    },
  }
}

// three uploads a disposed resource again if it is drawn again, so the caches keep what they built.
export function disposeGpuCaches(): void {
  for (const resources of caches) {
    for (const resource of resources.values()) resource.dispose()
  }
}

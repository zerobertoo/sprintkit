import { useEffect, useState } from 'react'

const NARROW_QUERY = '(max-width: 799px)'

function useMediaQuery(queryText: string): boolean {
  const [matches, setMatches] = useState(() => matchMedia(queryText).matches)

  useEffect(() => {
    const query = matchMedia(queryText)
    const update = () => setMatches(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [queryText])

  return matches
}

export function useNarrowScreen(): boolean {
  return useMediaQuery(NARROW_QUERY)
}

export function useSidePanel(): boolean {
  return useMediaQuery('(min-width: 1024px)')
}

export function useWideSheet(): boolean {
  return useMediaQuery('(min-width: 640px)')
}

// A phone on its side: a bottom sheet would cover the table's step button.
export function useSideSheet(): boolean {
  return useMediaQuery('(orientation: landscape) and (max-height: 500px)')
}

export function useViewportHeight(): number {
  const [height, setHeight] = useState(() => window.innerHeight)

  useEffect(() => {
    const update = () => setHeight(window.innerHeight)
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [])

  return height
}

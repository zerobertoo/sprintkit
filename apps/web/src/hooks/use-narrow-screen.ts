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

// Room for the card panel beside the table.
export function useSidePanel(): boolean {
  return useMediaQuery('(min-width: 1024px)')
}

// Width from which the card sheet fits two columns.
export function useWideSheet(): boolean {
  return useMediaQuery('(min-width: 640px)')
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

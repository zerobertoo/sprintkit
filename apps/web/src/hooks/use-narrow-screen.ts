import { useEffect, useState } from 'react'

const NARROW_QUERY = '(max-width: 799px)'
const SHORT_QUERY = '(max-height: 899px)'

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

// Screens this short (a 1366x768 laptop) seat people in a row under the table, so the deck stays in view.
export function useShortScreen(): boolean {
  return useMediaQuery(SHORT_QUERY)
}

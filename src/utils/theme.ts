import { useEffect } from 'react'
import { useStoredFlag } from './useStoredState'

// Same key as the inline script in index.html, which sets the class before the first paint.
export const THEME_KEY = 'fleet-console:dark'

export function useDarkMode() {
  const [dark, setDark] = useStoredFlag(THEME_KEY, false)

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  return [dark, () => setDark((d) => !d)] as const
}

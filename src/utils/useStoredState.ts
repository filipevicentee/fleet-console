import { useEffect, useState } from 'react'

// A boolean kept in localStorage, so the drawer and theme survive a reload.
export function useStoredFlag(key: string, initial: boolean) {
  const [value, setValue] = useState<boolean>(() => {
    const stored = localStorage.getItem(key)
    return stored === null ? initial : stored === 'true'
  })

  useEffect(() => {
    localStorage.setItem(key, String(value))
  }, [key, value])

  return [value, setValue] as const
}

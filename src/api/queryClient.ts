import { QueryClient } from '@tanstack/react-query'
import { ApiError } from './client'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Fleet's answers to "not allowed" or "not found" do not change by asking again.
      retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
  },
})

// After a change: everything read under these keys is read again from Fleet.
export const refresh = (...keys: (string | number)[][]) =>
  Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })))

'use client'

import { useEffect, useState } from 'react'
import { useUserStore } from '@/store/userStore'

// The signed-in user lives in localStorage, so the first render after a page
// load can see no user for a moment. Guards wait for the store to finish
// rehydrating before they decide to send anyone to the login page.
export function useUserReady(): boolean {
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (useUserStore.persist.hasHydrated()) {
      setReady(true)
      return
    }
    return useUserStore.persist.onFinishHydration(() => setReady(true))
  }, [])

  return ready
}

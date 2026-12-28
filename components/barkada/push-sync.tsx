"use client"

import { useEffect, useRef } from "react"

import { syncPushSubscription } from "@/lib/push"
import { useBarkada } from "@/lib/store"

/** Re-registers this device's push subscription on app open and after account changes. */
export function PushSync() {
  const { state } = useBarkada()
  const key = `${state.authUid}:${state.lang}`
  const lastKey = useRef("")

  useEffect(() => {
    if (lastKey.current === key) return
    lastKey.current = key
    void syncPushSubscription(state.lang)
  }, [key, state.lang])

  return null
}

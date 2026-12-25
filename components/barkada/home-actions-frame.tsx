"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"

import { JoinSheet, TripSheet } from "@/components/barkada/sheets"
import { useBarkada } from "@/lib/store"

export function HomeActionsFrame({
  children,
}: {
  children: (actions: { onNewTrip: () => void; onJoin: () => void }) => React.ReactNode
}) {
  const router = useRouter()
  const { state } = useBarkada()
  const [tripOpen, setTripOpen] = useState(false)
  const [joinOpen, setJoinOpen] = useState(false)

  useEffect(() => {
    if (!state.onboarded) router.replace("/onboarding")
  }, [state.onboarded, router])

  if (!state.onboarded) return null

  return (
    <>
      {children({
        onNewTrip: () => setTripOpen(true),
        onJoin: () => setJoinOpen(true),
      })}
      {tripOpen ? (
        <TripSheet key="trip" open onOpenChange={setTripOpen} />
      ) : null}
      {joinOpen ? (
        <JoinSheet key="join" open onOpenChange={setJoinOpen} />
      ) : null}
    </>
  )
}

"use client"

import { HomeActionsFrame } from "@/components/barkada/home-actions-frame"
import { TripsView } from "@/components/barkada/trips-view"

export default function TripsPage() {
  return (
    <HomeActionsFrame>
      {({ onNewTrip, onJoin }) => (
        <TripsView onNewTrip={onNewTrip} onJoin={onJoin} />
      )}
    </HomeActionsFrame>
  )
}

"use client"

import { HomeActionsFrame } from "@/components/barkada/home-actions-frame"
import { NotificationsView } from "@/components/barkada/notifications-view"

export default function NotificationsPage() {
  return (
    <HomeActionsFrame>
      {({ onNewTrip, onJoin }) => (
        <NotificationsView onNewTrip={onNewTrip} onJoin={onJoin} />
      )}
    </HomeActionsFrame>
  )
}

"use client"

import { GreetingBlock } from "@/components/ui/greeting-block"
import { IconButton } from "@/components/ui/icon-button"
import { t } from "@/lib/i18n"
import { useBarkada } from "@/lib/store"
import { cn } from "cn"

export function DashboardHeader({
  name,
  onProfile,
  onNotifications,
  onTrips,
  className,
}: {
  name: string
  onProfile: () => void
  onNotifications: () => void
  onTrips: () => void
  className?: string
}) {
  const { state } = useBarkada()

  return (
    <header
      data-slot="dashboard-header"
      className={cn(
        "flex w-full items-center justify-between gap-2 p-4",
        className
      )}
    >
      <button
        type="button"
        onClick={onProfile}
        aria-label={t(state.lang, "openProfile")}
        className="min-w-0 rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <GreetingBlock greeting={t(state.lang, "homeMorning")} name={name} />
      </button>
      <div className="flex shrink-0 items-center gap-1">
        <IconButton
          icon="nudge"
          onClick={onNotifications}
          aria-label={t(state.lang, "notificationsTitle")}
        />
        <IconButton
          icon="activity"
          onClick={onTrips}
          aria-label={t(state.lang, "tripsTitle")}
        />
      </div>
    </header>
  )
}

"use client"

import { useState } from "react"

import { BalanceReminderBanner as BalanceReminderBannerUi } from "@/components/ui/balance-reminder-banner"
import { getHeroCommentary } from "@/lib/companion-ai"
import { memberName, type Trip } from "@/lib/types"

export function BalanceReminderBanner({
  trip,
  viewerId,
  now,
}: {
  trip: Trip
  viewerId: string
  now: number
}) {
  const [cycle, setCycle] = useState(0)
  const { lines } = getHeroCommentary(trip, viewerId, "gastos", now)
  const line = lines[cycle % lines.length]
  const name = memberName(trip, viewerId)
  const message = line.startsWith("Hi ") ? line : `Hi ${name}, ${line}`

  return (
    <BalanceReminderBannerUi
      text={message}
      onAction={() => setCycle((value) => value + 1)}
    />
  )
}

"use client"

import { useState } from "react"

import { TallyMascot } from "@/components/barkada/tally-mascot"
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
    <button
      type="button"
      className="flex w-full items-end gap-2 text-left"
      onClick={() => setCycle((value) => value + 1)}
      aria-label={message}
    >
      <TallyMascot />
      <div className="flex min-w-0 flex-1 items-center rounded-bl-lg rounded-br-4xl rounded-tl-4xl rounded-tr-4xl bg-card p-6">
        <p className="min-w-0 flex-1 font-heading text-base font-bold leading-6 text-brand-muted wrap-break-word">
          {message}
        </p>
      </div>
    </button>
  )
}

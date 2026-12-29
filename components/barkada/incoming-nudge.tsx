"use client"

import { NudgeBanner } from "@/components/barkada/nudge-banner"
import { toast } from "@/components/ui/toast"
import { transfers } from "@/lib/calc"
import { useBarkada } from "@/lib/store"
import { hatianKeyForNudge, newestUnreadNudge } from "@/lib/types"

export function IncomingNudge({
  onPay,
}: {
  onPay: (focusKey: string) => void
}) {
  const { state, trip, now, resolveNudge } = useBarkada()
  if (!trip) return null
  const nudge = newestUnreadNudge(trip.nudges, state.as)
  if (!nudge) return null

  return (
    <NudgeBanner
      trip={trip}
      lang={state.lang}
      fromId={nudge.from}
      toId={nudge.to}
      amount={nudge.amount}
      message={nudge.message}
      ts={nudge.ts}
      now={now}
      onPay={() => {
        onPay(hatianKeyForNudge(trip, nudge, transfers(trip)))
      }}
      onClose={() => {
        const result = resolveNudge(nudge.id, "read")
        toast.add({ title: result.message, timeout: 1800 })
      }}
    />
  )
}

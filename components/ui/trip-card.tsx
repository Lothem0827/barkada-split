import type { ComponentProps } from "react"

import { TripCodeBadge } from "@/components/ui/trip-code-badge"
import { peso } from "@/lib/calc"
import { cn } from "cn"

function signedPeso(cents: number) {
  if (cents > 0) return `+${peso(cents)}`
  return peso(cents)
}

function balanceTone(cents: number) {
  if (cents > 0) return "text-brand-strong"
  if (cents < 0) return "text-destructive-strong"
  return "text-text-heading"
}

function TripCard({
  title,
  joinCode,
  settledPercent,
  settledLabel,
  balanceLabel,
  balanceCents,
  totalLabel,
  totalCents,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children" | "title"> & {
  title: string
  joinCode: string
  settledPercent: number
  settledLabel?: string
  balanceLabel: string
  balanceCents: number
  totalLabel: string
  totalCents: number
}) {
  const settled = Math.min(100, Math.max(0, settledPercent))
  const shareLabel = settledLabel ?? `${settled}% settled`

  return (
    <div
      data-slot="trip-card"
      className={cn(
        "flex w-full flex-col items-start gap-4 overflow-clip rounded-4xl border border-surface-neutral bg-background p-6",
        className
      )}
      {...props}
    >
      <div className="flex w-full items-center justify-between">
        <div className="flex min-w-0 flex-1 flex-col items-start justify-center gap-1.5">
          <p className="max-w-full truncate font-sans text-base leading-normal font-medium text-text-heading">
            {title}
          </p>
          <TripCodeBadge variant="muted" text={joinCode} />
        </div>
        <div className="flex shrink-0 flex-col items-end justify-center gap-2">
          <p className="text-right font-sans text-xs leading-snug font-normal text-text-subtitle">
            {shareLabel}
          </p>
          <div className="flex h-2 w-21 items-start gap-1" aria-hidden>
            {settled > 0 ? (
              <div
                className="h-full shrink-0 rounded-sm bg-meter-brand"
                style={{ width: `${settled}%` }}
              />
            ) : null}
            {settled < 100 ? (
              <div className="h-full min-w-0 flex-1 rounded-sm bg-meter-track" />
            ) : null}
          </div>
        </div>
      </div>
      <div className="flex w-full items-center justify-between">
        <div className="flex flex-col items-start justify-center gap-1">
          <p className="font-sans text-xs leading-snug font-normal text-text-subtitle">
            {balanceLabel}
          </p>
          <p
            className={cn(
              "font-sans text-lg leading-normal font-semibold",
              balanceTone(balanceCents)
            )}
          >
            {signedPeso(balanceCents)}
          </p>
        </div>
        <div className="flex flex-col items-end justify-center gap-1.5">
          <p className="text-right font-sans text-xs leading-snug font-normal text-text-subtitle">
            {totalLabel}
          </p>
          <p className="text-right font-sans text-xl leading-7 font-semibold text-text-heading">
            {peso(totalCents)}
          </p>
        </div>
      </div>
    </div>
  )
}

export { TripCard }

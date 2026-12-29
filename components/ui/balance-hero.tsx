import type { ComponentProps } from "react"

import { Amount } from "@/components/ui/amount"
import { DropdownSelect } from "@/components/ui/dropdown-select"
import { TallyBadge } from "@/components/ui/tally-badge"
import { TripArc, type TripArcItem } from "@/components/ui/trip-arc"
import { peso } from "@/lib/calc"
import { cn } from "cn"

export type BalanceHeroStatus = "owed" | "owe"

function heroAmount(status: BalanceHeroStatus, cents: number) {
  const abs = Math.abs(cents)
  if (status === "owed") return `+${peso(abs)}`
  return peso(-abs)
}

function BalanceHero({
  status = "owed",
  tripName,
  totalLabel = "a total of",
  amountCents,
  settledPercent = 0,
  settledLabel,
  pickerLabel = "Pick a trip",
  trips,
  activeId,
  onSelectTrip,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  status?: BalanceHeroStatus
  tripName: string
  totalLabel?: string
  amountCents: number
  settledPercent?: number
  settledLabel?: string
  pickerLabel?: string
  trips?: TripArcItem[]
  activeId?: string
  onSelectTrip?: (id: string) => void
}) {
  const percent = Math.min(100, Math.max(0, settledPercent))
  const showArc = (trips?.length ?? 0) >= 5
  const selectedTripId = activeId ?? trips?.[0]?.id ?? ""
  const label = status === "owe" ? "You owed in" : "You’re owed in"

  return (
    <div
      data-slot="balance-hero"
      data-status={status}
      className={cn(
        "flex w-full flex-col items-center justify-center gap-8 overflow-clip bg-card balance-hero-glow pt-12 pb-16 min-[402px]:gap-0",
        status === "owe" && "[--balance-hero-glow-color:var(--color-hero-glow-owe)]",
        className
      )}
      {...props}
    >
      <div className="flex flex-col items-center justify-center gap-6">
        <div className="flex w-46 flex-col items-center justify-center gap-1">
          <p className="w-46 text-center font-sans text-2xl leading-8 font-medium! text-text-subtitle">
            {label}
          </p>
          <DropdownSelect
            size="large"
            icon="expenses"
            iconClassName={status === "owe" ? "text-icon-error" : undefined}
            label={tripName}
            aria-label={pickerLabel}
            onClick={() => onSelectTrip?.(selectedTripId)}
          />
        </div>
        <div className="flex flex-col items-center justify-center gap-2 self-stretch">
          <div className="flex flex-col items-center justify-center gap-1">
            <p className="text-center font-sans text-2xl leading-8 font-medium! text-text-subtitle">
              {totalLabel}
            </p>
            <Amount
              data-slot="balance-hero-amount"
              tone={status === "owe" ? "error" : "primary"}
              className="text-center"
            >
              {heroAmount(status, amountCents)}
            </Amount>
          </div>
          <TallyBadge variant={status === "owe" ? "error" : "success"}>
            {settledLabel ?? `${percent}% settled`}
          </TallyBadge>
        </div>
      </div>
      {showArc ? (
        <TripArc
          trips={trips ?? []}
          activeId={activeId}
          onSelect={onSelectTrip}
          className="min-[402px]:-mt-21.5"
        />
      ) : null}
    </div>
  )
}

export { BalanceHero }

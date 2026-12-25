"use client"

import type { ComponentProps } from "react"

import { DropdownSelect } from "@/components/ui/dropdown-select"
import { TallyBadge } from "@/components/ui/tally-badge"
import { TripArc, type TripArcItem } from "@/components/ui/trip-arc"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select"
import { peso } from "@/lib/calc"
import { cn } from "cn"

export type HomeHeroStatus = "owed" | "owe" | "settled" | "empty"

function heroAmount(status: HomeHeroStatus, cents: number) {
  const abs = Math.abs(cents)
  if (status === "owed") return `+${peso(abs)}`
  return peso(-abs)
}

function HomeHero({
  status,
  label,
  totalLabel = "a total of",
  amountCents = 0,
  settledPercent = 0,
  settledLabel,
  emptyTitle = "No Trips",
  emptyBody = "Start a trip to split bills, or join with a code.",
  pickerLabel = "Pick a trip",
  trips,
  activeId,
  onSelectTrip,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  status: HomeHeroStatus
  label: string
  totalLabel?: string
  amountCents?: number
  settledPercent?: number
  settledLabel?: string
  emptyTitle?: string
  emptyBody?: string
  pickerLabel?: string
  trips: TripArcItem[]
  activeId?: string
  onSelectTrip?: (id: string) => void
}) {
  const active = trips.find((trip) => trip.id === activeId)
  const percent = Math.min(100, Math.max(0, settledPercent))
  const glow = "home-hero-glow"

  if (status === "empty") {
    return (
      <div
        data-slot="home-hero"
        data-status={status}
        className={cn(
          "flex min-h-home-hero-empty w-full flex-col items-center justify-center gap-6 bg-card px-4 py-8",
          glow,
          className
        )}
        {...props}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/tally-empty.png"
          alt=""
          className="h-empty-hero w-empty-hero object-contain"
        />
        <div className="flex flex-col items-center gap-1.5">
          <p className="font-sans text-2xl leading-8 font-semibold text-text-heading">
            {emptyTitle}
          </p>
          <p className="text-center font-sans text-base leading-normal font-medium text-text-subtitle">
            {emptyBody}
          </p>
        </div>
      </div>
    )
  }

  return (
    <div
      data-slot="home-hero"
      data-status={status}
      className={cn(
        "flex w-full flex-col items-center bg-card pt-8 pb-8",
        glow,
        className
      )}
      {...props}
    >
      <div className="flex flex-col items-center gap-6">
        <div className="flex flex-col items-center gap-1">
          <p className="w-46 text-center font-sans text-2xl leading-8 font-medium text-text-subtitle">
            {label}
          </p>
          <Select
            value={active?.id ?? ""}
            onValueChange={(value) => {
              if (typeof value === "string" && value) onSelectTrip?.(value)
            }}
          >
            <SelectTrigger
              aria-label={pickerLabel}
              render={({ className: _className, ...triggerProps }) => (
                <DropdownSelect
                  {...triggerProps}
                  data-slot="dropdown-select"
                  icon
                  size="lg"
                  tone={
                    status === "owe"
                      ? "destructive"
                      : status === "owed"
                        ? "success"
                        : "neutral"
                  }
                  label={active?.name ?? pickerLabel}
                />
              )}
            />
            <SelectContent align="center">
              {trips.map((trip) => (
                <SelectItem key={trip.id} value={trip.id}>
                  {trip.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {status === "settled" ? null : (
          <div className="flex flex-col items-center gap-4">
            <p className="text-center font-sans text-2xl leading-8 font-medium text-text-subtitle">
              {totalLabel}
            </p>
            <div className="flex flex-col items-center gap-3">
              <p
                data-slot="home-hero-amount"
                className={cn(
                  "text-center font-sans text-5xl leading-none font-semibold tracking-tight",
                  status === "owe"
                    ? "text-destructive-strong"
                    : "text-brand-strong"
                )}
              >
                {heroAmount(status, amountCents)}
              </p>
              <TallyBadge variant={status === "owe" ? "error" : "success"}>
                {settledLabel ?? `${percent}% settled`}
              </TallyBadge>
            </div>
          </div>
        )}
      </div>
      <TripArc
        trips={trips}
        activeId={activeId}
        onSelect={onSelectTrip}
        className="-mt-21.5"
      />
    </div>
  )
}

export { HomeHero }

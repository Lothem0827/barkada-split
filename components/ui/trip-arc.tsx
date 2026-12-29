"use client"

import { useState, type ComponentProps, type KeyboardEvent } from "react"

import { cn } from "cn"

export type TripArcItem = {
  id: string
  name: string
  netCents: number
  totalCents: number
}

type ArcSegment = {
  tripIndex: number
  startAngle: number
  sweep: number
  centerAngle: number
}

const ARC = {
  cx: 185,
  cy: 8,
  radius: 156,
  stroke: 36,
  minSweep: 20,
  maxSweep: 46,
  visibleGap: 5,
  maxSpan: 168,
} as const

const ARC_CAP_DEGREES = ((ARC.stroke / 2) / ARC.radius) * (180 / Math.PI)
const ARC_GAP = ARC.visibleGap + 2 * ARC_CAP_DEGREES

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function arcSweeps(totals: number[]) {
  if (totals.length === 0) return []
  const maxTotal = Math.max(...totals)
  const raw = totals.map((total) => {
    if (maxTotal <= 0) return ARC.minSweep
    const ratio = clamp(total / maxTotal, 0, 1)
    return ARC.minSweep + ratio * (ARC.maxSweep - ARC.minSweep)
  })
  const gaps = ARC_GAP * Math.max(0, raw.length - 1)
  const span = raw.reduce((sum, sweep) => sum + sweep, 0) + gaps
  if (span <= ARC.maxSpan) return raw
  const budget = Math.max(0, ARC.maxSpan - gaps)
  const rawSum = raw.reduce((sum, sweep) => sum + sweep, 0)
  const scale = rawSum === 0 ? 0 : budget / rawSum
  const scaled = raw.map((sweep) => sweep * scale)
  const floored = scaled.map((sweep) => Math.max(ARC.minSweep, sweep))
  const flooredSpan = floored.reduce((sum, sweep) => sum + sweep, 0) + gaps
  return flooredSpan <= ARC.maxSpan ? floored : scaled
}

function arcSegments(sweeps: number[]): ArcSegment[] {
  if (sweeps.length === 0) return []
  const gaps = ARC_GAP * Math.max(0, sweeps.length - 1)
  const span = sweeps.reduce((sum, sweep) => sum + sweep, 0) + gaps
  let cursor = 90 - span / 2
  return sweeps.map((sweep, tripIndex) => {
    const startAngle = cursor
    cursor += sweep + ARC_GAP
    return {
      tripIndex,
      startAngle,
      sweep,
      centerAngle: startAngle + sweep / 2,
    }
  })
}

function arcPoint(angle: number) {
  const radians = (angle * Math.PI) / 180
  return {
    x: ARC.cx + ARC.radius * Math.cos(radians),
    y: ARC.cy + ARC.radius * Math.sin(radians),
  }
}

function arcPath(startAngle: number, sweep: number) {
  const start = arcPoint(startAngle)
  const end = arcPoint(startAngle + sweep)
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${ARC.radius} ${ARC.radius} 0 0 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`
}

function isOwe(netCents: number) {
  return netCents < 0
}

function blobStroke(netCents: number, active: boolean) {
  if (active) {
    return isOwe(netCents) ? "stroke-trip-arc-owe-strong" : "stroke-trip-arc-owed-strong"
  }
  return isOwe(netCents) ? "stroke-trip-arc-owe" : "stroke-trip-arc-owed"
}

function segmentFill(netCents: number, active: boolean) {
  if (active) {
    return isOwe(netCents) ? "bg-trip-arc-owe-strong" : "bg-trip-arc-owed-strong"
  }
  return isOwe(netCents) ? "bg-trip-arc-owe" : "bg-trip-arc-owed"
}

function TripArc({
  trips,
  activeId,
  defaultActiveId,
  onSelect,
  className,
  ...props
}: Omit<ComponentProps<"div">, "children" | "onSelect"> & {
  trips: TripArcItem[]
  activeId?: string
  defaultActiveId?: string
  onSelect?: (id: string) => void
}) {
  const shown = trips.slice(0, 5)
  const [uncontrolledId, setUncontrolledId] = useState(
    defaultActiveId ?? shown[0]?.id ?? ""
  )
  const selectedId = activeId ?? uncontrolledId
  const selectedIndex = shown.findIndex((trip) => trip.id === selectedId)
  const selected = selectedIndex >= 0 ? shown[selectedIndex] : shown[0]
  const selectedArcIndex = selectedIndex >= 0 ? selectedIndex : 0
  const segments = arcSegments(arcSweeps(shown.map((trip) => trip.totalCents)))
  const selectedSegment = segments[selectedArcIndex]
  const selectedPoint = selectedSegment
    ? arcPoint(selectedSegment.centerAngle)
    : null

  function select(id: string) {
    if (activeId === undefined) setUncontrolledId(id)
    onSelect?.(id)
  }

  function onBlobKey(event: KeyboardEvent<SVGPathElement>, id: string) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault()
      select(id)
    }
  }

  return (
    <div
      data-slot="trip-arc"
      className={cn("w-full", className)}
      {...props}
    >
      <div
        data-slot="trip-arc-compact"
        className="flex w-full flex-col gap-2.5 px-4 min-[402px]:hidden"
      >
        <div className="relative flex w-full items-center gap-1.5">
          {shown.map((trip) => {
            const active = trip.id === selected?.id
            return (
              <div
                key={trip.id}
                className="relative min-w-0"
                style={{ flexGrow: Math.max(trip.totalCents, 1), flexBasis: 0 }}
              >
                <button
                  type="button"
                  aria-label={trip.name}
                  aria-pressed={active}
                  className={cn(
                    "block h-10 w-full cursor-pointer rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
                    segmentFill(trip.netCents, active)
                  )}
                  onClick={() => select(trip.id)}
                />
                {active ? (
                  <span className="pointer-events-none absolute top-7 left-1/2 inline-flex -translate-x-1/2 items-center justify-center rounded-full bg-icon-dark-fill px-2 py-1 whitespace-nowrap">
                    <span className="font-sans text-xs leading-4 font-medium text-icon-light-fill">
                      {trip.name}
                    </span>
                  </span>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>
      <div
        data-slot="trip-arc-desktop"
        className="relative mx-auto hidden h-trip-arc w-trip-arc min-[402px]:block"
      >
        <svg
          viewBox="0 0 370 185"
          className="absolute top-0 left-4 h-trip-arc w-trip-arc-svg overflow-visible"
        >
          {shown.map((trip, index) => {
            const segment = segments[index]
            const active = trip.id === selected?.id
            if (!segment) return null
            return (
              <path
                key={trip.id}
                d={arcPath(segment.startAngle, segment.sweep)}
                fill="none"
                strokeLinecap="round"
                strokeWidth={ARC.stroke}
                role="button"
                tabIndex={0}
                aria-label={trip.name}
                aria-pressed={active}
                className={cn(
                  "cursor-pointer outline-none focus-visible:stroke-icon-dark-fill",
                  blobStroke(trip.netCents, active)
                )}
                onClick={() => select(trip.id)}
                onKeyDown={(event) => onBlobKey(event, trip.id)}
              />
            )
          })}
        </svg>
        {selected && selectedPoint ? (
          <svg
            viewBox="0 0 370 185"
            className="pointer-events-none absolute top-0 left-4 h-trip-arc w-trip-arc-svg overflow-visible"
            aria-hidden
          >
            <foreignObject
              x={selectedPoint.x - 70}
              y={selectedPoint.y - 12}
              width="140"
              height="25"
              className="overflow-visible"
            >
              <div className="flex items-center justify-center">
                <div className="inline-flex items-center justify-center rounded-full bg-icon-dark-fill px-2 py-1">
                  <span className="w-max font-sans text-xs leading-snug font-medium text-icon-light-fill">
                    {selected.name}
                  </span>
                </div>
              </div>
            </foreignObject>
          </svg>
        ) : null}
      </div>
    </div>
  )
}

export { TripArc }

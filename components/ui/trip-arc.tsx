"use client"

import { useState, type ComponentProps, type KeyboardEvent } from "react"

import { cn } from "cn"

export type TripArcItem = {
  id: string
  name: string
  netCents: number
}

const SLOTS = [
  {
    d: "M335.273 76.269C330.797 70.093 322.036 69.386 316.208 74.308C316.208 74.308 310.175 79.402 310.175 79.402C304.348 84.324 303.671 93.005 308.039 99.259C322.534 120.016 331.903 144.598 334.327 171.207C335.019 178.803 341.136 185.000 348.764 185.000C348.764 185.000 356.660 185.000 356.660 185.000C364.288 185.000 370.525 178.806 369.965 171.199C367.366 135.899 354.878 103.324 335.273 76.269Z",
    labelX: 8,
    labelY: 88,
  },
  {
    d: "M219.071 2.654C211.571 1.261 204.734 6.787 203.903 14.369C203.903 14.369 203.043 22.219 203.043 22.219C202.213 29.802 207.707 36.557 215.181 38.084C239.006 42.950 260.783 53.471 279.051 68.202C284.989 72.991 293.696 72.914 299.007 67.438C299.007 67.438 304.505 61.770 304.505 61.770C309.817 56.295 309.714 47.507 303.861 42.615C279.971 22.654 250.958 8.577 219.071 2.654Z",
    labelX: 42,
    labelY: 158,
  },
  {
    d: "M171.207 35.673C178.803 34.981 185.000 28.864 185.000 21.236C185.000 21.236 185.000 13.340 185.000 13.340C185.000 5.712 178.807 -0.525 171.200 0.035C154.341 1.277 138.093 4.774 122.765 10.233C115.579 12.792 112.445 21.003 115.534 27.977C115.534 27.977 118.733 35.197 118.733 35.197C121.823 42.172 129.966 45.254 137.196 42.824C148.025 39.185 159.413 36.747 171.207 35.673Z",
    labelX: 176,
    labelY: 148,
  },
  {
    d: "M104.375 42.424C108.136 49.061 105.762 57.439 99.499 61.795C84.743 72.057 71.914 84.904 61.672 99.676C57.326 105.944 48.951 108.331 42.309 104.580C42.309 104.580 35.434 100.696 35.434 100.696C28.792 96.944 26.407 88.485 30.642 82.141C44.194 61.841 61.641 44.369 81.920 30.790C88.258 26.545 96.721 28.918 100.482 35.555C100.482 35.555 104.375 42.424 104.375 42.424Z",
    labelX: 248,
    labelY: 124,
  },
  {
    d: "M35.076 119.007C42.056 122.084 45.154 130.222 42.737 137.457C39.146 148.207 36.739 159.507 35.673 171.207C34.981 178.803 28.864 185.000 21.236 185.000C21.236 185.000 13.340 185.000 13.340 185.000C5.712 185.000 -0.525 178.807 0.035 171.200C1.268 154.459 4.726 138.319 10.119 123.086C12.665 115.895 20.870 112.745 27.850 115.822C27.850 115.822 35.076 119.007 35.076 119.007Z",
    labelX: 248,
    labelY: 36,
  },
] as const

function isOwe(netCents: number) {
  return netCents < 0
}

function blobFill(netCents: number, active: boolean) {
  if (active) {
    return isOwe(netCents) ? "fill-trip-arc-owe-strong" : "fill-trip-arc-owed-strong"
  }
  return isOwe(netCents) ? "fill-trip-arc-owe" : "fill-trip-arc-owed"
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
  const shown = trips.slice(0, SLOTS.length)
  const [uncontrolledId, setUncontrolledId] = useState(
    defaultActiveId ?? shown[0]?.id ?? ""
  )
  const selectedId = activeId ?? uncontrolledId
  const selectedIndex = shown.findIndex((trip) => trip.id === selectedId)
  const selected = selectedIndex >= 0 ? shown[selectedIndex] : shown[0]
  const selectedSlot = SLOTS[selectedIndex >= 0 ? selectedIndex : 0]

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
      className={cn("relative mx-auto h-trip-arc w-trip-arc", className)}
      {...props}
    >
      <svg
        viewBox="0 0 370 185"
        className="absolute top-0 left-4 h-trip-arc w-trip-arc-svg rotate-180 overflow-visible"
      >
        {shown.map((trip, index) => {
          const slot = SLOTS[index]
          const active = trip.id === selected?.id
          return (
            <path
              key={trip.id}
              d={slot.d}
              fillRule="nonzero"
              role="button"
              tabIndex={0}
              aria-label={trip.name}
              aria-pressed={active}
              className={cn(
                "cursor-pointer outline-none focus-visible:stroke-icon-dark-fill focus-visible:stroke-2",
                blobFill(trip.netCents, active)
              )}
              onClick={() => select(trip.id)}
              onKeyDown={(event) => onBlobKey(event, trip.id)}
            />
          )
        })}
      </svg>
      {selected && selectedSlot ? (
        <svg
          viewBox="0 0 370 185"
          className="pointer-events-none absolute top-0 left-4 h-trip-arc w-trip-arc-svg overflow-visible"
          aria-hidden
        >
          <foreignObject
            x={selectedSlot.labelX}
            y={selectedSlot.labelY}
            width="140"
            height="25"
            className="overflow-visible"
          >
            <div className="inline-flex items-center justify-center rounded-full bg-icon-dark-fill px-2 py-1">
              <span className="w-max font-sans text-xs leading-snug font-medium text-icon-light-fill">
                {selected.name}
              </span>
            </div>
          </foreignObject>
        </svg>
      ) : null}
    </div>
  )
}

export { TripArc }

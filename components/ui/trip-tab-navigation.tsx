"use client"

import { cn } from "cn"

import {
  DesignIcon,
  type DesignIconName,
} from "@/components/design-system/icons"

const TABS = [
  { id: "expense", label: "Expense", icon: "expenses" },
  { id: "settle", label: "Settle", icon: "settlement" },
  { id: "friends", label: "Friends", icon: "friends" },
] as const satisfies ReadonlyArray<{
  id: TripTab
  label: string
  icon: DesignIconName
}>

export type TripTab = "expense" | "settle" | "friends"

function TripTabNavigation({
  value,
  onValueChange,
  className,
}: {
  value: TripTab
  onValueChange?: (value: TripTab) => void
  className?: string
}) {
  return (
    <nav
      data-slot="trip-tab-navigation"
      aria-label="Trip sections"
      className={cn(
        "flex items-start rounded-full bg-trip-tab-track p-1 shadow-trip-tab-inset backdrop-blur-trip-tab",
        className
      )}
    >
      <div className="flex items-center self-stretch">
        {TABS.map((tab) => {
          const active = tab.id === value
          return (
            <button
              key={tab.id}
              type="button"
              aria-current={active ? "page" : undefined}
              onClick={() => onValueChange?.(tab.id)}
              className={cn(
                "w-trip-tab flex shrink-0 flex-col items-center justify-center gap-1 overflow-clip rounded-full px-4.5 py-3 font-sans outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50",
                active ? "bg-white text-brand-strong" : "text-icon-sub"
              )}
            >
              <DesignIcon
                name={tab.icon}
                size="small"
                className="size-5 shrink-0 [&_path]:fill-current"
                aria-hidden
              />
              <span
                className={cn(
                  "w-max text-center text-trip-tab",
                  active ? "font-bold" : "font-semibold"
                )}
              >
                {tab.label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}

export { TripTabNavigation, TABS }

"use client"

import { cn } from "cn"

import {
  DesignIcon,
  type DesignIconName,
} from "@/components/design-system/icons"

const TABS = [
  { id: "expense", label: "Expense", icon: "expenses" },
  { id: "settle", label: "Settle", icon: "settlement" },
  { id: "activity", label: "Activity", icon: "activity" },
  { id: "friends", label: "Friends", icon: "friends" },
] as const satisfies ReadonlyArray<{
  id: TripTab
  label: string
  icon: DesignIconName
}>

export type TripTab = "expense" | "settle" | "activity" | "friends"

function TripTabNavigation({
  value,
  onValueChange,
  unreadActivity = 0,
  className,
}: {
  value: TripTab
  onValueChange?: (value: TripTab) => void
  unreadActivity?: number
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
                "flex w-trip-tab shrink-0 flex-col items-center justify-center gap-1 overflow-clip rounded-full px-4 py-3 font-sans outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50",
                active
                  ? "bg-background text-brand-strong shadow-trip-tab-inset"
                  : "text-icon-sub"
              )}
            >
              <span className="relative">
                <DesignIcon
                  name={tab.icon}
                  size={16}
                  className="size-4 shrink-0 [&_path]:fill-current"
                  aria-hidden
                />
                {tab.id === "activity" && unreadActivity > 0 ? (
                  <span className="absolute -top-1.5 -right-3 inline-flex min-h-4 min-w-4 animate-pulse items-center justify-center rounded-full bg-destructive px-1 text-2xs font-bold text-white">
                    {unreadActivity}
                  </span>
                ) : null}
              </span>
              <span className="w-max text-center text-trip-tab font-semibold">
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

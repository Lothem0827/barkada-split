"use client"

import { cn } from "cn"

import { AddExpenseButton } from "@/components/ui/tally-button-compose"
import {
  TripTabNavigation,
  type TripTab,
} from "@/components/ui/trip-tab-navigation"

function BottomNavigationBar({
  value,
  onValueChange,
  onAdd,
  addLabel = "Add expense",
  className,
}: {
  value: TripTab
  onValueChange?: (value: TripTab) => void
  onAdd?: () => void
  addLabel?: string
  className?: string
}) {
  return (
    <div
      data-slot="bottom-navigation-bar"
      className={cn("flex items-center justify-center gap-3", className)}
    >
      <TripTabNavigation value={value} onValueChange={onValueChange} />
      {onAdd ? (
        <AddExpenseButton aria-label={addLabel} onClick={onAdd} />
      ) : null}
    </div>
  )
}

export { BottomNavigationBar }

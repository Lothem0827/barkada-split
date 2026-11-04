"use client"

import { ChevronDownIcon } from "lucide-react"
import type { ReactNode } from "react"

import { cn } from "cn"

export function ExpenseFormSection({
  children,
  className,
  padding = "default",
}: {
  children: ReactNode
  className?: string
  padding?: "default" | "amount" | "compact" | "none"
}) {
  return (
    <div
      className={cn(
        "flex w-full flex-col rounded-4xl bg-card",
        padding === "default" && "gap-4 p-6",
        padding === "amount" && "items-center px-2 py-8",
        padding === "compact" && "items-center justify-center px-6 py-5",
        padding === "none" && null,
        className
      )}
    >
      {children}
    </div>
  )
}

export function ExpenseFormSectionHeader({
  label,
  expanded,
  onToggle,
  selection,
  className,
}: {
  label: string
  expanded?: boolean
  onToggle?: () => void
  selection?: ReactNode
  className?: string
}) {
  const interactive = typeof onToggle === "function"
  const showSelection = expanded === false && selection

  return (
    <button
      type="button"
      disabled={!interactive}
      aria-expanded={interactive ? expanded : undefined}
      onClick={onToggle}
      className={cn(
        "flex w-full items-center justify-between gap-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none",
        className
      )}
    >
      <span className="w-auto shrink-0 text-base font-semibold text-muted-foreground">{label}</span>
      <span className="flex w-auto shrink-0 items-center gap-2">
        {showSelection}
        {interactive ? (
          <ChevronDownIcon
            className={cn(
              "size-5 shrink-0 text-muted-foreground transition-transform",
              expanded === false && "-rotate-90"
            )}
            aria-hidden
          />
        ) : null}
      </span>
    </button>
  )
}

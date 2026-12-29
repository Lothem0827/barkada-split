"use client"

import { DesignIcon } from "@/components/design-system/icons"

import { cn } from "cn"

export function SplitMethodChip({
  label,
  selected,
  emphasis,
  disabled,
  onClick,
  className,
}: {
  label: string
  selected?: boolean
  emphasis?: boolean
  disabled?: boolean
  onClick?: () => void
  className?: string
}) {
  const classes = cn(
    "inline-flex items-center justify-center gap-1.5 rounded-full text-base font-semibold transition-[color,background-color,border-color] outline-none select-none",
    emphasis ? "w-auto shrink-0 px-3 py-1.5" : "min-h-11 flex-1 p-3",
    selected
      ? "border border-expense-selected-border bg-expense-selected text-expense-selected-foreground"
      : "border border-transparent bg-muted text-foreground",
    onClick &&
      "focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
    className
  )

  const body = (
    <>
      <span className="truncate">{label}</span>
      {selected ? <DesignIcon name="check" className="size-3.5 shrink-0 text-expense-amount" aria-hidden /> : null}
    </>
  )

  if (!onClick) {
    return (
      <span className={classes} aria-hidden>
        {body}
      </span>
    )
  }

  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={classes}
    >
      {body}
    </button>
  )
}

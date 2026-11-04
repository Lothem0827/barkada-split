"use client"

import type { ReactNode } from "react"
import { CheckIcon } from "lucide-react"

import { MemberAvatar } from "@/components/barkada/member-avatar"
import { cn } from "cn"

export function PayerChip({
  name,
  selected,
  tone,
  label,
  leading,
  emphasis,
  disabled,
  onClick,
  className,
}: {
  name: string
  selected?: boolean
  tone?: string
  label?: string
  leading?: ReactNode
  emphasis?: boolean
  disabled?: boolean
  onClick?: () => void
  className?: string
}) {
  const classes = cn(
    "inline-flex shrink-0 items-center gap-1.5 rounded-full py-1.5 pr-3 pl-1.5 text-base font-semibold transition-[color,background-color,border-color] outline-none select-none",
    selected
      ? "border border-expense-selected-border bg-expense-selected"
      : "border border-transparent bg-muted",
    emphasis && selected ? "text-expense-selected-foreground" : "text-foreground",
    onClick &&
      "focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50",
    className
  )

  const body = (
    <>
      {leading ?? <MemberAvatar name={name} tone={tone} />}
      <span className="max-w-36 truncate">{label ?? name}</span>
      {selected ? <CheckIcon className="size-3.5 shrink-0 text-expense-amount" aria-hidden /> : null}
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

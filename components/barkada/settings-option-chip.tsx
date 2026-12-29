import { DesignIcon } from "@/components/design-system/icons"
import type { ReactNode } from "react"

import { cn } from "cn"

export function SettingsOptionChip({
  label,
  selected = false,
  leading,
  onClick,
  className,
}: {
  label: string
  selected?: boolean
  leading?: ReactNode
  onClick?: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-base font-semibold transition active:scale-95",
        selected
          ? "border border-brand bg-success text-success-foreground"
          : "border border-transparent bg-muted text-muted-foreground hover:text-foreground",
        className
      )}
    >
      {leading}
      <span>{label}</span>
      {selected ? <DesignIcon name="check" className="size-3.5" aria-hidden /> : null}
    </button>
  )
}

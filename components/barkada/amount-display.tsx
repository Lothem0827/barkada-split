import { cn } from "cn"

import { pesoParts } from "@/lib/calc"

export function AmountDisplay({
  cents,
  wholeClassName,
  centsClassName,
  className,
}: {
  cents: number
  wholeClassName?: string
  centsClassName?: string
  className?: string
}) {
  const parts = pesoParts(cents)
  return (
    <span className={cn("inline-flex items-baseline gap-1 tabular-nums", className)}>
      <span className={cn("font-heading font-bold text-foreground", wholeClassName)}>
        {parts.sign}
        {parts.whole}
      </span>
      {parts.cents ? (
        <span className={cn("text-muted-foreground", centsClassName)}>{parts.cents}</span>
      ) : null}
    </span>
  )
}
